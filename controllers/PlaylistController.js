// const axios = require("axios");
// const mongoose = require("mongoose");
// const Playlist = require("../models/Playlist");
// const Track = require("../models/Track");
// const { getCached, setCache, deleteCache } = require("../utils/redisUtil");
// const { chunkArray } = require("../utils/chunkUtil");
// const User = require("../models/User");

// exports.createLocalPlaylist = async (req, res) => {
//   const { name, description } = req.body;
//   if (!name)
//     return res.status(400).json({ error: "Playlist name is required" });

//   try {
//     const playlist = await Playlist.create({
//       name,
//       description,
//       user: req.user._id,
//       trackIds: [],
//     });

//     await User.findByIdAndUpdate(
//       req.user._id,
//       { $push: { playlists: playlist._id } },
//       { new: true }
//     );
//     res.status(201).json(playlist);
//   } catch (error) {
//     res
//       .status(500)
//       .json({ error: "Error creating playlist", details: error.message });
//   }
// };

// exports.getAllPlaylists = async (req, res) => {
//   try {
//     // Redis Caching (optional)
//     const redisKey = `playlists:${req.user._id}`;
//     const cached = await getCached(redisKey);
//     if (cached) {
//       if (process.env.NODE_ENV === "development") {
//         console.log("🎯 Serving playlists from Redis");
//       }
//       return res.json({
//         success: true,
//         playlists: JSON.parse(cached),
//         cached: true,
//       });
//     }

//     // Fetch local playlists from DB
//     const localPlaylists = await Playlist.find({ user: req.user._id });

//     // Fetch Spotify playlists if user has access token
//     let spotifyPlaylists = [];

//     if (req.user.spotifyAccessToken) {
//       try {
//         const spotifyRes = await axios.get(
//           "https://api.spotify.com/v1/me/playlists",
//           {
//             headers: {
//               Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//             },
//           }
//         );

//         spotifyPlaylists = spotifyRes.data.items.map((p) => ({
//           id: p.id,
//           name: p.name,
//           spotify: true,
//           tracksUrl: p.tracks.href,
//           image: p.images?.[0]?.url || null,
//         }));
//       } catch (err) {
//         console.warn(
//           "⚠️ Could not fetch Spotify playlists:",
//           err.response?.status,
//           err.response?.data?.error?.message || err.message
//         );
//       }
//     }

//     const playlists = {
//       local: localPlaylists,
//       spotify: spotifyPlaylists,
//     };

//     // Optional Redis caching
//     await setCache(redisKey, JSON.stringify(playlists), 3600);

//     // Final API response
//     res.json(playlists);
//   } catch (error) {
//     console.error("❌ Playlist fetch error:", error.message);
//     res.status(500).json({
//       error: "Failed to fetch playlists",
//       details: error.message,
//     });
//   }
// };

// exports.addSongToPlaylist = async (req, res) => {
//   const { playlistId } = req.params;
//   const { songId } = req.body;

//   try {
//     const playlist = await Playlist.findById(playlistId);
//     if (!playlist) return res.status(404).json({ error: "Playlist not found" });

//     if (playlist.trackIds.includes(songId)) {
//       return res.status(400).json({ error: "Song already in playlist" });
//     }

//     playlist.trackIds.push(songId);
//     await playlist.save();
//     res.json({ message: "Song added to local playlist", playlist });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ error: "Failed to add song", details: error.message });
//   }
// };

// exports.deleteLocalPlaylist = async (req, res) => {
//   const { playlistId } = req.params;
//   if (!mongoose.Types.ObjectId.isValid(playlistId)) {
//     return res.status(400).json({ error: "Invalid playlist ID" });
//   }

//   try {
//     const deletedPlaylist = await Playlist.deleteOne({
//       _id: playlistId,
//       user: req.user._id,
//     });
//     if (!deletedPlaylist)
//       return res.status(404).json({ error: "Playlist not found" });

