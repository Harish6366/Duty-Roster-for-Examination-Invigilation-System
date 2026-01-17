const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv').config();
const connectDB = require('./config/database');
const { errorHandler, notFound } = require('./middleware/error');

// Connect DB
connectDB();

const app = express();
const PORT = process.env.PORT || 50002;   // You used 50002 earlier – either is fine

// Middleware
app.use(cors());
app.use(express.json());

/* -------------------------------
   ROUTES
--------------------------------*/
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const facultyRoutes = require('./routes/facultyRoutes');

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/faculty', facultyRoutes);

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working!' });
});

/* -------------------------------
   ERROR HANDLERS
--------------------------------*/
app.use(notFound);       // 404 - must be before errorHandler
app.use(errorHandler);   // Main error handler

// Start the server
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
