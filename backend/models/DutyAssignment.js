const mongoose = require('mongoose');

const dutyAssignmentSchema = new mongoose.Schema({

  /* ======================================================
     EXAM & FACULTY
     ====================================================== */
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true
  },

  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  /* ======================================================
     ROOM & TIMING
     ====================================================== */
  room: {
    type: String,
    required: true
  },

  date: {
    type: Date,
    required: true
  },

  startTime: {
    type: String,
    required: true
  },

  endTime: {
    type: String,
    required: true
  },

  /* ======================================================
     DUTY STATUS
     ====================================================== */
  status: {
    type: String,
    // ✅ ADDED 'accepted' and 'completed' so faculty actions work
    enum: ['assigned', 'substitution_requested', 'accepted', 'completed'],
    default: 'assigned'
  },

  /* ======================================================
     SUBSTITUTION REQUEST DETAILS
     ====================================================== */
  substitutionRequest: {
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
      // ❌ REMOVED default: null (not needed inside nested obj)
    },

    requestedAt: {
      type: Date
    },

    reason: {
      type: String
      // ❌ REMOVED default: '' (to prevent empty objects being created)
    },

    // 🔥 Sub-status for admin review
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected']
      // ❌ CRITICAL FIX: REMOVED default: 'pending'
      // This ensures the object remains undefined until a request is actually made.
    },

    // Timeline fields
    approvedAt: { type: Date },
    rejectedAt: { type: Date }
  }

}, {
  timestamps: true
});


// ======================================================
// INDEXES
// ======================================================
dutyAssignmentSchema.index({ faculty: 1, date: 1 });
dutyAssignmentSchema.index({ _id: 1, 'substitutionRequest.status': 1 });


module.exports = mongoose.model('DutyAssignment', dutyAssignmentSchema);