//     await User.findByIdAndUpdate(req.user._id, {
//       $pull: { playlists: playlistId },
//     });
//     res.json({ message: "Playlist deleted successfully" });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ error: "Error deleting playlist", details: error.message });
//   }
// };

// exports.removeSongFromPlaylist = async (req, res) => {
//   const { playlistId } = req.params;
//   const { songId } = req.body;

//   try {
//     const playlist = await Playlist.findById(playlistId);
//     if (!playlist) return res.status(404).json({ error: "Playlist not found" });

//     playlist.songs = playlist.songs.filter((id) => id.toString() !== songId);
//     await playlist.save();

//     res.json({ message: "Song removed from local playlist", playlist });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ error: "Failed to remove song", details: error.message });
//   }
// };

// exports.getAllTracks = async (req, res) => {
//   const { playlistId, type } = req.query;
//   if (!playlistId || !type) {
//     return res
//       .status(400)
//       .json({ success: false, message: "playlistId & type required" });
//   }

//   try {
//     let TrackIds = [];
//     const redisKey = `${req.user._id}:${playlistId}:trackIds`;

//     // Try Redis cache.
//     const cached = await getCached(redisKey);
//     if (cached) {
//       console.log("🎯 Serving tracks from Redis");
//       const cachedTracks = await Track.find({ _id: { $in: cached } });
//       return res.json({ success: true, tracks: cachedTracks, cached: true });
//     }

//     if (type === "spotify") {
//       // Fetch tracks from Spotify
//       const spotifyRes = await axios.get(
//         `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
//         { headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` } }
//       );

//       const trackInfos = (spotifyRes.data.items || [])
//         .map(({ track }) => {
//           if (!track) return null;
//           return {
//             title: track.name,
//             trackId: track.id,
//             artist: track.artists.map((a) => a.name).join(", "),
//             image: track.album.images?.[0]?.url || "",
//             spotifyUri: track.uri,
//             searchQuery: `${track.name} ${track.artists?.[0]?.name || ""}`,
//           };
//         })
//         .filter(Boolean);

//       TrackIds = trackInfos.map((t) => t.trackId);
//     }
//     if (type === "local") {
//       const playlist = await Playlist.findById(playlistId);
//       if (!playlist) {
//         return res
//           .status(404)
//           .json({ success: false, message: "Playlist not found" });
//       }

//       TrackIds = playlist.trackIds || [];
//     }

//     const existingTracks = await Track.find({ _id: { $in: TrackIds } });
//     const existingTrackIds = new Set(
//       existingTracks.map((t) => t._id.toString())
//     );
//     const missingIds = TrackIds.filter((id) => !existingTrackIds.has(id));

//     // Fetch missing track metadata
//     let newlyFetchedTracks = [];
//     const batches = chunkArray(missingIds, 50);

//     for (const batch of batches) {
//       const spotifyRes = await axios.get(`https://api.spotify.com/v1/tracks`, {
//         headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` },
//         params: { ids: batch.join(",") },
//       });

//       const newTracks = (spotifyRes.data.tracks || [])
//         .filter(Boolean)
//         .map((t) => ({
//           _id: t.id,
//           title: t.name,
//           artists: t.artists.map((a) => a.name),
//           album: t.album.name,
//           image: t.album.images[0]?.url || null,
//           duration_ms: t.duration_ms,
//           popularity: t.popularity,
//           preview_url: t.preview_url,
//           youtubeId: null,
//         }));

//       newlyFetchedTracks.push(...(await Track.insertMany(newTracks)));
//     }

//     const allTracks = [...existingTracks, ...newlyFetchedTracks];

//     // Fetch YouTube video IDs
//     const tracksMissingVideoId = allTracks.filter((t) => !t.youtubeId);
//     if (tracksMissingVideoId.length > 0) {
//       const params = new URLSearchParams();
//       const trackMap = new Map();

