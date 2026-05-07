const mongoose = require("mongoose");

const PlaylistSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trackIds: [{ type: String, ref: "Track" }],
    description: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Playlist", PlaylistSchema);
