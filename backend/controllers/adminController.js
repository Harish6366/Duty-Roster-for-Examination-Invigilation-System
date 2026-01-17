const User = require('../models/User');
const Exam = require('../models/Exam');
const DutyAssignment = require('../models/DutyAssignment');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Building = require('../models/Building');


// ==================================================================
// 🛡️ MASTER VALIDATION HELPER (With Debug Logging)
// ==================================================================
const validateFacultyForDuty = async (facultyId, date, startTime, endTime) => {

  const faculty = await User.findById(facultyId).select('unavailableDates name');
  if (!faculty) return { valid: false, reason: "Faculty not found" };

  console.log(`\n🔍 Validating ${faculty.name} for Date: ${date}`);

  // 1. CHECK SPECIFIC UNAVAILABLE DATES
  if (faculty.unavailableDates && faculty.unavailableDates.length > 0) {
    // Convert Exam Date to YYYY-MM-DD string
    const targetDateStr = new Date(date).toISOString().split('T')[0];

    console.log(`   - Exam Date (String): ${targetDateStr}`);
    console.log(`   - Faculty Blocked Dates:`, faculty.unavailableDates.map(d => new Date(d).toISOString().split('T')[0]));

    const isBlocked = faculty.unavailableDates.some(d =>
      new Date(d).toISOString().split('T')[0] === targetDateStr
    );

    if (isBlocked) {
      console.log(`   ❌ Blocked: Matches unavailable date.`);
      return { valid: false, reason: `${faculty.name} has marked this date as unavailable.` };
    }
  }

  // 2. CHECK MAX DUTIES PER DAY (Limit: 2)
  const dutiesTodayCount = await DutyAssignment.countDocuments({
    faculty: facultyId,
    date: date,
    status: { $in: ['assigned', 'accepted', 'substitution_requested'] }
  });

  console.log(`   - Duties Today: ${dutiesTodayCount}`);

  if (dutiesTodayCount >= 2) {
    return { valid: false, reason: `${faculty.name} already has ${dutiesTodayCount} duties on this day (Max 2 allowed).` };
  }

  // 3. CHECK TIME OVERLAP
  const timeClash = await DutyAssignment.findOne({
    faculty: facultyId,
    date: date,
    status: { $in: ['assigned', 'accepted', 'substitution_requested'] },
    $expr: {
      $and: [
        { $lt: ["$startTime", endTime] },
        { $gt: ["$endTime", startTime] }
      ]
    }
  }).populate("exam", "examName");

  if (timeClash) {
    console.log(`   ❌ Time Clash with: ${timeClash.exam?.examName}`);
    return { valid: false, reason: `Time clash with exam: ${timeClash.exam?.examName}` };
  }

  console.log(`   ✅ Validation Passed.`);
  return { valid: true };
};

// HELPER: Normalize room object (Handles "Room 1" string vs { roomNumber: "Room 1", capacity: 30 })
const getRoomConfig = (examRooms, roomName) => {
  if (!examRooms) return { capacity: 30 }; // Fallback default

  const roomData = examRooms.find(r =>
    (typeof r === 'string' ? r === roomName : r.roomNumber === roomName)
  );

  if (!roomData) return null; // Room not found in exam

  return {
    roomNumber: typeof roomData === 'string' ? roomData : roomData.roomNumber,
    capacity: (typeof roomData === 'object' && roomData.capacity) ? roomData.capacity : 30
  };
};


/* ===================================================
   FACULTY
   =================================================== */

