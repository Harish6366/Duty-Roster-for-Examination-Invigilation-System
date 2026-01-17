const DutyAssignment = require('../models/DutyAssignment');
const User = require('../models/User');

/* ===================================================
   1. GET FACULTY DASHBOARD STATS (With Auto-Complete)
   =================================================== */
exports.getFacultyDashboard = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const now = new Date();

    // 1. Fetch faculty details (Including Designation)
    const faculty = await User.findById(facultyId).select('name designation department');

    // 2. Fetch all duties
    let duties = await DutyAssignment.find({ faculty: facultyId })
      .populate('exam', 'examName subject date startTime endTime block floor rooms');

    // 3. AUTO-COMPLETE CHECK (Update DB if time passed)
    const updates = duties.map(async (duty) => {
        if (!duty.exam || duty.status === 'completed' || duty.status === 'substitution_requested') {
            return duty;
        }

        const dutyDateStr = new Date(duty.date).toISOString().split('T')[0];
        const dutyEndTime = new Date(`${dutyDateStr}T${duty.endTime}`);

        if (now > dutyEndTime) {
            duty.status = 'completed';
            await duty.save();
        }
        return duty;
    });

    duties = await Promise.all(updates);

    // 4. Calculate Stats
    const totalDuties = duties.length;
    const completedDuties = duties.filter(d => d.status === 'completed').length;
    const pendingRequests = duties.filter(d => 
        d.substitutionRequest?.status === 'pending'
    ).length;

    // Filter Upcoming
    const upcomingList = duties.filter(d => {
        if (!d.exam) return false;
        const examDateStr = new Date(d.date).toISOString().split('T')[0];
        const examStart = new Date(`${examDateStr}T${d.startTime}`);
        return examStart > now && d.status !== 'completed';
    });

    upcomingList.sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({
      faculty: {
          name: faculty.name,
          designation: faculty.designation || 'Assistant Professor', // ✅ Added Designation
          department: faculty.department
      },
      totalDuties,
      completedDuties,
      pendingRequests,
      upcomingDuties: upcomingList.slice(0, 5) 
    });

  } catch (error) {
    console.error("Dashboard Error:", error);
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   2. GET ALL DUTIES (With Auto-Complete Logic)
   =================================================== */
exports.getMyDuties = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const now = new Date();

    let duties = await DutyAssignment.find({ faculty: facultyId })
      .populate('exam', 'examName subject department block floor date startTime endTime')
      .sort({ date: 1, startTime: 1 });

    const updates = duties.map(async (duty) => {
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
    console.error("Get Duties Error:", error);
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   3. UPDATE DUTY STATUS (With Time Validation)
   =================================================== */
exports.updateDutyStatus = async (req, res) => {
  try {
    const { dutyId, status } = req.body;
    const validStatuses = ['assigned', 'substitution_requested', 'accepted', 'completed'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status.` });
    }

    const duty = await DutyAssignment.findOne({ _id: dutyId, faculty: req.user.id });
    if (!duty) return res.status(404).json({ message: 'Duty not found' });

    // TIME VALIDATION
    if (status === 'completed') {
      const now = new Date();
      const dutyDateStr = new Date(duty.date).toISOString().split('T')[0];
      const examEndTime = new Date(`${dutyDateStr}T${duty.endTime}`);

      if (now < examEndTime) {
         return res.status(400).json({ 
           message: `Cannot mark as completed yet. Exam ends at ${duty.endTime}.` 
         });
      }
    }

    duty.status = status;
    await duty.save();
    await duty.populate('exam', 'examName subject');

    res.json({ message: `Duty status updated to ${status}`, duty });

  } catch (error) {
    console.error("Update Status Error:", error);
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   4. REQUEST SUBSTITUTION
   =================================================== */
exports.requestSubstitution = async (req, res) => {
  try {
    const { dutyId, reason } = req.body;
    if(!reason) return res.status(400).json({ message: "Reason is required" });

    const duty = await DutyAssignment.findOne({ _id: dutyId, faculty: req.user.id });
    if (!duty) return res.status(404).json({ message: 'Duty not found' });

    if (duty.substitutionRequest?.status === 'pending') {
      return res.status(400).json({ message: 'Request already pending' });
    }

    duty.status = 'substitution_requested';
    duty.substitutionRequest = {
      requestedBy: req.user.id,
      reason,
      status: 'pending',
      requestedAt: new Date()
    };

    await duty.save();
    res.json({ message: 'Substitution request sent successfully', duty });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   5. CANCEL SUBSTITUTION REQUEST
   =================================================== */
exports.cancelSubstitutionRequest = async (req, res) => {
  try {
    const { dutyId } = req.body;
    const duty = await DutyAssignment.findOne({ _id: dutyId, faculty: req.user.id });

    if (!duty) return res.status(404).json({ message: 'Duty not found' });

    if (duty.substitutionRequest?.status !== 'pending') {
      return res.status(400).json({ message: 'Cannot cancel. Request is already processed.' });
    }

    duty.status = 'assigned';
    duty.substitutionRequest = undefined;
    await duty.save();

    res.json({ message: 'Substitution request cancelled' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ===================================================
   6. PROFILE & AVAILABILITY (With Designation)
   =================================================== */
exports.getProfile = async (req, res) => {
  try {
    // ✅ Include Designation in Profile
    const faculty = await User.findById(req.user.id).select('-password');
    res.json({
        ...faculty.toObject(),
        designation: faculty.designation || 'Assistant Professor'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Also used for GET /availability
exports.getAvailability = exports.getProfile;

exports.updateAvailability = async (req, res) => {
  try {
    const { isAvailable, unavailableDates } = req.body;

    let formattedDates = [];
    if (Array.isArray(unavailableDates)) {
        formattedDates = unavailableDates.map(d => new Date(d));
    }

    const faculty = await User.findByIdAndUpdate(
      req.user.id,
      { 
        isAvailable, 
        unavailableDates: formattedDates 
      },
      { new: true, runValidators: true }
    ).select('-password');

    res.json({ 
        message: 'Availability updated successfully', 
        faculty: {
            ...faculty.toObject(),
            designation: faculty.designation || 'Assistant Professor' // Preserve designation in response
        }
    });
  } catch (error) {
    console.error("Availability Error:", error);
    res.status(500).json({ message: "Failed to update availability." });
  }
};

/* ===================================================
   7. NOTIFICATIONS
   =================================================== */
exports.getNotifications = async (req, res) => {
  try {
    const duties = await DutyAssignment.find({ faculty: req.user.id })
      .populate('exam', 'examName')
      .sort({ updatedAt: -1 })
      .limit(10);

    const notifications = duties.map(d => {
        let msg = `Duty: ${d.exam?.examName || 'Exam'}`;
        let isNew = false;

        if (d.status === 'substitution_requested') msg += " (Sub Pending)";
        else if (d.substitutionRequest?.status === 'approved') {
             msg += " (Sub Approved)";
             isNew = true; 
        }
        else if (d.substitutionRequest?.status === 'rejected') {
             msg += " (Sub Rejected)";
             isNew = true;
        }
        else if (d.status === 'assigned') {
            msg += " (Assigned)";
            const created = new Date(d.createdAt).getTime();
            const now = new Date().getTime();
            if(now - created < 86400000) isNew = true; 
        }

        return {
            message: msg,
            time: d.updatedAt,
            read: !isNew
        };
    });

    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===================================================
   8. PLACEHOLDERS
   =================================================== */
exports.markNotificationRead = (req, res) => res.json({ message: "Read" });
exports.getSchedule = exports.getMyDuties;
exports.getPerformanceStats = (req, res) => res.json({ message: "Stats unavailable" });