//       for (const t of tracksMissingVideoId) {
//         const query = `${t.title} ${t.artists.join(" ")}`.toLowerCase();
//         params.append("title", t.title);
//         params.append("artist", t.artists.join(" "));
//         trackMap.set(query, t);
//       }

//       const ytRes = await axios.get(
//         `http://localhost:5000/api/search/GetId?${params.toString()}`
//       );
//       if (ytRes.data.success) {
//         for (const result of ytRes.data.results) {
//           const query = result.query?.toLowerCase();
//           const matchedTrack = trackMap.get(query);
//           if (matchedTrack && result.videoId) {
//             matchedTrack.youtubeId = result.videoId;
//             await matchedTrack.save();
//           }
//         }
//       }
//     }

//     const updatedTracks = await Track.find({ _id: { $in: TrackIds } });
//     await setCache(redisKey, updatedTracks, 3600);

//     return res.json({ success: true, tracks: updatedTracks });
//   } catch (error) {
//     console.error("Error fetching playlist tracks:", error);
//     return res.status(500).json({ success: false, message: "Server error" });
//   }
// };

// //Spotify Playlists:

// //Create a spotify Playlist!
// exports.createSpotifyPlaylist = async (req, res) => {
//   const { name, description = "", isPublic = false } = req.body;

//   if (!name) {
//     return res.status(400).json({ error: "Playlist name is required" });
//   }

//   try {
//     // Get current user's Spotify ID
//     const userRes = await axios.get("https://api.spotify.com/v1/me", {
//       headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` },
//     });

//     const userId = userRes.data.id;

//     // Create playlist
//     const playlistRes = await axios.post(
//       `https://api.spotify.com/v1/users/${userId}/playlists`,
//       {
//         name,
//         description,
//         public: isPublic,
//       },
//       {
//         headers: {
//           Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     res.json(playlistRes.data);
//   } catch (error) {
//     console.error(
//       "Error creating Spotify playlist:",
//       error.response?.data || error.message
//     );
//     res
//       .status(500)
//       .json({ error: "Failed to create playlist", details: error.message });
//   }
// };

// //Unfollow (delete) a Spotify playlist
// exports.unfollowSpotifyPlaylist = async (req, res) => {
//   const { playlistId } = req.params;

//   try {
//     await axios.delete(
//       `https://api.spotify.com/v1/playlists/${playlistId}/followers`,
//       {
//         headers: {
//           Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//         },
//       }
//     );

//     res.json({ message: "Playlist unfollowed (deleted) successfully" });
//   } catch (error) {
//     console.error(
//       "Error unfollowing Spotify playlist:",
//       error.response?.data || error.message
//     );
//     res
//       .status(500)
//       .json({ error: "Failed to unfollow playlist", details: error.message });
//   }
// };

// //Add Tracks to spotify playlist!
// exports.addTrackToSpotify = async (req, res) => {
//   const { playlistId } = req.params;
//   const { uris } = req.body; // array of Spotify track URIs, e.g. ["spotify:track:123", "spotify:track:456"]

//   if (!uris || !Array.isArray(uris)) {
//     return res
//       .status(400)
//       .json({ error: "uris must be an array of track URIs" });
//   }

//   try {
//     await axios.post(
//       `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
//       { uris },
//       {
//         headers: {
//           Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     res.json({ message: "Tracks added successfully" });
//   } catch (error) {
//     console.error(
//       "Error adding tracks to Spotify playlist:",
//       error.response?.data || error.message
//     );
//     res
//       .status(500)
//       .json({ error: "Failed to add tracks", details: error.message });
//   }
// };

// // Remove Tracks from spotify playlist!
// exports.removeTrackFromeSpotify = async (req, res) => {
//   const { playlistId } = req.params;
//   const { uris } = req.body; // array of track URIs to remove, e.g. ["spotify:track:123", "spotify:track:456"]

//   if (!uris || !Array.isArray(uris)) {
//     return res
//       .status(400)
//       .json({ error: "uris must be an array of track URIs" });
//   }