// ====================== AUTOMATIC FACULTY AVAILABILITY RESTORE ======================
// Restore faculty availability if their assigned exam is completed
exports.restoreFacultyAvailability = async () => {
  try {
    const now = new Date();

    // Load all duty assignments with exam info
    const assignments = await DutyAssignment.find()
      .populate("exam", "date endTime");

    const facultyToRestore = new Set();

    assignments.forEach(assign => {
      if (!assign.exam || !assign.exam.date || !assign.exam.endTime) return;

      // exam.date is a real Date object from Mongo
      const examEnd = new Date(assign.exam.date);

      // Parse "HH:MM" safely
      const [h, m] = String(assign.exam.endTime).split(':');
      examEnd.setHours(Number(h) || 0, Number(m) || 0, 0, 0);

      // If exam is completely over, mark this faculty as restorable
      if (examEnd < now) {
        facultyToRestore.add(String(assign.faculty));
      }
    });

    const ids = Array.from(facultyToRestore);
    if (ids.length > 0) {
      await User.updateMany(
        { _id: { $in: ids } },
        { isAvailable: true }
      );
      console.log(`restoreFacultyAvailability: restored ${ids.length} faculty.`);
    } else {
      console.log("restoreFacultyAvailability: nothing to restore.");
    }

    return true;
  } catch (err) {
    console.error("restoreFacultyAvailability error:", err);
    return false;
  }
};


// ====================== DUTY LOAD HELPER ======================
async function getFacultyDutyLoadMap() {
  // Count how many duties each faculty has
  const assignments = await DutyAssignment.aggregate([
    { $group: { _id: "$faculty", duties: { $sum: 1 } } }
  ]);

  const loadMap = {};
  assignments.forEach(a => {
    loadMap[a._id.toString()] = a.duties;
  });

  return loadMap;
}


// Get all faculty members
exports.getAllFaculty = async (req, res) => {
  try {
    // Always restore availability before returning results
    await exports.restoreFacultyAvailability();

    // 1) Get duty counts per faculty
    const dutyCounts = await DutyAssignment.aggregate([
      { $group: { _id: "$faculty", duties: { $sum: 1 } } }
    ]);

    const dutyMap = {};
    dutyCounts.forEach(d => {
      dutyMap[d._id.toString()] = d.duties;
    });

    // 2) Get faculty list
    const faculty = await User.find({ role: 'faculty' })
      .select('-password')
      .lean();

    // 3) Attach totalDuties AND designation to each faculty
    const enhanced = faculty.map(f => ({
      ...f,
      totalDuties: dutyMap[f._id.toString()] || 0,
      // ✅ ENSURE DESIGNATION IS SENT (Default to Assistant Prof if missing)
      designation: f.designation || 'Assistant Professor'
    }));

    res.json(enhanced);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// Get single faculty (by ID or email)
exports.getFacultyById = async (req, res) => {
  try {
    const { id } = req.params;
    let faculty;

    if (mongoose.Types.ObjectId.isValid(id)) {
      faculty = await User.findById(id).select('-password');
    } else {
      faculty = await User.findOne({ email: id }).select('-password');
    }

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    res.json(faculty);

  } catch (error) {
    console.error("getFacultyById Error:", error);
    res.status(500).json({ message: error.message });
  }
};




/* ===================================================
   CREATE FACULTY (Robust Auto-Increment ID)
   =================================================== */
exports.createFaculty = async (req, res) => {
  try {
    const { name, email, password, department, designation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: 'Faculty already exists' });

    // ---------------------------------------------------------
    // 🔢 ROBUST AUTO-ID GENERATION
    // ---------------------------------------------------------
    // 1. Find all faculty who have an employeeId starting with 'FAC'
    const existingFaculty = await User.find({ 
        role: 'faculty', 
        employeeId: { $regex: /^FAC/ } 
    }).select('employeeId');

    let maxNum = 0;

    // 2. Loop through to find the actual highest number
    existingFaculty.forEach(fac => {
        if (fac.employeeId) {
            // Remove 'FAC', trim, and convert to integer
            const numStr = fac.employeeId.replace('FAC', '');
            const num = parseInt(numStr, 10);
            if (!isNaN(num) && num > maxNum) {
                maxNum = num;
            }
        }
    });

    // 3. Increment the highest number found
    const nextNum = maxNum + 1;
    const nextId = `FAC${String(nextNum).padStart(3, '0')}`;
    // ---------------------------------------------------------

    const hashedPassword = await bcrypt.hash(password, 12);

    const faculty = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'faculty',
      employeeId: nextId, // ✅ Guaranteed unique next ID
      department,
      designation: designation || 'Assistant Professor',
      isAvailable: true
    });

    res.status(201).json({
      message: 'Faculty created successfully',
      faculty: {
        id: faculty._id,
        name: faculty.name,
        email: faculty.email,
        employeeId: faculty.employeeId,
        department: faculty.department,
        designation: faculty.designation
      }
    });

  } catch (error) {
    console.error("Create Faculty Error:", error);
    
    // Explicitly handle race-condition duplicates if they still happen
    if (error.code === 11000 && error.keyPattern && error.keyPattern.employeeId) {
        return res.status(400).json({ message: "ID generation collision. Please try again." });
    }
    
    res.status(500).json({ message: error.message });
  }
};

