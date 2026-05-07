// const axios = require("axios");
// const { normalize, similarity } = require("../utils/SearchUtils");
// const getSpotifyToken = require("../utils/GetSpotifyToken");
// const redis = require("../utils/redisClient");

// async function matchSpotifyTrack(title, artist) {
//   const cacheKey = `spotify:match:${title}:${artist}`;
//   const cached = await redis.get(cacheKey);
//   if (cached) return cached;

//   try {
//     const token = await getSpotifyToken();

//     const response = await axios.get("https://api.spotify.com/v1/search", {
//       params: {
//         q: `${title} ${artist}`,
//         type: "track",
//         limit: 5,
//       },
//       headers: {
//         Authorization: `Bearer ${token}`,
//       },
//     });

//     const items = response.data.tracks.items;
//     if (!items.length) return null;

//     const normalizedTitle = normalize(title);
//     const normalizedArtist = normalize(artist);

//     let bestMatch = null;
//     let bestScore = 0;

//     for (const track of items) {
//       const trackTitle = normalize(track.name);
//       const trackArtist = normalize(track.artists.map((a) => a.name).join(" "));

//       const titleScore = similarity(normalizedTitle, trackTitle);
//       const artistScore = similarity(normalizedArtist, trackArtist);

//       const finalScore = titleScore * 0.7 + artistScore * 0.3;

//       if (finalScore > bestScore) {
//         bestScore = finalScore;
//         bestMatch = track;
//       }
//     }

//     if (bestScore > 0.6 && bestMatch) {
//       await redis.set(cacheKey, bestMatch.id, "EX", 86400);
//       return bestMatch.id;
//     }

//     return null;
//   } catch (err) {
//     console.error("Spotify match failed:", err);
//     return null;
//   }
// }

// module.exports = matchSpotifyTrack;

// -----------------------------------------------------------

const axios = require("axios");
const { normalize, similarity } = require("../utils/SearchUtils");
const getSpotifyToken = require("../utils/GetSpotifyToken");
const redis = require("../utils/redisClient");

async function matchSpotifyTrack(title, artist) {
  const cacheKey = `spotify:match:${title}:${artist}`;

  // ✅ Check cache
  const cached = await redis.get(cacheKey);
  if (cached) return cached;

  try {
    const token = await getSpotifyToken();

    // ✅ Stronger query
    const response = await axios.get("https://api.spotify.com/v1/search", {
      params: {
        q: `track:${title} artist:${artist}`,
        type: "track",
        limit: 10,
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const items = response?.data?.tracks?.items || [];
    if (!items.length) return null;

    const normalizedTitle = normalize(title);
    const normalizedArtist = normalize(artist);

    let bestMatch = null;
    let bestScore = 0;

    for (const track of items) {
      const trackTitle = normalize(track.name);
      const trackArtist = normalize(track.artists.map((a) => a.name).join(" "));

      // ✅ EXACT MATCH (fast path)
      if (
        trackTitle === normalizedTitle &&
        trackArtist.includes(normalizedArtist)
      ) {
        await redis.set(cacheKey, track.id, "EX", 86400);
        return track.id;
      }

      // ✅ scoring
      const titleScore = similarity(normalizedTitle, trackTitle);
      const artistScore = similarity(normalizedArtist, trackArtist);

      const finalScore =
        Math.max(titleScore, artistScore) * 0.6 +
        (titleScore + artistScore) * 0.4;

      if (finalScore > bestScore) {
        bestScore = finalScore;
        bestMatch = track;
      }
    }

    // ✅ relaxed threshold
    if (bestScore > 0.5 && bestMatch) {
      // cache only strong matches
      if (bestScore > 0.75) {
        await redis.set(cacheKey, bestMatch.id, "EX", 86400);
      }

      return bestMatch.id;
    }

    return null;
  } catch (err) {
    console.error("Spotify match failed:", err.message);
    return null;
  }
}

module.exports = matchSpotifyTrack;
