const express = require("express");
const axios = require("axios");
const pLimit = require("p-limit").default;
const matchSpotifyTrack = require("../services/matchSpotifyTrack");

const router = express.Router();
const limit = pLimit(5);

const searchSongs = async (req, res) => {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ message: "Query required" });
  }

  try {
    // Call your local JioSaavn proxy
    const saavnRes = await axios.get(
      `http://127.0.0.1:5100/song/?query=${encodeURIComponent(q)}`,
    );

    const songs = Array.isArray(saavnRes.data) ? saavnRes.data : [];

    // console.log(`Search "${q}" → ${songs.length} JioSaavn results`);

    const tasks = songs.map((song) =>
      limit(async () => {
        const spotifyId = await matchSpotifyTrack(
          song.song,
          song.primary_artists,
        );

        // console.log(
        //   `Matched "${song.song}" by ${song.primary_artists} to Spotify ID: ${spotifyId}`,
        // );

        return {
          id: song.id,
          title: song.song,
          artist: song.primary_artists,
          album: song.album,
          image: song.image,
          duration: Number(song.duration),
          year: song.year,
          source: "jiosaavn",
          saavnUrl: song.media_url,
          spotifyId,
        };
      }),
    );

    const enrichedSongs = await Promise.all(tasks);

    return res.json(enrichedSongs);
  } catch (err) {
    console.error("Search route failed:", err.message);

    return res.status(500).json({
      message: err.message,
    });
  }
};

module.exports = { searchSongs };
