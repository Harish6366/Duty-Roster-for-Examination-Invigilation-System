const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  examName: { type: String, required: true },
  semester: { type: String, required: true },
  subject: { type: String, required: true },

  // NEW FIELDS
  department: { type: String, required: true },    // CSE, ECE, MECH etc.
  block: { type: String, required: true },         // Building Block
  floor: { type: Number, required: true },         // Floor number

  date: { type: Date, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },

  rooms: [
    {
      roomNumber: String,
      capacity: Number,
      assignedInvigilators: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }]
    }
  ],

  totalInvigilatorsRequired: { type: Number, required: true }

}, { timestamps: true });

module.exports = mongoose.model('Exam', examSchema);
