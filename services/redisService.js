const redisClient = require("../utils/redisClient");

async function getCachedSong(videoId) {
  const cachedSong = await redisClient.get(`song:${videoId}`);
  return cachedSong ? JSON.parse(cachedSong) : null;
}
async function cacheSong(videoId, songData, expiresIn = 21600) {
  await redisClient.set(
    `song:${videoId}`,
    JSON.stringify(songData),
    "EX",
    expiresIn
  );
}

async function cacheUpNext(videoId, nextSongData, expiresIn = 3600) {
  await redisClient.set(
    `upnext:${videoId}`,
    JSON.stringify(nextSongData),
    "EX",
    expiresIn
  );
}
async function getCacheUpNext(videoId) {
  const cachedUpNext = await redisClient.get(`upnext:${videoId}`);

  return cachedUpNext ? JSON.parse(cachedUpNext) : null;
}

async function getPlayedSongs(historyKey) {
  let history = await redisClient.lRange(historyKey, 0, -1);
  return history || []; // Ensure it's an array
}
async function setPlayedSongs(historyKey, title) {
  if (!redisClient || !redisClient.lPush) {
    console.log("❌ Redis client is not initialized properly.");
    return;
  }

  await redisClient.lPush(historyKey, title);
  await redisClient.lTrim(historyKey, 0, 4);
}

async function getCachedGenres(artistName) {
  const cached = await redisClient.get(`genres:${artistName.toLowerCase()}`);
  return cached ? JSON.parse(cached) : null;
}
async function cacheGenres(artistName, genres, expiresIn = 86400) {
  await redisClient.set(
    `genres:${artistName.toLowerCase()}`,
    JSON.stringify(genres),
    "EX",
    expiresIn
  );
}

// Fallback caching Tracks (Top -50 India)
const getCachedFallback = async (key) => {
  const data = await redisClient.get(key);
  return data ? JSON.parse(data) : null;
};
const cacheFallback = async (key, tracks) => {
  await redisClient.set(key, JSON.stringify(tracks), {
    EX: 60 * 60 * 6,
  }); // 6 hours
};

//Top -50 India
const cachePlaylistId = async (key, id) => {
  await redisClient.set(key, id, { EX: 604800 });
};
const getCachedPlaylistId = async (key) => {
  let res = redisClient.get(key);
  return res ? res : null;
};

// getPlayableTracks
const getPlayableTracks = async (query) => {
  const cachedSong = await redisClient.get(`search:${query}`);
  return cachedSong ? JSON.parse(cachedSong) : null;
};
const cachePlaybaleTracks = async (query, songData, expiresIn = 21600) => {
  await redisClient.set(
    `search:${query}`,
    JSON.stringify(songData),
    "EX",
    expiresIn
  );
};

//Trending Tracks
const getTrendingTracks = async (key) => {
  const cachedTracks = await redisClient.get(key);
  return cachedTracks ? JSON.parse(cachedTracks) : null;
};
const cacheTrendingTracks = async (query, songData, expiresIn = 21600) => {
  await redisClient.set(
    `search:${query}`,
    JSON.stringify(songData),
    "EX",
    expiresIn
  );
};

//fallback Backup:
const getBackupFallback = async (key) => {
  return await redisClient.get(key).then(JSON.parse);
};

const cacheBackupFallback = async (key, data, ttl = 2592000) => {
  return await redisClient.setEx(key, ttl, JSON.stringify(data));
};

module.exports = {
  getCachedSong,
  cacheSong,
  cacheUpNext,
  getCacheUpNext,
  getPlayedSongs,
  setPlayedSongs,
  getCachedGenres,
  cacheGenres,
  getCachedFallback,
  cacheFallback,
  cachePlaylistId,
  getCachedPlaylistId,
  getPlayableTracks,
  cachePlaybaleTracks,
  getTrendingTracks,
  cacheTrendingTracks,
  getBackupFallback,
  cacheBackupFallback,
};
