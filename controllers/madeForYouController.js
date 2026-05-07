// controllers/madeForYouController.js

const TrackHistory = require("../models/TrackHistory");
const { getNextTrack } = require("./nextTrackController");

exports.getMadeForYou = async (req, res) => {
  try {
    const userId = req.user.id;

    // 🎧 Get recent listening history
    const history = await TrackHistory.find({ userId })
      .sort({ playedAt: -1 })
      .limit(20);

    if (!history.length) return res.json([]);

    // 🧠 Weight recent tracks more
    const weightedSeeds = history.slice(0, 5);

    let recommendations = [];

    for (const track of weightedSeeds) {
      if (!track.spotifyId) continue;

      try {
        const reco = await getNextTrack(track.spotifyId);

        if (reco) {
          recommendations.push({
            id: reco.id,
            title: reco.title,
            artist: reco.artist,
            image: reco.image,
            source: reco.source,
            youtubeId: reco.youtubeId,
            spotifyId: reco.spotifyId,
          });
        }
      } catch (err) {
        console.warn("Reco failed for:", track.spotifyId);
      }
    }

    // 🔥 Remove duplicates
    const unique = Array.from(
      new Map(recommendations.map((s) => [s.id, s])).values(),
    );

    res.json(unique);
  } catch (err) {
    console.error("❌ MadeForYou error:", err);
    res.status(500).json({ error: "Failed to fetch recommendations" });
  }
};
