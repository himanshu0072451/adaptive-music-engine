const redisClient = require("./redisClient");

exports.getCached = async (key) => {
  const cached = await redisClient.get(key);
  return cached ? JSON.parse(cached) : null;
};

exports.setCache = async (key, data, ttl = 3600) => {
  await redisClient.setEx(key, ttl, JSON.stringify(data));
};

exports.deleteCache = async (key) => {
  await redisClient.del(key);
};

const deleteCache = async (key) => {
  try {
    await redisClient.del(key);
    console.log(`🧹 Deleted Redis key: ${key}`);
  } catch (err) {
    console.warn(`⚠️ Failed to delete Redis key: ${key}`, err.message);
  }
};
