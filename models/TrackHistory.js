// models/TrackHistory.js

const mongoose = require("mongoose");

const trackHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  spotifyId: {
    type: String,
    default: null,
  },

  title: String,
  artist: String,
  album: String,

  playedAt: {
    type: Date,
    default: Date.now,
  },
});

// 🔥 Index for fast queries
trackHistorySchema.index({ userId: 1, playedAt: -1 });

module.exports = mongoose.model("TrackHistory", trackHistorySchema);