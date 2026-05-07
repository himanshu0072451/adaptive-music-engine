const axios = require("axios");

let apiKeys = process.env.YOUTUBE_API_KEY.split(",").map((key) => key.trim());
let currentKeyIndex = 0;
let usedKeys = new Set();

async function checkQuota(apiKey) {
  try {
    const response = await axios.get(
      "https://www.googleapis.com/youtube/v3/videos",
      {
        params: { part: "id", id: "Ks-_Mh1QhMc", key: apiKey },
      }
    );
    return response.status === 200; // ✅ Valid API Key
  } catch (error) {
    if (error.response?.status === 403) {
      if (process.env.NODE_ENV === "development") {
        console.log(`⚠️ YouTube API Key Exhausted: ${apiKey}`);
      }
      usedKeys.add(apiKey);
      return false;
    }
    if (error.response?.status === 400) {
      if (process.env.NODE_ENV === "development") {
        console.log(`❌ Invalid YouTube API Key: ${apiKey}`);
      }
      usedKeys.add(apiKey);
      return false;
    }
    return true; // Assume valid if no known errors
  }
}

async function getYouTubeApiKey() {
  let attempts = 0;

  while (attempts < apiKeys.length) {
    let apiKey = apiKeys[currentKeyIndex];

    if (!usedKeys.has(apiKey)) {
      const isValid = await checkQuota(apiKey);
      if (isValid) return apiKey;
    }

    // Move to next key
    currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
    attempts++;
  }

  // All keys are exhausted
  throw new Error("❌ All YouTube API keys are exhausted or invalid!");
}

module.exports = getYouTubeApiKey;
