# Streamify Backend

A production-focused music recommendation and streaming backend built with Node.js, Express, MongoDB, Redis, and Spotify integration.

This backend powers personalized music discovery, recommendation ranking, playlist management, playback resolution, listening analytics, and scalable music infrastructure.

The project focuses heavily on backend engineering concepts such as:
- recommendation systems
- behavioral ranking
- caching optimization
- proxy streaming
- authentication systems
- scalable API architecture

---

# Features

## Recommendation System

- Personalized music recommendations
- Genre affinity scoring
- Recency-based ranking
- Repeat-listen weighting
- Trending-aware recommendations
- Radio-style continuous playback
- Dynamic next-track prediction

---

## Music Infrastructure

- Spotify metadata integration
- HLS playlist proxying
- Audio segment streaming
- Playback resolution pipeline
- Listening history tracking

---

## Playlist System

### Local Playlists
- Create playlists
- Add/remove tracks
- Playlist persistence

### Spotify Playlist Integration
- Spotify playlist creation
- Add/remove Spotify tracks
- Playlist synchronization

---

## Authentication & Security

- JWT authentication
- Spotify OAuth integration
- Protected route middleware
- Secure cookie handling
- Request rate limiting
- Helmet security middleware

---

## Performance Optimization

- Redis-powered caching
- Response compression
- Request optimization
- Cached recommendation sessions
- Reduced repeated API computation

---

# Tech Stack

| Category | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| Database | MongoDB |
| Cache Layer | Redis |
| Authentication | JWT + Spotify OAuth |
| Streaming | HLS Proxy |
| Security | Helmet, Rate Limiting |
| Logging | Morgan |
| Compression | Compression Middleware |

---

# Project Structure

```txt
SPOTIFYBACKEND/
│
├── config/                 # Database and service configuration
├── controllers/            # Route controllers and business logic
├── middleware/             # Authentication and middleware
├── models/                 # Mongoose schemas
├── routes/                 # API route definitions
├── services/               # External services and integrations
├── src/
│   └── server.js           # Main application entry point
├── utils/                  # Utility/helper functions
│
├── .env                    # Environment variables
├── .gitignore
├── package.json
└── README.md
```

---

# Recommendation Architecture

## Recommendation Flow

1. User playback activity is logged
2. Listening behavior is analyzed
3. Genre and artist affinity scores are generated
4. Recommendation engine ranks tracks
5. Redis caches recommendation sessions
6. Personalized recommendations are returned

---

## Recommendation Signals

### Genre Affinity
Tracks from frequently played genres receive higher ranking priority.

### Repeat Frequency
Repeated listens increase track affinity weight.

### Recency Bias
Recently played songs influence recommendation scoring more strongly.

### Trending Adjustment
Trending songs may receive temporary recommendation boosts.

### Diversity Balancing
Overplayed tracks are partially penalized to improve music discovery.

---

# API Features

## Authentication APIs

- User signup/login
- JWT token generation
- Spotify OAuth authentication
- Protected profile routes

---

## Recommendation APIs

- Personalized recommendations
- Made-for-you feeds
- Radio recommendations
- Next-track prediction
- Trending tracks

---

## Track APIs

- Search tracks
- Resolve playback streams
- Log playback activity
- Fetch streaming URLs

---

## Playlist APIs

- Create playlists
- Add/remove tracks
- Spotify playlist sync
- Playlist retrieval

---

# Installation

## Clone Repository

```bash
git clone https://github.com/yourusername/spotifybackend.git
cd spotifybackend
```

---

## Install Dependencies

```bash
npm install
```

---

# Environment Variables

This project requires external services including:

- MongoDB
- Redis
- Spotify API
- Cloudinary
- YouTube API

Refer to `.env.example` for required configuration.

---

# Running the Project

## Development Mode

```bash
npm run dev
```

---

## Production Mode

```bash
npm start
```

---

# Health Check

```http
GET /health
```

### Example Response

```json
{
  "success": true,
  "service": "streamify-backend",
  "environment": "development"
}
```

---

# Core API Endpoints

## Authentication

### Spotify Login

```http
GET /api/auth/spotify/login
```

### Current User

```http
GET /api/auth/spotify/user/me
```

---

## Recommendation APIs

### Personalized Recommendations

```http
GET /api/track/made-for-you
```

### Radio Recommendations

```http
GET /api/track/radio
```

### Predict Next Track

```http
GET /api/track/nextTrack
```

---

## Track APIs

### Search Songs

```http
GET /api/track/search
```

### Trending Tracks

```http
GET /api/track/trending
```

### Resolve Playback

```http
POST /api/track/resolvePlayback
```

### Log Playback Activity

```http
POST /api/track/log-play
```

---

## Playlist APIs

### Create Playlist

```http
POST /api/playlists
```

### Add Song to Playlist

```http
POST /api/playlists/:playlistId/addSong
```

### Remove Song from Playlist

```http
DELETE /api/playlists/:playlistId/removeSong
```

---

# Proxy Streaming System

The backend includes a proxy-based HLS streaming system that:

- fetches remote playlists
- rewrites playlist segments
- proxies audio streams securely
- avoids frontend CORS issues
- supports segmented audio delivery

---

# Performance Optimization

## Redis Caching

Redis is used for:

- recommendation caching
- playback optimization
- reducing repeated computation
- temporary session storage
- reducing external API requests

---

## Compression

Compression middleware reduces API response payload sizes for faster delivery.

---

## Rate Limiting

API rate limiting protects the backend from abuse and excessive traffic.

---

# Security

- JWT authentication
- Protected route middleware
- Secure cookies
- Helmet security headers
- Request validation
- Proxy host validation
- Environment-based secrets

---

# Engineering Challenges

## Cold Start Problem
New users with limited listening history generate sparse recommendation signals.

## Recommendation Diversity
Balancing personalization with content discovery required ranking tuning.

## External API Dependency
Spotify API limitations required fallback handling and aggressive caching optimization.

## Streaming Proxy Complexity
HLS playlist rewriting and segment proxying required dynamic URL transformation.

---

# Future Improvements

- Collaborative filtering
- Machine learning ranking systems
- Audio embeddings
- Vector similarity search
- Real-time recommendation adaptation
- Distributed caching
- Multi-provider metadata support
- Recommendation explainability

---

# Logging & Monitoring

- Structured request logging
- Request tracing
- Health monitoring endpoint
- Graceful shutdown handling
- Error tracking middleware

---

# License

MIT License

---

# Author

## Himanshu

Backend developer focused on:
- recommendation systems
- scalable APIs
- caching infrastructure
- streaming systems
- personalization engines