//   try {
//     const data = {
//       tracks: uris.map((uri) => ({ uri })),
//     };

//     await axios.delete(
//       `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
//       {
//         data,
//         headers: {
//           Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     res.json({ message: "Tracks removed successfully" });
//   } catch (error) {
//     console.error(
//       "Error removing tracks from Spotify playlist:",
//       error.response?.data || error.message
//     );
//     res
//       .status(500)
//       .json({ error: "Failed to remove tracks", details: error.message });
//   }
// };

// // exports.getDiscoverPlaylists = async (req, res) => {
// //   try {
// //     const REDIS_KEY = "spotifys:playlists";
// //     const CACHE_TTL_SECONDS = 86400; // 1 day
// //     // Check Redis cache
// //     let cacheData = await getCached(REDIS_KEY);
// //     if (cacheData) {
// //       return res.status(200).json({ playlists: JSON.parse(cacheData) });
// //     }

// //     // Fetch from external API
// //     const response = await axios.get(
// //       "https://spotify-scraper3.p.rapidapi.com/api/users/playlists?user_id=spotify",
// //       {
// //         headers: {
// //           "x-rapidapi-host": "spotify-scraper3.p.rapidapi.com",
// //           "x-rapidapi-key": process.env.RAPIDAPI_KEY,
// //         },
// //       }
// //     );

// //     const items = response?.data?.data?.user?.playlists;
// //     if (!Array.isArray(items) || items.length === 0) {
// //       return res.status(502).json({
// //         message: "No playlists returned from Spotify API",
// //       });
// //     }

// //     const playlists = items.filter(Boolean).map((item) => ({
// //       name: item.name,
// //       playlistId: item.id,
// //     }));

// //     // Save to Redis
// //     await setCache(REDIS_KEY, JSON.stringify(playlists), CACHE_TTL_SECONDS);

// //     return res.status(200).json({ playlists });
// //   } catch (error) {
// //     console.error("Error in getDiscoverPlaylists:", error.message);

// //     return res.status(500).json({
// //       message: "Internal Server Error: Failed to fetch playlists",
// //       error: error.message,
// //     });
// //   }
// // };

// ----------------------------------------------------------------------

const axios = require("axios");
const redisClient = require("../utils/redisClient");
const mongoose = require("mongoose");
const Playlist = require("../models/Playlist");
const Track = require("../models/Track");
const User = require("../models/User");
const { getCached, setCache, deleteCache } = require("../utils/redisUtil");
const { chunkArray } = require("../utils/chunkUtil");
const { getSpotifyPlaylistDetails } = require("../services/getSpotifyPlaylist");

// Create Local Playlist
exports.createLocalPlaylist = async (req, res) => {
  const { name, description } = req.body;
  if (!name)
    return res.status(400).json({ error: "Playlist name is required" });

  try {
    const playlist = await Playlist.create({
      name,
      description,
      user: req.user._id,
      trackIds: [],
    });

    await User.findByIdAndUpdate(
      req.user._id,
      { $push: { playlists: playlist._id } },
      { new: true }
    );

    await deleteCache(`playlists:${req.user._id}`);

    res.status(201).json(playlist);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Error creating playlist", details: error.message });
  }
};

// Get All Playlists (Local + Spotify)
// exports.getAllPlaylists = async (req, res) => {
//   try {
//     const forceFresh = req.query.fresh === true;
//     const redisKey = `playlists:${req.user._id}`;
//     if (!forceFresh) {
//       const cached = await getCached(redisKey);
//       if (cached) {
// if (process.env.NODE_ENV === "development") {
//   console.log("🎯 Serving playlists from Redis");
// }
//         return res.json({
//           success: true,
//           playlists: JSON.parse(cached),
//           cached: true,
//         });
//       }
//     }

//     const localPlaylists = await Playlist.find({ user: req.user._id });
//     let spotifyPlaylists = [];

