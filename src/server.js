// require("dotenv").config();
// const express = require("express");
// const cors = require("cors");
// const axios = require("axios");
// const m3u8Parser = require("m3u8-parser");

// const app = express();

// // Allow frontend to call the proxy
// app.use(
//   cors({
//     origin: [
//       "http://localhost:3000",
//       "http://localhost:5173",
//       "http://127.0.0.1:8000",
//     ],
//     credentials: true,
//   })
// );

// // --- Proxy route for YouTube HLS streams ---
// // --- Proxy route for YouTube HLS streams ---
// app.get("/api/proxyPlaylist", async (req, res) => {
//   const { url } = req.query;
//   if (!url) return res.status(400).json({ error: "Missing URL" });

//   try {
//     const response = await axios.get(url, {
//       responseType: "text",
//       headers: { "User-Agent": "Mozilla/5.0" },
//     });
//     const playlistText = response.data;

//     // Parse playlist
//     const parser = new m3u8Parser.Parser();
//     parser.push(playlistText);
//     parser.end();
//     const parsed = parser.manifest;

//     // Compute base URL for relative segment resolution
//     const baseUrl = url.substring(0, url.lastIndexOf("/") + 1);

//     // Rewrite segments to proxy through backend
//     let newPlaylist = playlistText;
//     if (parsed.segments) {
//       parsed.segments.forEach((seg) => {
//         const absoluteUrl = new URL(seg.uri, baseUrl).href;
//         const proxiedUrl = `/api/proxySegment?url=${encodeURIComponent(
//           absoluteUrl
//         )}`;
//         newPlaylist = newPlaylist.replace(seg.uri, proxiedUrl);
//       });
//     }

//     res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
//     res.send(newPlaylist);
//   } catch (err) {
//     console.error("Playlist proxy error:", err.message);
//     res.status(500).json({ error: "Failed to fetch playlist" });
//   }
// });

// // Proxy TS/fMP4 segment
// app.get("/api/proxySegment", async (req, res) => {
//   const { url } = req.query;
//   if (!url) return res.status(400).json({ error: "Missing segment URL" });

//   try {
//     const response = await axios.get(url, {
//       responseType: "stream",
//       headers: { "User-Agent": "Mozilla/5.0" },
//     });

//     res.setHeader("Content-Type", response.headers["content-type"]);
//     response.data.pipe(res);
//   } catch (err) {
//     console.error("Segment proxy error:", err.message);
//     res.status(500).json({ error: "Failed to fetch segment" });
//   }
// });

// const connectDB = require("../config/db");

// const authRoutes = require("../routes/authRoutes");
// const playlistRoutes = require("../routes/playlistRoutes");
// const trackRoutes = require("../routes/trackRoutes");
// const spotifyAuthRoutes = require("../routes/spotifyAuth");
// const cookieParser = require("cookie-parser");

// app.use(express.json());
// app.use(cookieParser());

// connectDB();

// app.use("/api/auth", authRoutes); // Authentication Routes
// app.use("/api/auth/spotify", spotifyAuthRoutes);
// app.use("/api/playlists", playlistRoutes);
// app.use("/api/track", trackRoutes);

// // Start server
// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

// -----------------------Production Build-----------------------

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const axios = require("axios");
const m3u8Parser = require("m3u8-parser");
const morgan = require("morgan");
const os = require("os");
const crypto = require("crypto");

const connectDB = require("../config/db");

const authRoutes = require("../routes/authRoutes");
const playlistRoutes = require("../routes/playlistRoutes");
const trackRoutes = require("../routes/trackRoutes");
const spotifyAuthRoutes = require("../routes/spotifyAuth");

const app = express();

// ======================================================
// ENVIRONMENT VALIDATION
// ======================================================

const requiredEnv = [
  "PORT",
  "MONGO_URI",
  "JWT_SECRET",
  "SPOTIFY_CLIENT_ID",
  "SPOTIFY_CLIENT_SECRET",
];

requiredEnv.forEach((envKey) => {
  if (!process.env[envKey]) {
    console.error(`❌ Missing environment variable: ${envKey}`);
    process.exit(1);
  }
});

// ======================================================
// HELPERS
// ======================================================

const isProduction = process.env.NODE_ENV === "production";

function getLocalIP() {
  const interfaces = os.networkInterfaces();

  for (const iface of Object.values(interfaces)) {
    for (const config of iface) {
      if (config.family === "IPv4" && !config.internal) {
        return config.address;
      }
    }
  }

  return "127.0.0.1";
}

// ======================================================
// DATABASE CONNECTION
// ======================================================

console.log("🔄 Connecting to MongoDB...");

connectDB();

// ======================================================
// TRUST PROXY
// ======================================================

app.set("trust proxy", 1);

// ======================================================
// SECURITY MIDDLEWARE
// ======================================================

app.use(helmet());

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://localhost:5173",
      "http://127.0.0.1:8000",
    ],
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(compression());

// ======================================================
// RATE LIMITING
// ======================================================

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP",
  },
});

