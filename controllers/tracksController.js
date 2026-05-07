const User = require("../models/User");
const TrackPlay = require("../models/TrackPlay");
const { getCached, setCache, deleteCache } = require("../utils/redisUtil");
const axios = require("axios");

exports.likeSong = async (req, res) => {
  const userID = req.user._id;
  const { trackId } = req.params;

  if (!trackId) {
    if (process.env.NODE_ENV === "development") {
      console.log("TrackID is missing.");
    }
    return res.status(400).json({ error: "TrackId is missing." });
  }

  try {
    const user = await User.findById(userID);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const isAlreadyLiked = user.likedSongs.includes(trackId);

    if (!isAlreadyLiked) {
      await User.findByIdAndUpdate(userID, {
        $addToSet: { likedSongs: trackId },
      });
      return res.status(200).json({ success: "Song liked successfully!" });
    }

    await User.findByIdAndUpdate(userID, {
      $pull: { likedSongs: trackId },
    });

    return res.status(200).json({ success: "Song disliked successfully!" });
  } catch (error) {
    console.error("An error occurred while liking songs:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

exports.getLikedSongs = async (req, res) => {
  const userID = req.user._id;

  try {
    //Check Redis cache first.
    const cachedData = await getCached(`likedSongs:${userID}`);
    if (cachedData) {
      return res.status(200).json(JSON.parse(cachedData));
    }

    // Fetch user and populate liked songs
    const user = await User.findById(userID).populate("likedSongs");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const likedTracks = user;

    // Optional: Cache the result
    await setCache(`likedSongs:${userID}`, JSON.stringify(likedTracks), 3600); // cache for 1 hour

    return res.status(200).json(likedTracks);
  } catch (error) {
    console.error("Error fetching liked songs:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

exports.playTrack = async (req, res) => {
  const userId = req.user._id; // From auth middleware
  const { trackId } = req.params;

  if (!trackId) {
    return res.status(400).json({ message: "Track ID is required" });
  }

  try {
    const updated = await TrackPlay.findOneAndUpdate(
      { user: userId, trackId },
      {
        $inc: { count: 1 },
        $set: { lastPlayedAt: new Date() },
      },
      { upsert: true, new: true }
    );

    await deleteCache(`topTracks:${userId}`);
    await deleteCache(`recentTracks:${userId}`);

    res.status(200).json({ message: "Track play logged", play: updated });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to log track play", error: error.message });
  }
};

exports.getTopTracks = async (req, res) => {
  const userId = req.user._id.toString();
  const cacheKey = `topTracks:${userId}`;

  try {
    // 1. Check cache
    const cached = await getCached(cacheKey);
    if (cached) {
      return res.status(200).json(JSON.parse(cached));
    }

    // 2. Query Mongo
    const topTracks = await TrackPlay.find({ user: userId })
      .sort({ count: -1 })
      .limit(10);

    // 3. Cache result for 1 hour
    await setCache(cacheKey, JSON.stringify(topTracks), "EX", 3600);

    res.status(200).json(topTracks);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch top tracks", error: error.message });
  }
};

exports.getRecentTracks = async (req, res) => {
  const userId = req.user._id.toString();
  const cacheKey = `recentTracks:${userId}`;

  try {
    // 1. Check Redis cache
    const cached = await getCached(cacheKey);
    if (cached) {
      return res.status(200).json(JSON.parse(cached));
    }

    // 2. Query MongoDB
    const recentPlays = await TrackPlay.find({ user: userId })
      .sort({ lastPlayedAt: -1 })
      .limit(10)
      .populate("trackId"); // Optional: if you want full track info

    // 3. Cache the result
    await setCache(cacheKey, JSON.stringify(recentPlays), "EX", 3600); // 1 hour

    res.status(200).json(recentPlays);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch recent tracks", error: err.message });
  }
};

exports.getTrendingTracks = async (req, res) => {
  try {
    const { playlistId = "37i9dQZEVXbLZ52XmnySJg", name = "Top 50 - India" } =
      req.query;

    if (!playlistId) {
      return res.status(400).json({ message: "Missing playlistId in query" });
    }

    const cacheKey = `trending:${name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_")}`;

    // Check Redis cache
    const cached = await getCached(cacheKey);
    if (cached) {
      console.log(`Serving ${name} from cache`);
      return res
        .status(200)
        .json({ trendingTracks: JSON.parse(cached), fromCache: true });
    }

    // If token is available, fetch fresh data
    if (req.user.spotifyAccessToken) {
      const apiRes = await axios.get(
        `https://spotify-scraper3.p.rapidapi.com/api/playlists/tracks?playlist_id=${playlistId}&offset=0&limit=25`,
        {
          headers: {
            "x-rapidapi-host": "spotify-scraper3.p.rapidapi.com",
            "x-rapidapi-key": process.env.RAPIDAPI_KEY,
          },
        }
      );

      const trendingTracks = apiRes?.data;

      // Store in Redis for 1 hour
      await setCache(cacheKey, JSON.stringify(trendingTracks), 3600);

      return res.status(200).json({ trendingTracks, fromCache: false });
    }

    return res.status(401).json({ message: "Spotify access token is missing" });
  } catch (error) {
    console.error("Error fetching trending tracks:", error.message);
    return res.status(500).json({
      message: "Failed to fetch trending tracks",
      error: error.message,
      status: error?.response?.status,
      data: error?.response?.data,
    });
  }
};

exports.getMp3Url = async (req, res) => {
  try {
    // const {
    //   spotifyId,
    //   title,
    //   artists,
    //   album,
    //   albumImage,
    //   durationMs,
    //   popularity,
    //   previewUrl,
    //   genre,
    //   videoId,
    // } = req.query;
    const {
      videoId,
      title,
      trackId,
      albumImage,
      thumbnail,
      genre,
      artists,
      album,
      durationMs,
      isPlaylist,
    } = req.query;

    // Forward request to actual backend API
    const apiResponse = await axios.get(
      "http://localhost:5000/api/mp3/getmp3",
      {
        params: {
          videoId,
          title,
          trackId,
          albumImage,
          thumbnail,
          genre,
          artists,
          album,
          durationMs,
          isPlaylist,
        },
        withCredentials: true, // set true if API needs cookies
      }
    );
    res.status(apiResponse.status).json(apiResponse.data);
    // console.log("Data: " + JSON.stringify(apiResponse.data));
  } catch (error) {
    console.error("❌ Middleware error:", error.response.data.error);

    if (error.response) {
      // Error from API
      res
        .status(error.response.status)
        .json(error.response.data || { error: "API error" });
    } else {
      res.status(500).json({ error: "Server error" });
    }
  }
};
