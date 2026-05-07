//WORKING CODE!
const axios = require("axios");
const getSpotifyToken = require("../utils/GetSpotifyToken");
const getGenresFromSpotify = require("../utils/getGenresFromSpotify");
const getRapidApiKey = require("../utils/getRapidApiKey");
const {
  getCachedGenres,
  cacheGenres,
  cacheFallback,
  getCachedFallback,
  cachePlaylistId,
  getCachedPlaylistId,
  getBackupFallback,
  cacheBackupFallback,
} = require("../services/redisService");
const pLimit = require("p-limit").default;

require("dotenv").config();

// Get User's Recently Played Tracks
async function getRecentlyPlayedTracks(token) {
  // const accessToken = await getSpotifyToken();
  if (!token) return [];

  try {
    const response = await axios.get(
      "https://api.spotify.com/v1/me/player/recently-played?limit=50",
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    return response.data.items.map((item) => ({
      id: item.track.id,
      title: item.track.name,
      artist: item.track.artists.map((a) => a.name).join(", "),
      album: item.track.album.name,
      thumbnail: item.track.album.images[0]?.url || "",
      preview_url: item.track.preview_url || "",
      popularity: item.track.popularity,
    }));
  } catch (err) {
    console.error(
      "❌ Failed to fetch recently played tracks:",
      err.response?.data || err.message || err
    );
    return [];
  }
}

// Get User's Top Tracks by time range
async function getTopTracks(timeRange = "medium_term", token) {
  // const accessToken = await getSpotifyToken();
  if (!token) return [];

  try {
    const response = await axios.get(
      `https://api.spotify.com/v1/me/top/tracks?time_range=${timeRange}&limit=50`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    return response.data.items.map((track) => ({
      id: track.id,
      title: track.name,
      artist: track.artists.map((a) => a.name).join(", "),
      album: track.album.name,
      thumbnail: track.album.images[0]?.url || "",
      preview_url: track.preview_url || "",
      popularity: track.popularity,
    }));
  } catch (err) {
    console.error(
      "❌ Failed to fetch top tracks:",
      err.response?.data || err.message
    );
    return [];
  }
}

// Generate Personalized Recommendations
async function getPersonalizedRecommendations(genres = [], year = null, token) {
  try {
    const recentlyPlayed = await getRecentlyPlayedTracks(token);
    const topTracksShort = await getTopTracks("short_term", token);
    const topTracksMedium = await getTopTracks("medium_term", token);
    const topTracksLong = await getTopTracks("long_term", token);

    const allTracks = [
      ...recentlyPlayed,
      ...topTracksShort,
      ...topTracksMedium,
      ...topTracksLong,
    ];

    // If user has no history → use fallback
    if (allTracks.length === 0) {
      const fallbackTracks = await getFallbackTracks(); // new helper
      return fallbackTracks;
    }

    if (genres.length === 0) {
      return allTracks.sort((a, b) => b.popularity - a.popularity).slice(0, 50);
    }

    const matchedTracks = [];
    const limit = pLimit(5);

    const tasks = allTracks.map((track) =>
      limit(async () => {
        const artistName = track.artist.split(",")[0].trim().toLowerCase();

        let artistGenres = await getCachedGenres(artistName);
        if (!artistGenres) {
          artistGenres = await getGenresFromSpotify(artistName, token);
          if (artistGenres.length > 0) {
            await cacheGenres(artistName, artistGenres);
          }
        }

        const matches = genres.some((genre) =>
          artistGenres.some((g) =>
            g.toLowerCase().includes(genre.toLowerCase())
          )
        );

        if (matches) {
          matchedTracks.push(track);
        }
      })
    );

    await Promise.allSettled(tasks);

    const uniqueTracks = Array.from(
      new Map(matchedTracks.map((track) => [track.id, track])).values()
    );

    return uniqueTracks
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, 50);
  } catch (err) {
    console.error("❌ Failed to generate personalized recommendations:", err);
    return [];
  }
}
//working!
// const getFallbackTracks = async () => {
//   const searchQuery = "Top 50 - India";
//   const playlistIdKey = "spotify:top50_india:playlistId";
//   const tracksKey = "spotify:top50_india:tracks";

//   try {
//     // 1. Try to get cached tracks
//     let cachedTracks = await getCachedFallback(tracksKey);
//     if (cachedTracks) return cachedTracks;

//     // 2. Try to get cached playlist ID
//     let cachedPlaylistId = await getCachedPlaylistId(playlistIdKey);

//     // 3. If playlist ID not cached, search it
//     if (!cachedPlaylistId) {
//       if (process.env.NODE_ENV === "development") {
//         console.log("🔍 Searching playlist on Spotify...");
//       }

//       const searchRes = await axios.get(
//         `https://spotify23.p.rapidapi.com/search/?q=${encodeURIComponent(
//           searchQuery
//         )}&type=playlists&offset=0&limit=10&numberOfTopResults=5`,
//         {
//           headers: {
//             "x-rapidapi-host": "spotify23.p.rapidapi.com",
//             "x-rapidapi-key": process.env.RAPIDAPI_KEY,
//           },
//         }
//       );

//       const playlists = searchRes.data.playlists.items;

//       const exactMatch = playlists.find(
//         (p) =>
//           p.data.name.trim().toLowerCase() === searchQuery.toLowerCase() &&
//           p.data.owner.name.toLowerCase() === "spotify"
//       );

//       if (!exactMatch) throw new Error("Playlist not found!");

//       cachedPlaylistId = exactMatch.data.uri.split(":").pop();

//       // Cache playlist ID for 1 week
//       await cachePlaylistId(playlistIdKey, cachedPlaylistId, 604800);
//     }

//     // 4. Fetch playlist tracks
//     const tracksRes = await axios.get(
//       `https://spotify23.p.rapidapi.com/playlist_tracks/?id=${cachedPlaylistId}&offset=0&limit=100`,
//       {
//         headers: {
//           "x-rapidapi-host": "spotify23.p.rapidapi.com",
//           "x-rapidapi-key": process.env.RAPIDAPI_KEY,
//         },
//       }
//     );

//     const tracks = tracksRes.data.items.map((item) => ({
//       id: item.track.id,
//       title: item.track.name,
//       artist: item.track.artists.map((a) => a.name).join(", "),
//       url: item.track.external_urls.spotify,
//       album: item.track.album.name,
//       thumbnail:
//         item.track.album.images[0]?.url || item.track.album.images[1]?.url,
//       preview_url: item?.track?.preview_url || "",
//       duration_ms: item.track.duration_ms,
//     }));

//     // 5. Cache tracks for 1 day or more if desired
//     await cacheFallback(tracksKey, tracks, 604800);
//     if (process.env.NODE_ENV === "development") {
//       console.log(`✅ Fetched and cached ${tracks.length} tracks.`);
//     }

//     return tracks;
//   } catch (err) {
//     console.error("❌ Error in getFallbackTracks:", err);
//     return null;
//   }
// };

// const getFallbackTracks = async () => {
//   const searchQuery = "Top 50 - India";
//   const playlistIdKey = "spotify:top50_india:playlistId";
//   const tracksKey = "spotify:top50_india:tracks";

//   try {
//     // 1. Try to get cached tracks
//     let cachedTracks = await getCachedFallback(tracksKey);
//     if (cachedTracks) return cachedTracks;

//     // 2. Try to get cached playlist ID
//     let cachedPlaylistId = await getCachedPlaylistId(playlistIdKey);

//     // 3. If playlist ID not cached, search it
//     if (!cachedPlaylistId) {
//       if (process.env.NODE_ENV === "development") {
//         console.log("🔍 Searching playlist on Spotify...");
//       }

//       const searchRes = await axios.get(
//         `https://spotify-scraper2.p.rapidapi.com/search?q=${encodeURIComponent(
//           searchQuery
//         )}&type=playlists&offset=0&limit=10&numberOfTopResults=5`,
//         {
//           headers: {
//             "x-rapidapi-host": "spotify23.p.rapidapi.com",
//             "x-rapidapi-key": process.env.RAPIDAPI_KEY,
//           },
//         }
//       );

//       const playlists = searchRes.data.playlists.items;

//       const exactMatch = playlists.find(
//         (p) =>
//           p.data.name.trim().toLowerCase() === searchQuery.toLowerCase() &&
//           p.data.owner.name.toLowerCase() === "spotify"
//       );

//       if (!exactMatch) throw new Error("Playlist not found!");

//       cachedPlaylistId = exactMatch.data.uri.split(":").pop();

//       // Cache playlist ID for 1 week
//       await cachePlaylistId(playlistIdKey, cachedPlaylistId, 604800);
//     }

//     // 4. Fetch playlist tracks
//     const tracksRes = await axios.get(
//       `https://spotify81.p.rapidapi.com/playlist_tracks?id=37i9dQZEVXbLZ52XmnySJg&offset=0&limit=100`,
//       {
//         headers: {
//           "x-rapidapi-host": "spotify81.p.rapidapi.com",
//           "x-rapidapi-key": process.env.RAPIDAPI_KEY,
//         },
//       }
//     );
//     console.log("Tracks: " + JSON.stringify(tracksRes.data, null, 2)); // pretty print JSON

//     const tracks = tracksRes.data.items.map((item) => ({
//       id: item.track.id,
//       title: item.track.name,
//       artist: item.track.artists.map((a) => a.name).join(", "),
//       url: item.track.external_urls.spotify,
//       album: item.track.album.name,
//       thumbnail:
//         item.track.album.images[0]?.url || item.track.album.images[1]?.url,
//       preview_url: item?.track?.preview_url || "",
//       duration_ms: item.track.duration_ms,
//     }));

//     // 5. Cache tracks for 1 day or more if desired
//     await cacheFallback(tracksKey, tracks, 604800);
//     if (process.env.NODE_ENV === "development") {
//       console.log(`✅ Fetched and cached ${tracks.length} tracks.`);
//     }

//     return tracks;
//   } catch (err) {
//     console.error("❌ Error in getFallbackTracks:", err.message);
//     return null;
//   }
// };

const getFallbackTracks = async () => {
  const searchQuery = "Top 50 - India";
  const playlistIdKey = "spotify:top50_india:playlistId";
  const tracksKey = "spotify:top50_india:tracks";
  const backupKey = "spotify:top50_india:backup"; // ✅ 1-month cache

  try {
    const backupTracks = await getBackupFallback(backupKey);

    if (backupTracks) {
      console.log("⚠️ Loaded from 30-day backup cache.");
      return backupTracks;
    }

    // 1. Check short-term cache
    let cachedTracks = await getCachedFallback(tracksKey);
    if (cachedTracks) return cachedTracks;

    // 2. Get playlist ID
    let cachedPlaylistId = await getCachedPlaylistId(playlistIdKey);

    if (!cachedPlaylistId) {
      if (process.env.NODE_ENV === "development") {
        console.log("🔍 Searching playlist on Spotify...");
      }

      const apiKey = await getRapidApiKey();

      try {
        //Primary API
        const searchRes = await axios.get(
          `https://spotify23.p.rapidapi.com/search/?q=${encodeURIComponent(
            searchQuery
          )}&type=playlists&offset=0&limit=10&numberOfTopResults=5`,
          {
            headers: {
              "x-rapidapi-host": "spotify23.p.rapidapi.com",
              "x-rapidapi-key": apiKey,
            },
          }
        );

        const playlists = searchRes.data.playlists.items;

        const exactMatch = playlists.find(
          (p) =>
            p.data.name.trim().toLowerCase() === searchQuery.toLowerCase() &&
            p.data.owner.name.toLowerCase() === "spotify"
        );

        if (!exactMatch) throw new Error("Playlist not found!");
        cachedPlaylistId = exactMatch.data.uri.split(":").pop();
      } catch (err) {
        //Fallback API
        if (process.env.NODE_ENV === "development") {
          console.warn("⚠️ Primary search API failed. Trying backup API...");
        }

        const searchRes = await axios.get(
          `https://spotify81.p.rapidapi.com/search?q=${encodeURIComponent(
            searchQuery
          )}&type=multi&offset=0&limit=10&numberOfTopResults=5
          )}`,
          {
            headers: {
              "x-rapidapi-host": "spotify81.p.rapidapi.com",
              "x-rapidapi-key": apiKey,
            },
          }
        );

        const playlists = searchRes.data.playlists?.items || [];
        const exactMatch = playlists.find(
          (p) => p.name.trim().toLowerCase() === searchQuery.toLowerCase()
        );

        if (!exactMatch) throw new Error("Backup API: Playlist not found!");
        cachedPlaylistId = exactMatch.id;
      }

      await cachePlaylistId(playlistIdKey, cachedPlaylistId, 604800); // 7 days
    }

    // 3. Fetch tracks
    const apiKey = await getRapidApiKey();
    let tracks = [];

    try {
      // 🌐 Primary API
      const tracksRes = await axios.get(
        `https://spotify23.p.rapidapi.com/playlist_tracks/?id=${cachedPlaylistId}&offset=0&limit=100`,
        {
          headers: {
            "x-rapidapi-host": "spotify23.p.rapidapi.com",
            "x-rapidapi-key": apiKey,
          },
        }
      );

      tracks = tracksRes.data.items.map((item) => ({
        id: item.track.id,
        title: item.track.name,
        artist: item.track.artists.map((a) => a.name).join(", "),
        url: item.track.external_urls.spotify,
        album: item.track.album.name,
        thumbnail:
          item.track.album.images[0]?.url || item.track.album.images[1]?.url,
        preview_url: item?.track?.preview_url || "",
        duration_ms: item.track.duration_ms,
      }));
    } catch (err) {
      // 🌐 Fallback API
      console.warn("⚠️ Primary playlist API failed. Trying backup API...");

      const backupRes = await axios.get(
        `https://spotify-scraper2.p.rapidapi.com/playlist_tracks?playlist_id=${cachedPlaylistId}&limit=100&offset=0&market=US&additional_types=track`,
        {
          headers: {
            "x-rapidapi-host": "spotify-scraper2.p.rapidapi.com",
            "x-rapidapi-key": apiKey,
          },
        }
      );

      const items = backupRes.data.tracks || [];
      tracks = items.map((item) => ({
        id: item.id,
        title: item.name,
        artist: item.artists?.map((a) => a.name).join(", "),
        url: item.external_url,
        album: item.album?.name,
        thumbnail: item.album?.images?.[0]?.url || "",
        preview_url: item.preview_url || "",
        duration_ms: item.duration_ms,
      }));
    }

    // 4. Cache results
    await cacheFallback(tracksKey, tracks, 86400); // 1 day
    await cacheBackupFallback(backupKey, tracks, 2592000); // 30 days

    if (process.env.NODE_ENV === "development") {
      console.log(`✅ Cached ${tracks.length} tracks (short-term + backup).`);
    }

    return tracks;
  } catch (err) {
    console.error("❌ Error in getFallbackTracks:", err.message);

    // 5. Load from backup
    const backupTracks = await getBackupFallback(backupKey);

    if (backupTracks) {
      console.log("⚠️ Loaded from 30-day backup cache.");
      return backupTracks;
    }

    console.warn("⚠️ No tracks available from any cache.");
    return null;
  }
};

module.exports = {
  getSpotifyToken,
  getRecentlyPlayedTracks,
  getTopTracks,
  getPersonalizedRecommendations,
  getFallbackTracks,
};