//     if (req.user.spotifyAccessToken) {
//       try {
//         const spotifyRes = await axios.get(
//           "https://api.spotify.com/v1/me/playlists",
//           {
//             headers: {
//               Authorization: `Bearer ${req.user.spotifyAccessToken}`,
//             },
//           }
//         );

//         spotifyPlaylists = spotifyRes.data.items.map((p) => ({
//           id: p.id,
//           name: p.name,
//           spotify: true,
//           tracksUrl: p.tracks.href,
//           image: p.images?.[0]?.url || null,
//         }));
//       } catch (err) {
//         console.warn(
//           "⚠️ Could not fetch Spotify playlists:",
//           err.response?.status,
//           err.response?.data?.error?.message || err.message
//         );
//       }
//     }

//     const playlists = { local: localPlaylists, spotify: spotifyPlaylists };

//     await setCache(redisKey, JSON.stringify(playlists), 3600);

//     res.json(playlists);
//   } catch (error) {
//     console.error("❌ Playlist fetch error:", error.message);
//     res.status(500).json({
//       error: "Failed to fetch playlists",
//       details: error.message,
//     });
//   }
// };

exports.getAllPlaylists = async (req, res) => {
  try {
    let forceFresh = req.query.fresh === "true";
    const userId = req.user._id;
    const redisKey = `playlists:${userId}`;

    // 🔍 Check Redis cache
    if (!forceFresh) {
      const cached = await getCached(redisKey);
      if (cached) {
        const parsed = JSON.parse(cached);

        // 💣 Validate cached content
        const hasValidLocal = Array.isArray(parsed.local);
        const hasValidSpotify = Array.isArray(parsed.spotify);

        if (hasValidLocal || hasValidSpotify) {
          if (process.env.NODE_ENV === "development") {
            console.log("🎯 Serving from Redis cache");
          }

          return res.json({ success: true, playlists: parsed, cached: true });
        } else {
          console.warn("⚠️ Invalid cache found. Ignoring and fetching fresh.");
        }
      }
    }

    // ✅ Load Local Playlists from MongoDB
    const localPlaylists = await Playlist.find({ user: userId });

    // ✅ Load Spotify playlists
    let spotifyPlaylists = [];
    if (req.user.spotifyAccessToken) {
      try {
        const spotifyRes = await axios.get(
          "https://api.spotify.com/v1/me/playlists",
          {
            headers: {
              Authorization: `Bearer ${req.user.spotifyAccessToken}`,
            },
          }
        );

        spotifyPlaylists = spotifyRes.data.items.map((p) => ({
          id: p.id,
          name: p.name,
          spotify: true,
          tracksUrl: p.tracks.href,
          image: p.images?.[0]?.url || null,
        }));
      } catch (err) {
        console.warn(
          "⚠️ Spotify fetch error:",
          err.response?.status,
          err.response?.data?.error?.message || err.message
        );
      }
    }

    // const playlists = {
    //   local: localPlaylists ?? [],
    //   spotify: spotifyPlaylists ?? [],
    // };

    const localWithType = (localPlaylists ?? []).map((p) => ({
      ...p.toObject(), // convert Mongoose doc if needed
      type: "local",
    }));

    const spotifyWithType = (spotifyPlaylists ?? []).map((p) => ({
      ...p,
      type: "spotify",
    }));

    const playlists = {
      local: localWithType,
      spotify: spotifyWithType,
    };

    // ❗ Only cache if there’s at least some data
    const hasAnyPlaylists =
      playlists.local.length > 0 || playlists.spotify.length > 0;
    if (hasAnyPlaylists) {
      await setCache(redisKey, JSON.stringify(playlists), 3600);

      if (process.env.NODE_ENV === "development") {
        console.log("📦 Caching playlists:", playlists);
      }
    } else {
      console.warn("⚠️ No playlists found. Not caching anything.");
    }
    return res.json({ success: true, playlists, cached: false });
  } catch (error) {
    console.error("❌ getAllPlaylists error:", error.message);
    return res.status(500).json({
      error: "Failed to fetch playlists",
      details: error.message,
    });
  }
};

