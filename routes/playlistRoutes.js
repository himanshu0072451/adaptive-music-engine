const express = require("express");
// const protect = require("../middleware/authMiddleware");
const protect = require("../middleware/spotifyProtect");
const refreshSpotifyToken = require("../middleware/refreshSpotifyToken");

const {
  createLocalPlaylist,
  getAllPlaylists,
  addSongToPlaylist,
  deleteLocalPlaylist,
  removeSongFromPlaylist,
  getAllTracks,
  //Spotify's ---------,
  createSpotifyPlaylist,
  unfollowSpotifyPlaylist,
  addTrackToSpotify,
  removeTrackFromeSpotify,
  getDiscoverPlaylists,
  getPlaylistDetails,
} = require("../controllers/PlaylistController");

const router = express.Router();

// ---------------- LOCAL PLAYLIST ROUTES ---------------- //
router.post("/", protect, createLocalPlaylist);
router.get("/", protect, refreshSpotifyToken, getAllPlaylists);
router.post("/:playlistId/addSong", protect, addSongToPlaylist);
router.delete("/:playlistId", protect, deleteLocalPlaylist);
router.delete("/:playlistId/removeSong", protect, removeSongFromPlaylist);

router.get("/GetAllTracks", protect, refreshSpotifyToken, getAllTracks);
router.get("/:id", protect, refreshSpotifyToken, getPlaylistDetails);

// ---------------- SPOTIFY PLAYLIST ROUTES ---------------- //
router.post(
  "/spotify/create-playlist",
  protect,
  refreshSpotifyToken,
  createSpotifyPlaylist
);
router.delete(
  "/spotify/:playlistId",
  protect,
  refreshSpotifyToken,
  unfollowSpotifyPlaylist
);
router.post(
  "/spotify/:playlistId/tracks",
  protect,
  refreshSpotifyToken,
  addTrackToSpotify
);
router.delete(
  "/spotify/:playlistId/tracks",
  protect,
  refreshSpotifyToken,
  removeTrackFromeSpotify
);

// router.get("/spotify/discover", protect, getDiscoverPlaylists);
module.exports = router;
