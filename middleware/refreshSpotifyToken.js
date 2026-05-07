const User = require("../models/User");
const refereshSpotifyToken = require("../utils/refreshSpotifyToken");

const refreshSpotifyToken = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId);

    if (!user || !user.spotifyRefreshToken) {
      return res
        .status(401)
        .json({ success: false, message: "Spotify not linked." });
    }

    // Check if token is expired or about to expire (add buffer)
    if (new Date(user.spotifyTokenExpiresAt).getTime() < Date.now() + 60_000) {
      const response = await refereshSpotifyToken(user.spotifyRefreshToken);

      let newAccessToken = response.access_token;
      const newExpiresAt = Date.now() + response.expires_in * 1000;

      await User.findByIdAndUpdate(userId, {
        spotifyAccessToken: newAccessToken,
        spotifyTokenExpiresAt: newExpiresAt,
      });

      if (process.env.NODE_ENV === "development") {
        console.log(`🎵 Spotify token refreshed for user ${user.email}`);
      }
      req.spotifyToken = newAccessToken;
      req.user.spotifyAccessToken = newAccessToken;
    }

    next();
  } catch (error) {
    console.error("Token refresh error:", error);
    res
      .status(500)
      .json({ success: false, message: "Spotify token refresh failed." });
  }
};

module.exports = refreshSpotifyToken;
