// controllers/trackHistoryController.js

const TrackHistory = require("../models/TrackHistory");

exports.logPlay = async (req, res) => {
  try {
    const userId = req.user.id;
    const { song } = req.body;

    if (!song?.title) {
      return res.status(400).json({ error: "Invalid song data" });
    }

    await TrackHistory.create({
      userId,
      spotifyId: song.spotifyId || null,
      title: song.title,
      artist: song.artist,
      album: song.album || "",
    });

    res.json({ success: true });
  } catch (err) {
    console.error("❌ logPlay failed:", err);
    res.status(500).json({ error: "Failed to log play" });
  }
};
