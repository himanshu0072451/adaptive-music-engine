const Playlist = require("../models/Playlist");
const axios = require("axios");
const { getCached, setCache } = require("../utils/redisUtil");

exports.createPlaylist = async ({ name, description, userId }) => {
  return await Playlist.create({
    name,
    description,
    user: userId,
    trackIds: [],
  });
};

exports.fetchAllPlaylists = async (user) => {
  const redisKey = `playlists:${user._id}`;
  const cached = await getCached(redisKey);
  if (cached) return { cached: true, ...cached };

  const localPlaylists = await Playlist.find({ user: user._id });
  let spotifyPlaylists = [];

  if (user.spotifyAccessToken) {
    const res = await axios.get("https://api.spotify.com/v1/me/playlists", {
      headers: { Authorization: `Bearer ${user.spotifyAccessToken}` },
    });
    spotifyPlaylists = res.data.items.map((p) => ({
      id: p.id,
      name: p.name,
      spotify: true,
      tracksUrl: p.tracks.href,
      image: p.images?.[0]?.url || null,
    }));
  }

  const data = { local: localPlaylists, spotify: spotifyPlaylists };
  await setCache(redisKey, data);
  return { cached: false, ...data };
};