// Add Song to Local Playlist
exports.addSongToPlaylist = async (req, res) => {
  const { playlistId } = req.params;
  const { songId } = req.body;

  try {
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) return res.status(404).json({ error: "Playlist not found" });

    if (playlist.trackIds.includes(songId)) {
      return res.status(400).json({ error: "Song already in playlist" });
    }

    playlist.trackIds.push(songId);
    await playlist.save();

    await deleteCache(`playlists:${req.user._id}`);

    res.json({ message: "Song added to local playlist", playlist });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to add song", details: error.message });
  }
};

// Delete Local Playlist
exports.deleteLocalPlaylist = async (req, res) => {
  const { playlistId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(playlistId)) {
    return res.status(400).json({ error: "Invalid playlist ID" });
  }

  try {
    const deletedPlaylist = await Playlist.deleteOne({
      _id: playlistId,
      user: req.user._id,
    });
    if (!deletedPlaylist || deletedPlaylist.deletedCount === 0)
      return res.status(404).json({ error: "Playlist not found" });

    await User.findByIdAndUpdate(req.user._id, {
      $pull: { playlists: playlistId },
    });

    await deleteCache(`playlists:${req.user._id}`);

    res.json({ message: "Playlist deleted successfully" });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Error deleting playlist", details: error.message });
  }
};

// Remove Song from Local Playlist
exports.removeSongFromPlaylist = async (req, res) => {
  const { playlistId } = req.params;
  const { songId } = req.body;

  try {
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) return res.status(404).json({ error: "Playlist not found" });

    playlist.trackIds = playlist.trackIds.filter(
      (id) => id.toString() !== songId
    );
    await playlist.save();

    await deleteCache(`playlists:${req.user._id}`);

    res.json({ message: "Song removed from local playlist", playlist });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to remove song", details: error.message });
  }
};

// (No changes below this line unless you want cache for tracks too)

