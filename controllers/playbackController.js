// const axios = require("axios");
// const getApiKey = require("../utils/getYouTubeApiKey");

// /**
//  * POST /api/playback/resolve
//  * Body:
//  * {
//  *   spotifyTrackId,
//  *   title,
//  *   artist,
//  *   album
//  * }
//  */
// exports.resolvePlayback = async (req, res) => {
//   const { spotifyTrackId, title, artist } = req.body;

//   if (!spotifyTrackId || !title) {
//     return res.status(400).json({ error: "Missing required fields" });
//   }

//   // 1️⃣ JIOSAAVN FIRST
//   try {
//     const q = encodeURIComponent(`${title} ${artist || ""}`);
//     const saavnRes = await axios.get(`http://localhost:5100/song/?query=${q}`);

//     const first = saavnRes.data?.[0];
//     const saavnUrl = first?.media_url || first?.vlink;

//     if (saavnUrl) {
//       return res.json({
//         source: "jiosaavn",
//         url: saavnUrl,
//         spotifyTrackId,
//       });
//     }
//   } catch (err) {
//     console.warn("⚠️ JioSaavn failed");
//   }

//   // 2️⃣ YOUTUBE FALLBACK
//   try {
//     const ytRes = await axios.get(
//       "https://www.googleapis.com/youtube/v3/search",
//       {
//         params: {
//           q: `${title} ${artist} official audio`,
//           part: "snippet",
//           type: "video",
//           maxResults: 1,
//           key: await getApiKey(),
//         },
//       }
//     );

//     const videoId = ytRes.data?.items?.[0]?.id?.videoId;

//     if (!videoId) {
//       return res.status(404).json({ error: "No playback source found" });
//     }

//     return res.json({
//       source: "youtube",
//       youtubeId: videoId,
//       spotifyTrackId,
//     });
//   } catch (err) {
//     console.error("❌ YouTube failed:", err.message);
//     res.status(500).json({ error: "Playback resolution failed" });
//   }
// };

const axios = require("axios");

const cache = new Map();

exports.resolvePlayback = async (req, res) => {
  const { spotifyTrackId, title, artist, youtubeId } = req.body;

  if (!title) {
    return res.status(400).json({ error: "Missing title" });
  }

  const safeArtist = artist || "";
  const queryText = `${title} ${safeArtist}`.trim();
  const cacheKey = queryText.toLowerCase();

  // =========================
  // 🧠 Cache
  // =========================
  if (cache.has(cacheKey)) {
    console.log("⚡ Cache hit:", cacheKey);
    return res.json(cache.get(cacheKey));
  }

  let streamUrl = null;
  let source = null;
  let meta = {};

  console.log(`🎧 Resolving: ${queryText}`);

  // =========================
  // 1️⃣ JioSaavn
  // =========================
  try {
    const encoded = encodeURIComponent(queryText);

    const saavnRes = await axios.get(
      `http://localhost:5100/song/?query=${encoded}`,
      { timeout: 10000 },
    );

    const results = saavnRes.data || [];

    if (Array.isArray(results) && results.length > 0) {
      const best =
        results.find((r) =>
          r.title?.toLowerCase().includes(title.toLowerCase()),
        ) || results[0];

      streamUrl = best?.media_url || best?.vlink;

      if (streamUrl) {
        source = "jiosaavn";
        meta = {
          saavnId: best.id,
          image: best.image,
          album: best.album,
        };

        console.log("✅ Saavn success");
      }
    }
  } catch (err) {
    console.warn("⚠️ Saavn failed:", err.message);
  }

  // =========================
  // 2️⃣ YouTube Fallback
  // =========================
  if (!streamUrl) {
    try {
      let finalVideoId = youtubeId;

      // 🔍 search if not provided
      if (!finalVideoId) {
        const ytSearch = await axios.get(
          "https://www.googleapis.com/youtube/v3/search",
          {
            params: {
              q: `${queryText} official audio`,
              part: "snippet",
              type: "video",
              maxResults: 1,
              key: process.env.YOUTUBE_API_KEY,
            },
            timeout: 8000,
          },
        );

        finalVideoId = ytSearch.data?.items?.[0]?.id?.videoId;
      }

      if (!finalVideoId) {
        throw new Error("No YouTube video found");
      }

      if (!process.env.YT_API) {
        throw new Error("YT_API not configured");
      }

      const ytAudio = await axios.get(`${process.env.YT_API}/audio`, {
        params: { videoId: finalVideoId },
        timeout: 10000,
      });

      streamUrl = ytAudio.data?.audioUrl;

      if (streamUrl) {
        source = "youtube";
        meta = { youtubeId: finalVideoId };

        console.log("✅ YouTube success");
      }
    } catch (err) {
      console.warn("⚠️ YouTube failed:", err.message);
    }
  }

  // =========================
  // ❌ Final check
  // =========================
  if (!streamUrl) {
    return res.status(404).json({
      error: "No playable source found",
    });
  }

  const response = {
    streamUrl,
    source,
    spotifyTrackId: spotifyTrackId || null,
    meta,
  };

  cache.set(cacheKey, response);

  return res.json(response);
};
