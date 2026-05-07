const mongoose = require("mongoose");

const trackPlaySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    trackId: {
      type: String, // Spotify Track ID or your own ID
      required: true,
    },
    count: {
      type: Number,
      default: 1,
    },
    lastPlayedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

trackPlaySchema.index({ user: 1, trackId: 1 }, { unique: true }); // prevents duplicates

module.exports = mongoose.model("TrackPlay", trackPlaySchema);
