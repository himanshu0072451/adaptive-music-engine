const express = require("express");
const spotifyProtect = require("../middleware/spotifyProtect");
const refreshSpotifyToken = require("../middleware/refreshSpotifyToken");
const {
  getLikedSongs,
  playTrack,
  getRecentTracks,
  likeSong,
  getTrendingTracks,
  getMp3Url,
} = require("../controllers/tracksController");

const {
  getNextTrack,
  getRadioSongs,
} = require("../controllers/nextTrackController");
const { resolvePlayback } = require("../controllers/playbackController");
const { searchSongs } = require("../controllers/searchController");
const { logPlay } = require("../controllers/trackHistoryController");
const { getMadeForYou } = require("../controllers/madeForYouController");

const router = express.Router();

router.get("/:trackId/like", spotifyProtect, likeSong);
router.get("/liked-tracks/", spotifyProtect, getLikedSongs);
router.post("/:trackId/play", spotifyProtect, playTrack);
router.get("/recent", spotifyProtect, getRecentTracks);
router.get("/trending", spotifyProtect, refreshSpotifyToken, getTrendingTracks);
router.get("/trackUrl", spotifyProtect, refreshSpotifyToken, getMp3Url);
router.get("/nextTrack", spotifyProtect, refreshSpotifyToken, getNextTrack);
router.get("/search", spotifyProtect, refreshSpotifyToken, searchSongs);
router.post(
  "/resolvePlayback",
  spotifyProtect,
  refreshSpotifyToken,
  resolvePlayback,
);
router.post("/log-play", spotifyProtect, logPlay);
router.get("/made-for-you", spotifyProtect, refreshSpotifyToken, getMadeForYou);
router.get("/radio", spotifyProtect, refreshSpotifyToken, getRadioSongs);

module.exports = router;