exports.getAllTracks = async (req, res) => {
  const { playlistId, type } = req.query;
  if (!playlistId || !type) {
    return res
      .status(400)
      .json({ success: false, message: "playlistId & type required" });
  }

  try {
    let TrackIds = [];
    const redisKey = `${req.user._id}:${playlistId}:trackIds`;

    const cached = await getCached(redisKey);
    if (cached) {
      console.log("🎯 Serving tracks from Redis");
      const cachedTracks = await Track.find({ _id: { $in: cached } });
      return res.json({ success: true, tracks: cachedTracks, cached: true });
    }

    if (type === "spotify") {
      const spotifyRes = await axios.get(
        `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
        { headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` } }
      );

      const trackInfos = (spotifyRes.data.items || [])
        .map(({ track }) => {
          if (!track) return null;
          return {
            title: track.name,
            trackId: track.id,
            artist: track.artists.map((a) => a.name).join(", "),
            image: track.album.images?.[0]?.url || "",
            spotifyUri: track.uri,
            searchQuery: `${track.name} ${track.artists?.[0]?.name || ""}`,
          };
        })
        .filter(Boolean);

      TrackIds = trackInfos.map((t) => t.trackId);
    }
    if (type === "local") {
      const playlist = await Playlist.findById(playlistId);
      if (!playlist) {
        return res
          .status(404)
          .json({ success: false, message: "Playlist not found" });
      }

      TrackIds = playlist.trackIds || [];
    }

    const existingTracks = await Track.find({ _id: { $in: TrackIds } });
    const existingTrackIds = new Set(
      existingTracks.map((t) => t._id.toString())
    );
    const missingIds = TrackIds.filter((id) => !existingTrackIds.has(id));

    let newlyFetchedTracks = [];
    const batches = chunkArray(missingIds, 50);

    for (const batch of batches) {
      const spotifyRes = await axios.get(`https://api.spotify.com/v1/tracks`, {
        headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` },
        params: { ids: batch.join(",") },
      });

      const newTracks = (spotifyRes.data.tracks || [])
        .filter(Boolean)
        .map((t) => ({
          _id: t.id,
          title: t.name,
          artists: t.artists.map((a) => a.name),
          album: t.album.name,
          image: t.album.images[0]?.url || null,
          duration_ms: t.duration_ms,
          popularity: t.popularity,
          preview_url: t.preview_url,
          youtubeId: null,
        }));

      newlyFetchedTracks.push(...(await Track.insertMany(newTracks)));
    }

    const allTracks = [...existingTracks, ...newlyFetchedTracks];

    const tracksMissingVideoId = allTracks.filter((t) => !t.youtubeId);
    if (tracksMissingVideoId.length > 0) {
      const params = new URLSearchParams();
      const trackMap = new Map();

      for (const t of tracksMissingVideoId) {
        const query = `${t.title} ${t.artists.join(" ")}`.toLowerCase();
        params.append("title", t.title);
        params.append("artist", t.artists.join(" "));
        trackMap.set(query, t);
      }

      const ytRes = await axios.get(
        `http://localhost:5000/api/search/GetId?${params.toString()}`
      );
      if (ytRes.data.success) {
        for (const result of ytRes.data.results) {
          const query = result.query?.toLowerCase();
          const matchedTrack = trackMap.get(query);
          if (matchedTrack && result.videoId) {
            matchedTrack.youtubeId = result.videoId;
            await matchedTrack.save();
          }
        }
      }
    }

    const updatedTracks = await Track.find({ _id: { $in: TrackIds } });
    await setCache(redisKey, updatedTracks, 3600);

    return res.json({ success: true, tracks: updatedTracks });
  } catch (error) {
    console.error("Error fetching playlist tracks:", error.message);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// exports.getPlaylistDetails = async (req, res) => {
//   const { id } = req.params;
//   const isSpotify = req.query.isSpotify === "true";

//   try {
//     const cacheKey = isSpotify
//       ? `spotify:playlist:${id}`
//       : `local:playlist:${id}`;
//     const cachedData = await redisClient.get(cacheKey);
//     if (cachedData) return res.status(200).json(JSON.parse(cachedData));

//     if (isSpotify) {
//       const token = req.user.spotifyAccessToken;
//       const playlistData = await getSpotifyPlaylistDetails(id, token);
//       await redisClient.setEx(cacheKey, 3600, JSON.stringify(playlistData)); // cache for 1 hour
//       return res.status(200).json(playlistData);
//     }

//     const playlist = await Playlist.findById(id).populate("trackIds");
//     if (!playlist) return res.status(404).json({ error: "Playlist not found" });

//     await redisClient.setEx(cacheKey, 3600, JSON.stringify(playlist));
//     res.status(200).json({
//       ...playlist.toObject(),
//       songs: playlist.trackIds, // alias for the frontend
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// };

//Spotify

// Create a Spotify Playlist

exports.getPlaylistDetails = async (req, res) => {
  const { id } = req.params;

  const isSpotify = !mongoose.Types.ObjectId.isValid(id); // Auto-detect

  try {
    const cacheKey = isSpotify
      ? `spotify:playlist:${id}`
      : `local:playlist:${id}`;
    const cachedData = await redisClient.get(cacheKey);
    if (cachedData) return res.status(200).json(JSON.parse(cachedData));

    if (isSpotify) {
      const token = req.user.spotifyAccessToken;
      const playlistData = await getSpotifyPlaylistDetails(id, token);
      await redisClient.setEx(cacheKey, 3600, JSON.stringify(playlistData));
      return res.status(200).json(playlistData);
    }

    const playlist = await Playlist.findById(id).populate("trackIds");
    if (!playlist) return res.status(404).json({ error: "Playlist not found" });

    const formatted = {
      ...playlist.toObject(),
      songs: playlist.trackIds, // alias for frontend
    };

    await redisClient.setEx(cacheKey, 3600, JSON.stringify(formatted));
    res.status(200).json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.createSpotifyPlaylist = async (req, res) => {
  const { name, description = "", isPublic = false } = req.body;

  if (!name) {
    return res.status(400).json({ error: "Playlist name is required" });
  }

  try {
    // Get Spotify user ID
    const userRes = await axios.get("https://api.spotify.com/v1/me", {
      headers: { Authorization: `Bearer ${req.user.spotifyAccessToken}` },
    });

    const userId = userRes.data.id;

    // Create playlist
    const playlistRes = await axios.post(
      `https://api.spotify.com/v1/users/${userId}/playlists`,
      {
        name,
        description,
        public: isPublic,
      },
      {
        headers: {
          Authorization: `Bearer ${req.user.spotifyAccessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Invalidate Redis playlist cache
    await deleteCache(`playlists:${req.user._id}`);

    res.json(playlistRes.data);
  } catch (error) {
    console.error(
      "❌ Error creating Spotify playlist:",
      error.response?.data || error.message
    );
    res
      .status(500)
      .json({ error: "Failed to create playlist", details: error.message });
  }
};

// Unfollow (delete) a Spotify playlist
exports.unfollowSpotifyPlaylist = async (req, res) => {
  const { playlistId } = req.params;

  try {
    await axios.delete(
      `https://api.spotify.com/v1/playlists/${playlistId}/followers`,
      {
        headers: {
          Authorization: `Bearer ${req.user.spotifyAccessToken}`,
        },
      }
    );

    // Invalidate Redis playlist cache
    await deleteCache(`playlists:${req.user._id}`);

    res.json({ message: "Playlist unfollowed (deleted) successfully" });
  } catch (error) {
    console.error(
      "❌ Error unfollowing Spotify playlist:",
      error.response?.data || error.message
    );
    res.status(500).json({
      error: "Failed to unfollow playlist",
      details: error.message,
    });
  }
};

// Add Tracks to Spotify Playlist
exports.addTrackToSpotify = async (req, res) => {
  const { playlistId } = req.params;
  const { uris } = req.body;

  if (!uris || !Array.isArray(uris)) {
    return res
      .status(400)
      .json({ error: "uris must be an array of track URIs" });
  }

  try {
    await axios.post(
      `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
      { uris },
      {
        headers: {
          Authorization: `Bearer ${req.user.spotifyAccessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Invalidate track cache for this playlist
    await deleteCache(`${req.user._id}:${playlistId}:trackIds`);

    res.json({ message: "Tracks added successfully" });
  } catch (error) {
    console.error(
      "❌ Error adding tracks to Spotify playlist:",
      error.response?.data || error.message
    );
    res.status(500).json({
      error: "Failed to add tracks",
      details: error.message,
    });
  }
};

// Remove Tracks from Spotify Playlist
exports.removeTrackFromeSpotify = async (req, res) => {
  const { playlistId } = req.params;
  const { uris } = req.body;

  if (!uris || !Array.isArray(uris)) {
    return res
      .status(400)
      .json({ error: "uris must be an array of track URIs" });
  }

  try {
    const data = {
      tracks: uris.map((uri) => ({ uri })),
    };

    await axios.delete(
      `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
      {
        data,
        headers: {
          Authorization: `Bearer ${req.user.spotifyAccessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Invalidate track cache for this playlist
    await deleteCache(`${req.user._id}:${playlistId}:trackIds`);

    res.json({ message: "Tracks removed successfully" });
  } catch (error) {
    console.error(
      "❌ Error removing tracks from Spotify playlist:",
      error.response?.data || error.message
    );
    res.status(500).json({
      error: "Failed to remove tracks",
      details: error.message,
    });
  }
};
