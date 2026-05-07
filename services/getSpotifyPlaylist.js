const axios = require("axios");

const getSpotifyPlaylistDetails = async (playlistId, token) => {
  const response = await axios.get(
    `https://api.spotify.com/v1/playlists/${playlistId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return {
    id: response.data.id,
    name: response.data.name,
    description: response.data.description,
    coverImage: response.data.images?.[0]?.url,
    tracks: response.data.tracks.items.map((item) => ({
      name: item.track.name,
      artist: item.track.artists.map((a) => a.name).join(", "),
      previewUrl: item.track.preview_url,
      duration: item.track.duration_ms,
    })),
  };
};

module.exports = { getSpotifyPlaylistDetails };