exports.updateFaculty = async (req, res) => {
  try {
    const { id } = req.params;
    // ✅ ADDED designation
    const { name, email, employeeId, department, designation, isAvailable, password } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (employeeId !== undefined) updateData.employeeId = employeeId;
    if (department !== undefined) updateData.department = department;

    // ✅ Update Designation
    if (designation !== undefined) updateData.designation = designation;

    if (isAvailable !== undefined) updateData.isAvailable = isAvailable;

    if (password) {
      updateData.password = await bcrypt.hash(password, 12);
    }

    let faculty;
    if (mongoose.Types.ObjectId.isValid(id)) {
      faculty = await User.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).select('-password');
    } else {
      faculty = await User.findOneAndUpdate({ email: id }, updateData, { new: true, runValidators: true }).select('-password');
    }

    if (!faculty) return res.status(404).json({ message: 'Faculty not found' });
    res.json({ message: 'Faculty updated successfully', faculty });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


exports.updateFacultyPasswordByEmail = async (req, res) => {
  try {
    const { email } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const faculty = await User.findOneAndUpdate(
      { email },
      { password: hashedPassword },
      { new: true }
    );

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found with this email' });
    }

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// ===================================================
// PREVIEW NEXT EMPLOYEE ID
// ===================================================
exports.previewEmployeeId = async (req, res) => {
  try {
    const existingFaculty = await User.find({
      role: 'faculty',
      employeeId: { $regex: /^FAC/ }
    }).select('employeeId');

    let maxNum = 0;

    existingFaculty.forEach(f => {
      if (f.employeeId) {
        const num = parseInt(f.employeeId.replace('FAC', ''), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });

    const nextId = `FAC${String(maxNum + 1).padStart(3, '0')}`;

    res.json({ employeeId: nextId });

  } catch (err) {
    console.error("Preview ID Error:", err);
    res.status(500).json({ message: err.message });
  }
};
console.log("previewEmployeeId exported:", typeof exports.previewEmployeeId);



// Delete faculty
exports.deleteFaculty = async (req, res) => {
  try {
    const { id } = req.params;

    let faculty;
    if (mongoose.Types.ObjectId.isValid(id)) {
      faculty = await User.findByIdAndDelete(id);
    } else {
      faculty = await User.findOneAndDelete({ email: id });
    }

    if (!faculty) {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    await DutyAssignment.deleteMany({ faculty: faculty._id });

    res.json({ message: 'Faculty deleted successfully' });

  } catch (error) {
    console.error("Delete Faculty Error:", error);
    res.status(500).json({ message: error.message });
  }
};


// Update password
exports.updateFacultyPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password) return res.status(400).json({ message: 'Password required' });

    const hashedPassword = await bcrypt.hash(password, 12);

    let faculty;
    if (mongoose.Types.ObjectId.isValid(id)) {
      faculty = await User.findByIdAndUpdate(id, { password: hashedPassword }, { new: true });
    } else {
      faculty = await User.findOneAndUpdate({ email: id }, { password: hashedPassword }, { new: true });
    }

    if (!faculty) return res.status(404).json({ message: 'Faculty not found' });

    res.json({ message: 'Password updated successfully' });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   EXAMS
   =================================================== */

/* ===================================================
   CREATE EXAM (Strict Subject/Semester/Type Validation)
   =================================================== */
exports.createExam = async (req, res) => {
  try {
    const {
      examName,
      semester,
      subject,
      department,
      block,
      floor,
      date,
      startTime,
      endTime,
      rooms,
      totalInvigilatorsRequired
    } = req.body;

    // 1. Basic Validation
    if (!examName || !date || !startTime || !subject || !department) {
      return res.status(400).json({ message: 'Required fields missing' });
    }

    // ✅ NEW VALIDATION: Rooms must match invigilators
    if (rooms && totalInvigilatorsRequired !== undefined) {
      if (rooms.length !== totalInvigilatorsRequired) {
        return res.status(400).json({
          message: `Mismatch: Selected ${rooms.length} rooms but ${totalInvigilatorsRequired} invigilators required`
        });
      }
    }

    // 2. DUPLICATE CHECK (STRICT ACADEMIC LOGIC)
    const existingExam = await Exam.findOne({
      examName: examName,
      subject: { $regex: new RegExp(`^${subject}$`, 'i') },
      department: department,
      semester: semester
    });

    if (existingExam) {
      const existingDate = new Date(existingExam.date).toLocaleDateString();
      return res.status(400).json({
        message: `Conflict! '${examName}' for subject '${subject}' already exists for ${department}-Sem ${semester} (Scheduled on: ${existingDate}).`
      });
    }

    // 3. Create Exam
    const exam = await Exam.create({
      examName,
      semester,
      subject,
      department,
      block,
      floor,
      date,
      startTime,
      endTime,
      rooms: rooms || [],
      totalInvigilatorsRequired: totalInvigilatorsRequired || 0
    });

    res.status(201).json({ message: 'Exam created successfully', exam });

  } catch (error) {
    console.error("Create Exam Error:", error);
    res.status(500).json({ message: error.message });
  }
};


exports.getAllExams = async (req, res) => {
  try {
    const now = new Date();

    // Always restore availability before returning data
    await exports.restoreFacultyAvailability();

    const exams = await Exam.find().sort({ date: 1 }).lean();

    const updatedExams = await Promise.all(
      exams.map(async exam => {
        const examStart = new Date(`${exam.date}T${exam.startTime}:00`);
        const examEnd = new Date(`${exam.date}T${exam.endTime}:00`);

        let status = "";

        if (now > examEnd) {
          status = "Completed";
        }
        else if (now >= examStart && now <= examEnd) {
          status = "Ongoing";
        }
        else {
          status = "Upcoming";
        }

        const assigned = await DutyAssignment.find({ exam: exam._id })
          .populate("faculty", "name department email isAvailable");

        return {
          ...exam,
          status,
          assignedInvigilators: assigned.length,
          remainingInvigilators: Math.max(
            (exam.totalInvigilatorsRequired || 0) - assigned.length,
            0
          ),
          assignedFaculty: assigned.map(a => ({
            name: a.faculty?.name,
            department: a.faculty?.department,
            room: a.room,
            email: a.faculty?.email
          }))
        };
      })
    );

    res.json(updatedExams);

  } catch (error) {
    console.error("getAllExams ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};




// Get exam by ID
exports.getExamById = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
      .populate({
        path: "rooms",
        select: "roomNumber capacity block floor"
      });

    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    res.json(exam);

  } catch (error) {
    console.error("getExamById error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

/// Update exam
exports.updateExam = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      examName,
      semester,
      subject,
      department,
      block,
      floor,
      date,
      startTime,
      endTime,
      rooms,
      totalInvigilatorsRequired
    } = req.body;

    const updateData = {};

    if (examName !== undefined) updateData.examName = examName;
    if (semester !== undefined) updateData.semester = semester;
    if (subject !== undefined) updateData.subject = subject;
    if (department !== undefined) updateData.department = department;
    if (block !== undefined) updateData.block = block;
    if (floor !== undefined) updateData.floor = floor;
    if (date !== undefined) updateData.date = date;
    if (startTime !== undefined) updateData.startTime = startTime;
    if (endTime !== undefined) updateData.endTime = endTime;
    if (rooms !== undefined) updateData.rooms = rooms;
    if (totalInvigilatorsRequired !== undefined)
      updateData.totalInvigilatorsRequired = totalInvigilatorsRequired;

    // ✅ NEW VALIDATION: Rooms must match invigilators (UPDATE SAFE)
    if (
      rooms !== undefined &&
      totalInvigilatorsRequired !== undefined &&
      rooms.length !== totalInvigilatorsRequired
    ) {
      return res.status(400).json({
        message: `Mismatch: Selected ${rooms.length} rooms but ${totalInvigilatorsRequired} invigilators required`
      });
    }

    const exam = await Exam.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true
    });

    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    res.json({ message: 'Exam updated successfully', exam });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete exam
exports.deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findByIdAndDelete(req.params.id);

    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    // Remove all duty assignments for this exam
    await DutyAssignment.deleteMany({ exam: exam._id });

    res.json({ message: 'Exam deleted successfully' });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   DUTY ASSIGNMENTS
   =================================================== */

// Assign duty manually
exports.assignDuty = async (req, res) => {
  try {
    const { examId, facultyId, room, date, startTime, endTime } = req.body;

    if (!examId || !facultyId || !date || !room || !startTime || !endTime) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const exam = await Exam.findById(examId);
    if (!exam) return res.status(404).json({ message: "Exam not found" });

    // 1. Strict Room Check
    const existingRoomAssignment = await DutyAssignment.findOne({
      exam: examId,
      room: room,
      status: { $in: ['assigned', 'accepted'] }
    }).populate("faculty", "name");

    if (existingRoomAssignment) {
      return res.status(400).json({
        message: `Room ${room} is already assigned to ${existingRoomAssignment.faculty?.name}.`
      });
    }

    // 2. Duplicate Check (Same Faculty, Same Exam)
    const duplicate = await DutyAssignment.findOne({
      exam: examId,
      faculty: facultyId,
      status: { $ne: 'completed' }
    });

    if (duplicate) {
      return res.status(400).json({ message: "Faculty is already assigned to this exam." });
    }

    // 3. MASTER VALIDATION (Availability + Max 2 + Time Clash)
    const validation = await validateFacultyForDuty(facultyId, date, startTime, endTime);
    if (!validation.valid) {
      return res.status(400).json({ message: validation.reason });
    }

    // 4. Create Duty
    const newDuty = await DutyAssignment.create({
      exam: examId,
      faculty: facultyId,
      room,
      date,
      startTime,
      endTime,
      status: "assigned",
      substitutionRequest: undefined // Ensure no pending request is created
    });

    await newDuty.populate("faculty", "name email");

    res.status(201).json({
      message: "Duty assigned successfully",
      dutyAssignment: newDuty
    });

  } catch (error) {
    console.error("AssignDuty Error:", error);
    res.status(500).json({ message: error.message });
  }
};


/* ===================================================
   GET ALL DUTY ASSIGNMENTS (Fixed: Added Department)
   =================================================== */
exports.getAllDutyAssignments = async (req, res) => {
  try {
    const query = req.query.examId ? { exam: req.query.examId } : {};
    const now = new Date();

    let duties = await DutyAssignment.find(query)
      // Populates faculty details
      .populate('faculty', 'name email department')
      // ✅ CRITICAL FIX: Added 'department' to this list
      .populate('exam', 'examName subject department date startTime endTime block floor rooms');

    // AUTO-COMPLETE CHECK
    const updates = duties.map(async (duty) => {
      if (!duty.exam) return duty;
      if (duty.status === 'completed' || duty.status === 'substitution_requested') return duty;

      const dutyDateStr = new Date(duty.date).toISOString().split('T')[0];
      const dutyEndTime = new Date(`${dutyDateStr}T${duty.endTime}`);

      if (now > dutyEndTime) {
        duty.status = 'completed';
        await duty.save();
      }
      return duty;
    });

    duties = await Promise.all(updates);

    res.json(duties);

  } catch (error) {
    console.error("Get All Duties Error:", error);
    res.status(500).json({ message: error.message });
  }
};

// Get duty by ID
exports.getDutyAssignmentById = async (req, res) => {
  try {
    const dutyAssignment = await DutyAssignment.findById(req.params.id)
      .populate('faculty', 'name email department')
      .populate(
        'exam',
        'examName subject semester department block floor date startTime endTime rooms'
      );

    if (!dutyAssignment) {
      return res.status(404).json({ message: 'Duty assignment not found' });
    }

    res.json(dutyAssignment);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update duty assignment
exports.updateDutyAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const { facultyId, room, date, startTime, endTime, status } = req.body;

    const updateData = {};
    if (facultyId !== undefined) updateData.faculty = facultyId;
    if (room !== undefined) updateData.room = room;
    if (date !== undefined) updateData.date = date;
    if (startTime !== undefined) updateData.startTime = startTime;
    if (endTime !== undefined) updateData.endTime = endTime;
    if (status !== undefined) updateData.status = status;

    const dutyAssignment = await DutyAssignment.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    )
      .populate('faculty', 'name email department')
      .populate(
        'exam',
        'examName subject semester department block floor date startTime endTime rooms'
      );

    if (!dutyAssignment) {
      return res.status(404).json({ message: 'Duty assignment not found' });
    }

    res.json({ message: 'Duty updated successfully', dutyAssignment });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete duty
exports.deleteDutyAssignment = async (req, res) => {
  try {
    const duty = await DutyAssignment.findByIdAndDelete(req.params.id);

    if (!duty) {
      return res.status(404).json({ message: 'Duty assignment not found' });
    }

    // Restore faculty availability
    await User.findByIdAndUpdate(duty.faculty, { isAvailable: true });

    res.json({ message: 'Duty deleted successfully' });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   DASHBOARD STATS
   =================================================== */

exports.getDashboardStats = async (req, res) => {
  try {
    // Ensure availability is up to date BEFORE counting
    await exports.restoreFacultyAvailability();

    const totalFaculty = await User.countDocuments({ role: 'faculty' });
    const totalExams = await Exam.countDocuments();
    const totalAssignments = await DutyAssignment.countDocuments();
    const availableFaculty = await User.countDocuments({
      role: 'faculty',
      isAvailable: true
    });

    res.json({
      totalFaculty,
      totalExams,
      totalAssignments,
      availableFaculty
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


/* ===================================================
   SUBSTITUTION REQUESTS
   =================================================== */

exports.getSubstitutionRequests = async (req, res) => {
  try {
    const requests = await DutyAssignment.find({
      status: 'substitution_requested',
      'substitutionRequest.status': 'pending'
    })
      .populate('faculty', 'name email department')
      .populate(
        'exam',
        'examName subject semester department block floor date startTime endTime rooms'
      );

    res.json(requests);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   HANDLE SUBSTITUTION REQUEST (Approve / Reject)
   =================================================== */
exports.handleSubstitutionRequest = async (req, res) => {
  try {
    const { dutyId, action, newFacultyId } = req.body;

    if (!dutyId || !action) {
      return res.status(400).json({ message: 'dutyId and action required' });
    }

    const duty = await DutyAssignment.findById(dutyId)
      .populate('faculty', '_id')
      .populate('exam', 'date startTime endTime examName');

    if (!duty) return res.status(404).json({ message: 'Duty not found' });

    if (duty.substitutionRequest?.status !== 'pending') {
      return res.status(400).json({
        message: `This request is already ${duty.substitutionRequest?.status}`
      });
    }

    // ---------------------------------------------------------
    // ✅ APPROVE LOGIC (Must Validate New Faculty)
    // ---------------------------------------------------------
    if (action === 'approve') {
      if (!newFacultyId) {
        return res.status(400).json({ message: 'New faculty required for approval.' });
      }

      // 1. MASTER VALIDATION (Availability + Max 2 + Time Clash)
      const validation = await validateFacultyForDuty(
        newFacultyId,
        duty.date,
        duty.startTime,
        duty.endTime
      );

      if (!validation.valid) {
        return res.status(400).json({
          message: `Cannot assign to selected faculty: ${validation.reason}`
        });
      }

      // 2. Update Duty Logic (NO `isAvailable` toggle)
      duty.faculty = newFacultyId;
      duty.status = 'assigned';
      duty.substitutionRequest.status = 'approved';
      duty.substitutionRequest.approvedAt = new Date();
    }

    // ---------------------------------------------------------
    // ❌ REJECT LOGIC
    // ---------------------------------------------------------
    if (action === 'reject') {
      duty.status = 'assigned'; // Revert status
      duty.substitutionRequest.status = 'rejected';
      duty.substitutionRequest.rejectedAt = new Date();
    }

    await duty.save();

    res.json({
      message: `Substitution request ${action}d successfully.`
    });

  } catch (error) {
    console.error("Sub Handle Error:", error);
    res.status(500).json({ message: error.message });
  }
};

async function getRoomUsageMap(examId, rooms) {
  const usage = {};

  for (const r of rooms) {
    const roomLabel = r.roomNumber;
    const count = await DutyAssignment.countDocuments({
      exam: examId,
      room: roomLabel
    });

    usage[roomLabel] = {
      label: roomLabel,
      count,
      capacity: r.capacity || 1
    };
  }

  return usage;
}

async function getRoomUsageMap_Basic(examId, rooms) {
  const usage = {};

  for (const room of rooms) {
    const count = await DutyAssignment.countDocuments({
      exam: examId,
      room: room
    });

    usage[room] = {
      label: room,
      count: count,
      capacity: 1 // default for format B
    };
  }

  return usage;
}

/* ===================================================
   AUTO ASSIGN  (FINAL FIXED VERSION)
   =================================================== */
/* ===================================================
   AUTO ASSIGN DUTIES (Smarter Logic)
   =================================================== */
exports.autoAssign = async (req, res) => {
  try {
    const { examId } = req.body;
    if (!examId) return res.status(400).json({ message: "examId required" });

    const exam = await Exam.findById(examId);
    if (!exam) return res.status(404).json({ message: "Exam not found" });

    // 1. Calculate Need
    const existingAssignments = await DutyAssignment.find({ exam: examId, status: { $ne: 'cancelled' } });
    const currentCount = existingAssignments.length;
    let needed = (exam.totalInvigilatorsRequired || 0) - currentCount;

    if (needed <= 0) {
      return res.json({ message: "Requirement already met", assignments: [], skippedLog: [] });
    }

    // 2. Identify Empty Rooms
    const examRooms = exam.rooms && exam.rooms.length > 0 ? exam.rooms : ["Standard Room"];
    let emptyRooms = [];

    for (const r of examRooms) {
      const rName = typeof r === 'string' ? r : r.roomNumber;
      // Check if room is already taken
      const isTaken = existingAssignments.some(a => a.room === rName);
      if (!isTaken) emptyRooms.push(rName);
    }

    if (emptyRooms.length === 0) {
      return res.status(400).json({ message: "No empty rooms available for assignment." });
    }

    // 3. Fetch Candidates (Exclude Professors)
    const facultyList = await User.find({ 
        role: "faculty", 
        isAvailable: true,
        designation: { $ne: 'Professor' } // ✅ Seniority Rule
    }).select('name email unavailableDates designation');
    
    // Sort by duty load
    const dutyLoadMap = await getFacultyDutyLoadMap(); 
    facultyList.sort((a, b) => {
      const loadA = dutyLoadMap[a._id] || 0;
      const loadB = dutyLoadMap[b._id] || 0;
      if (loadA !== loadB) return loadA - loadB; 
      return a.name.localeCompare(b.name); 
    });

    const newAssignments = [];
    const skippedLog = []; 

    // 4. Allocation Loop
    for (const fac of facultyList) {
      // Stop if requirement met OR no more rooms
      if (needed <= 0 || emptyRooms.length === 0) break;

      // Skip if already in THIS exam
      if (existingAssignments.some(a => a.faculty.toString() === fac._id.toString())) {
        skippedLog.push(`${fac.name}: Already assigned to this exam.`);
        continue;
      }

      // Master Validation
      const validation = await validateFacultyForDuty(fac._id, exam.date, exam.startTime, exam.endTime);
      
      if (!validation.valid) {
        skippedLog.push(`${fac.name}: ${validation.reason}`);
        continue; 
      }

      // Assign to first empty room
      const targetRoom = emptyRooms.shift(); 

      const duty = await DutyAssignment.create({
        exam: examId,
        faculty: fac._id,
        room: targetRoom,
        date: exam.date,
        startTime: exam.startTime,
        endTime: exam.endTime,
        status: "assigned",
        substitutionRequest: undefined
      });

      newAssignments.push(duty);
      needed--;
    }

    if (newAssignments.length === 0) {
      return res.status(400).json({ 
        message: "Could not auto-assign any faculty. See log for details.", 
        skippedLog 
      });
    }

    // 🚨 WARNING: If we ran out of rooms or faculty but still need people
    let warningMsg = "";
    if (needed > 0) {
        warningMsg = ` (⚠️ Still need ${needed} more invigilators!)`;
    }

    const results = await DutyAssignment.find({ _id: { $in: newAssignments.map(a => a._id) } })
      .populate("faculty", "name email")
      .populate("exam", "examName");

    res.status(201).json({
      message: `Auto-assigned ${newAssignments.length} faculty.${warningMsg}`,
      assignments: results,
      skippedLog 
    });

  } catch (error) {
    console.error("AutoAssign Error:", error);
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   BUILDINGS (BLOCKS / FLOORS / ROOMS)
   =================================================== */

exports.getBuildings = async (req, res) => {
  try {
    const buildings = await Building.find().sort({ block: 1 }).lean();
    res.json(buildings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createBuilding = async (req, res) => {
  try {
    const { block, code, floors } = req.body;

    if (!block) {
      return res.status(400).json({ message: 'Block name required' });
    }

    const existing = await Building.findOne({ block });
    if (existing) {
      return res.status(400).json({ message: 'Block already exists' });
    }

    const building = await Building.create({
      block,
      code,
      floors: floors || []
    });

    res.status(201).json({ message: 'Building created', building });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// ----------------------------------------------------------
// TIME-CLASH VALIDATION FOR FACULTY DUTY ASSIGNMENT
// ----------------------------------------------------------
async function checkFacultyTimeClash(facultyId, examDate, startTime, endTime) {

  // Convert time "HH:MM" → minutes for comparison
  const toMinutes = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const newStart = toMinutes(startTime);
  const newEnd = toMinutes(endTime);

  // Get all duties of this faculty on the same date
  const existingDuties = await DutyAssignment.find({
    faculty: facultyId,
    date: examDate
  });

  // Check clash with each duty
  for (const duty of existingDuties) {
    const dutyStart = toMinutes(duty.startTime);
    const dutyEnd = toMinutes(duty.endTime);

    const isOverlap = newStart < dutyEnd && dutyStart < newEnd;

    if (isOverlap) {
      return {
        clash: true,
        existingDuty: duty
      };
    }
  }

  return { clash: false };
}

