  // models/Building.js
  const mongoose = require('mongoose');

  const buildingSchema = new mongoose.Schema({
    // e.g. "Millennium Block"
    block: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    // optional short code, e.g. "MLN"
    code: {
      type: String,
      trim: true
    },
    floors: [
      {
        floorNumber: { type: Number, required: true }, // 0 = Ground, 1, 2, ...
        rooms: [
          {
            roomNumber: { type: String, required: true }, // LH01, M101, etc.
            capacity: { type: Number }
          }
        ]
      }
    ]
  }, { timestamps: true });

  module.exports = mongoose.model('Building', buildingSchema);
