// models/Track.js
const mongoose = require("mongoose");

const trackSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true }, // Spotify track ID
    title: String,
    artists: [String],
    album: String,
    image: String,
    duration_ms: Number,
    preview_url: String,
    popularity: Number,
    youtubeId: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Track", trackSchema);
