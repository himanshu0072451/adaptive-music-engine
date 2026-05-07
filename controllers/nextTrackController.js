// const axios = require("axios");
// const TrackPlay = require("../models/TrackPlay");
// const {
//   getPersonalizedRecommendations,
// } = require("../services/spotifyService");
// const getApiKey = require("../utils/getYouTubeApiKey");

// exports.getNextTrack = async (req, res) => {
//   const token = req.user.spotifyAccessToken;
//   console.log(req.user.spotifyAccessToken);
//   const { spotifyTrackId } = req.query;

//   console.log("🎵 Next track request for Spotify ID:", spotifyTrackId);

//   if (!spotifyTrackId) {
//     return res.status(400).json({ error: "spotifyTrackId required" });
//   }

//   try {
//     const recs = await getPersonalizedRecommendations([], null, token);
//     if (!recs?.length) {
//       return res.status(404).json({ error: "No recommendations" });
//     }

//     const next = recs[Math.floor(Math.random() * recs.length)];

//     // JioSaavn first
//     let saavnUrl = null;
//     try {
//       const q = encodeURIComponent(`${next.title} ${next.artist}`);
//       const js = await axios.get(`http://localhost:5100/song/?query=${q}`);
//       const first = js.data?.[0];
//       saavnUrl = first?.media_url || first?.vlink;
//     } catch {}

//     if (saavnUrl) {
//       return res.json({
//         source: "jiosaavn",
//         title: next.title,
//         artist: next.artist,
//         url: saavnUrl,
//       });
//     }

//     // YouTube fallback
//     const yt = await axios.get("https://www.googleapis.com/youtube/v3/search", {
//       params: {
//         q: `${next.title} ${next.artist} official audio`,
//         part: "snippet",
//         type: "video",
//         maxResults: 1,
//         key: await getApiKey(),
//       },
//     });

//     const youtubeId = yt.data?.items?.[0]?.id?.videoId;

//     return res.json({
//       source: "youtube",
//       title: next.title,
//       artist: next.artist,
//       youtubeId,
//     });
//   } catch (err) {
//     console.error("❌ Next track error:", err);
//     res.status(500).json({ error: "Failed to get next track" });
//   }
// };

const axios = require("axios");
const {
  getPersonalizedRecommendations,
} = require("../services/spotifyService");
const getApiKey = require("../utils/getYouTubeApiKey");

exports.getNextTrack = async (req, res) => {
  try {
    const token = req.user?.spotifyAccessToken;
    const { spotifyTrackId } = req.query;

    console.log("🎵 Next track request for Spotify ID:", spotifyTrackId);

    if (!spotifyTrackId) {
      return res.status(400).json({ error: "spotifyTrackId required" });
    }

    if (!token) {
      return res.status(401).json({ error: "Spotify token missing" });
    }

    // 1️⃣ Get personalized recommendations
    const recs = await getPersonalizedRecommendations([], null, token);

    if (!Array.isArray(recs) || recs.length === 0) {
      return res.status(404).json({ error: "No recommendations available" });
    }

    // 2️⃣ Pick random recommendation (you can later improve scoring here)
    const next = recs[Math.floor(Math.random() * recs.length)];

    if (!next?.id) {
      return res.status(500).json({ error: "Invalid recommendation data" });
    }

    // 3️⃣ Try JioSaavn first
    try {
      const query = encodeURIComponent(`${next.title} ${next.artist}`);

      const js = await axios.get(`http://localhost:5100/song/?query=${query}`);

      const firstResult = Array.isArray(js.data) ? js.data[0] : null;

      const saavnUrl = firstResult?.media_url || firstResult?.vlink || null;

      if (saavnUrl) {
        return res.json({
          source: "jiosaavn",
          id: next.id,
          title: next.title,
          artist: next.artist,
          album: next.album,
          image: next.thumbnail,
          spotifyId: next.id,
          saavnUrl,
        });
      }
    } catch (err) {
      console.warn("⚠️ JioSaavn fallback failed:", err.message);
    }

    // 4️⃣ YouTube fallback
    try {
      const yt = await axios.get(
        "https://www.googleapis.com/youtube/v3/search",
        {
          params: {
            q: `${next.title} ${next.artist} official audio`,
            part: "snippet",
            type: "video",
            maxResults: 1,
            key: await getApiKey(),
          },
        },
      );

      const youtubeId = yt.data?.items?.[0]?.id?.videoId || null;

      if (!youtubeId) {
        return res.status(404).json({
          error: "No playable source found",
        });
      }

      return res.json({
        source: "youtube",
        id: next.id,
        title: next.title,
        artist: next.artist,
        album: next.album,
        image: next.thumbnail,
        spotifyId: next.id,
        youtubeId,
      });
    } catch (err) {
      console.error("❌ YouTube fallback failed:", err.message);
      return res.status(500).json({
        error: "All playback sources failed",
      });
    }
  } catch (err) {
    console.error("❌ Next track controller error:", err.message);
    return res.status(500).json({
      error: "Failed to get next track",
    });
  }
};

exports.getRadioSongs = async (req, res) => {
  try {
    const { seed } = req.query;

    if (!seed) {
      return res.status(400).json({ error: "Missing seed" });
    }

    const token = req.spotifyToken;

    const response = await axios.get(
      "https://api.spotify.com/v1/recommendations",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params: {
          seed_tracks: seed,
          limit: 20,
        },
      },
    );

    const tracks = response.data.tracks.map((t) => ({
      id: t.id,
      title: t.name,
      artist: t.artists.map((a) => a.name).join(", "),
      image: t.album.images[0]?.url,
      spotifyId: t.id,
      source: "spotify",
    }));

    res.json(tracks);
  } catch (err) {
    console.error("Radio API failed:", err.message);
    res.status(500).json({ error: "Failed to fetch radio songs" });
  }
};
