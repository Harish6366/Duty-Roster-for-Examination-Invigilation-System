const express = require('express');
const router = express.Router();
// Import controller functions
const { register, login, getProfile } = require('../controllers/authController');
// Import middleware (Using the alias 'authenticate' or 'protect' works now)
const { protect } = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Protected route
router.get('/profile', protect, getProfile);

// Optional: Add /me alias if you used it in frontend previously
router.get('/me', protect, getProfile);

module.exports = router;