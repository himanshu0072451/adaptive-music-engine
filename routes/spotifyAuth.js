const express = require("express");
const axios = require("axios");
const querystring = require("querystring");
const router = express.Router();
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const spotifyProtect = require("../middleware/spotifyProtect");

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI;

// STEP 1: Redirect to Spotify Auth
router.get("/login", (req, res) => {
  // const scope =
  //   "user-read-email user-read-private playlist-read-private playlist-read-collaborative user-read-recently-played user-top-read user-read-currently-playing user-read-playback-state playlist-modify-public playlist-modify-private";

  const scope = "user-read-email user-read-private";

  const query = querystring.stringify({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope,
  });

  res.redirect(`https://accounts.spotify.com/authorize?${query}`);
});

// STEP 2: Spotify Callback
router.get("/callback", async (req, res) => {
  const code = req.query.code;

  try {
    const tokenResponse = await axios.post(
      "https://accounts.spotify.com/api/token",
      querystring.stringify({
        code,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
      {
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(CLIENT_ID + ":" + CLIENT_SECRET).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
      },
    );

    const { access_token, refresh_token } = tokenResponse.data;

    // OPTIONAL: Get user info from Spotify
    const userResponse = await axios.get("https://api.spotify.com/v1/me", {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    const spotifyUser = userResponse.data;
    console.log(JSON.stringify(spotifyUser));
    if (process.env.NODE_ENV === "development") {
    }
    // 🔒 Save to your User DB
    const updatedUser = await User.findOneAndUpdate(
      { spotifyId: spotifyUser.id }, // match by spotifyId
      {
        spotifyId: spotifyUser.id,
        email: spotifyUser.email,
        name: spotifyUser.display_name,
        spotifyAccessToken: access_token,
        spotifyRefreshToken: refresh_token,
        spotifyTokenExpiresAt: new Date(Date.now() + 3600 * 1000), // token valid for 1 hour
      },
      { upsert: true, new: true },
    );

    const jwtToken = jwt.sign({ id: updatedUser._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    // Optionally issue your own JWT token here and send it back
    // res.json({
    //   message: "Spotify login success!",
    //   JwtToken: token,
    //   user: {
    //     id: updatedUser._id,
    //     email: updatedUser.email,
    //     name: updatedUser.name,
    //     accessToken: updatedUser.spotifyAccessToken,
    //     refreshToken: updatedUser.spotifyRefreshToken,
    //   },
    // });

    // res.cookie("jwt", jwtToken, {
    //   httpOnly: true,
    //   secure: false, // true in production
    //   sameSite: "Lax",
    //   maxAge: 7 * 24 * 60 * 60 * 1000,
    // });

    res.cookie("jwt", jwtToken, {
      httpOnly: true,
      sameSite: "Lax",
      secure: false,
      path: "/",
    });

    // ✅ Redirect to your frontend dashboard
    res.redirect("http://127.0.0.1:8000/auth-callback");
  } catch (err) {
    if (err.response) {
      console.error(
        "Spotify API Error:",
        err.response.status,
        err.response.data,
      );
    } else {
      console.error("Error:", err.message);
    }
    res.status(500).json({ error: "Spotify auth failed" });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("jwt");
  res.json({ message: "Logged out" });
});

router.get("/user/me", spotifyProtect, (req, res) => {
  console.log("[/user/me] Cookies:", req.cookies);
  console.log("[/user/me] Authenticated user:", req.user);

  res.json({
    message: "User fetched successfully",
    user: req.user,
  }); // ✅ single response, informative
});

module.exports = router;