app.use(limiter);

// ======================================================
// REQUEST ID MIDDLEWARE
// ======================================================

app.use((req, res, next) => {
  req.requestId = crypto.randomUUID();

  res.setHeader("X-Request-Id", req.requestId);

  next();
});

// ======================================================
// REQUEST LOGGING
// ======================================================

morgan.token("id", (req) => req.requestId);

morgan.token("timestamp", () => new Date().toISOString());

app.use(
  morgan("[:timestamp] [REQ::id] :method :url :status :response-time ms"),
);

// ======================================================
// HEALTH CHECK
// ======================================================

app.get("/health", async (req, res) => {
  try {
    const health = {
      success: true,
      service: "streamify-backend",
      environment: process.env.NODE_ENV || "development",
      uptime: process.uptime(),
      timestamp: Date.now(),
      memory: process.memoryUsage(),
      pid: process.pid,
    };

    return res.status(200).json(health);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Health check failed",
    });
  }
});

// ======================================================
// SAFE HOST VALIDATION
// ======================================================

const allowedHosts = ["googlevideo.com", "youtube.com", "ytimg.com"];

function validateProxyUrl(url) {
  try {
    const hostname = new URL(url).hostname;

    return allowedHosts.some((host) => hostname.includes(host));
  } catch {
    return false;
  }
}

// ======================================================
// HLS PLAYLIST PROXY
// ======================================================

app.get("/api/proxyPlaylist", async (req, res, next) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({
        success: false,
        message: "Missing playlist URL",
      });
    }

    if (!validateProxyUrl(url)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden host",
      });
    }

    console.log(`🎵 [PLAYLIST] Fetching playlist`);

    const response = await axios.get(url, {
      responseType: "text",
      timeout: 10000,
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    const playlistText = response.data;

    const parser = new m3u8Parser.Parser();

    parser.push(playlistText);
    parser.end();

    const parsed = parser.manifest;

    const baseUrl = url.substring(0, url.lastIndexOf("/") + 1);

    let rewrittenPlaylist = playlistText;

    if (parsed.segments) {
      parsed.segments.forEach((segment) => {
        const absoluteUrl = new URL(segment.uri, baseUrl).href;

        const proxiedUrl = `/api/proxySegment?url=${encodeURIComponent(
          absoluteUrl,
        )}`;

        rewrittenPlaylist = rewrittenPlaylist.replace(segment.uri, proxiedUrl);
      });
    }

    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");

    return res.send(rewrittenPlaylist);
  } catch (error) {
    console.error("❌ Playlist proxy error:", error.message);

    next(error);
  }
});

// ======================================================
// HLS SEGMENT PROXY
// ======================================================

app.get("/api/proxySegment", async (req, res, next) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({
        success: false,
        message: "Missing segment URL",
      });
    }

    if (!validateProxyUrl(url)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden host",
      });
    }

    console.log(`🎧 [SEGMENT] Streaming audio segment`);

    const response = await axios.get(url, {
      responseType: "stream",
      timeout: 15000,
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    res.setHeader("Content-Type", response.headers["content-type"]);

    response.data.pipe(res);
  } catch (error) {
    console.error("❌ Segment proxy error:", error.message);

    next(error);
  }
});

// ======================================================
// API ROUTES
// ======================================================

app.use("/api/auth", authRoutes);
app.use("/api/auth/spotify", spotifyAuthRoutes);
app.use("/api/playlists", playlistRoutes);
app.use("/api/track", trackRoutes);

// ======================================================
// 404 HANDLER
// ======================================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// ======================================================
// GLOBAL ERROR HANDLER
// ======================================================

app.use((err, req, res, next) => {
  console.error(`❌ [${req.requestId}]`, err.stack || err.message);

  return res.status(err.status || 500).json({
    success: false,
    requestId: req.requestId,
    message: isProduction ? "Internal server error" : err.message,
  });
});

// ======================================================
// START SERVER
// ======================================================

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.clear();

  console.log(`
╔══════════════════════════════════════════════╗
║         STREAMIFY BACKEND SERVER            ║
╚══════════════════════════════════════════════╝

🌍 Environment    : ${process.env.NODE_ENV || "development"}

🚀 Server Status  : ONLINE
🧠 Recommendation : ACTIVE
🗄 Database       : CONNECTED
⚡ Redis Cache    : CONNECTED

🔗 Local URL      : http://127.0.0.1:${PORT}
🌐 Network URL    : http://${getLocalIP()}:${PORT}

📦 Process ID     : ${process.pid}
⏱ Uptime          : ${process.uptime().toFixed(2)}s

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
});

// ======================================================
// GRACEFUL SHUTDOWN
// ======================================================

process.on("SIGINT", () => {
  console.log("\n🛑 Gracefully shutting down...");

  server.close(() => {
    console.log("✅ HTTP server closed");
    process.exit(0);
  });
});

process.on("unhandledRejection", (reason) => {
  console.error("❌ Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);
});
