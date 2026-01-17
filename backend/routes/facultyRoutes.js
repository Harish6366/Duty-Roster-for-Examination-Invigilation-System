const express = require('express');
const router = express.Router();
const controller = require('../controllers/facultyController');
const { protect, restrictTo } = require('../middleware/auth'); // Check your middleware naming

// Apply Middleware globally to this router
router.use(protect);
router.use(restrictTo('faculty'));

// Dashboard
router.get('/dashboard', controller.getFacultyDashboard);

// Duties
router.get('/duties', controller.getMyDuties);
router.put('/duty-status', controller.updateDutyStatus); // For Accept/Complete

// Substitution
router.post('/request-substitution', controller.requestSubstitution);
router.put('/cancel-substitution', controller.cancelSubstitutionRequest);

// Availability & Profile
router.get('/profile', controller.getProfile);
router.get('/availability', controller.getAvailability);
router.put('/availability', controller.updateAvailability);

// Notifications
router.get('/notifications', controller.getNotifications);

module.exports = router;