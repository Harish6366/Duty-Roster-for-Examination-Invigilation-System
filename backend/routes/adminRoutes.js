const express = require('express');
const router = express.Router();

const {
  // faculty
  getAllFaculty,
  getFacultyById,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  updateFacultyPassword,
  updateFacultyPasswordByEmail,
  
  // ✅ FIX: Import the new function here!
  previewEmployeeId, 

  // exams
  createExam,
  getAllExams,
  getExamById,
  updateExam,
  deleteExam,

  // duties
  assignDuty,
  getAllDutyAssignments,
  getDutyAssignmentById,
  updateDutyAssignment,
  deleteDutyAssignment,
  autoAssign,

  // dashboard & substitution
  getDashboardStats,
  getSubstitutionRequests,
  handleSubstitutionRequest,

  // buildings
  getBuildings,
  createBuilding
} = require('../controllers/adminController');



console.log({
  getAllFaculty,
  getFacultyById,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  updateFacultyPassword,
  updateFacultyPasswordByEmail,
  previewEmployeeId
});

const { authenticate, authorize } = require('../middleware/auth');

// Require authentication + admin role
router.use(authenticate);
router.use(authorize('admin'));


/* ======================================
   FACULTY ROUTES
====================================== */
router.get('/faculty', getAllFaculty);

// ✅ NEW: Specific route MUST come before dynamic /:id route
router.get('/faculty/preview-id', previewEmployeeId);

router.get('/faculty/:id', getFacultyById);
router.post('/faculty', createFaculty);
router.put('/faculty/:id', updateFaculty);
router.delete('/faculty/:id', deleteFaculty);
router.put('/faculty/:id/password', updateFacultyPassword);
router.put('/faculty/email/:email/password', updateFacultyPasswordByEmail);


/* ======================================
   EXAM ROUTES
====================================== */
router.get('/exams', getAllExams);
router.get('/exams/:id', getExamById);
router.post('/exams', createExam);
router.put('/exams/:id', updateExam);
router.delete('/exams/:id', deleteExam);


/* ======================================
   DUTY ASSIGNMENT ROUTES
====================================== */
router.get('/duty-assignments', getAllDutyAssignments);
router.get('/duty-assignments/:id', getDutyAssignmentById);
router.post('/assign-duty', assignDuty);
router.put('/duty-assignments/:id', updateDutyAssignment);
router.delete('/duty-assignments/:id', deleteDutyAssignment);
router.post('/auto-assign', autoAssign);


/* ======================================
   DASHBOARD + SUBSTITUTION
====================================== */
router.get('/dashboard-stats', getDashboardStats);
router.get('/substitution-requests', getSubstitutionRequests);
router.put('/handle-substitution', handleSubstitutionRequest);


/* ======================================
   BUILDING ROUTES
====================================== */
router.get('/buildings', getBuildings);
router.post('/buildings', createBuilding);


module.exports = router;
