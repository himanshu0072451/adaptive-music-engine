const axios = require("axios");

let rapidApiKeys = process.env.RAPIDAPI_KEYS.split(",").map((key) =>
  key.trim()
);
let currentKeyIndex = 0;
let usedKeys = new Set();

async function checkRapidKey(apiKey) {
  try {
    // Ping a lightweight endpoint to check key validity
    const response = await axios.get(
      "https://spotify23.p.rapidapi.com/search/",
      {
        params: {
          q: "India",
          type: "playlists",
          limit: 1,
        },
        headers: {
          "x-rapidapi-host": "spotify23.p.rapidapi.com",
          "x-rapidapi-key": apiKey,
        },
      }
    );
    return response.status === 200;
  } catch (error) {
    const status = error.response?.status;
    if ([401, 403, 429].includes(status)) {
      console.log(`❌ RapidAPI Key Failed (status ${status}): ${apiKey}`);
      usedKeys.add(apiKey);
      return false;
    }
    return true;
  }
}

async function getRapidApiKey() {
  if (usedKeys.size >= rapidApiKeys.length) {
    throw new Error("❌ All RapidAPI keys are exhausted or invalid!");
  }

  let apiKey = rapidApiKeys[currentKeyIndex];

  while (usedKeys.has(apiKey)) {
    currentKeyIndex = (currentKeyIndex + 1) % rapidApiKeys.length;
    apiKey = rapidApiKeys[currentKeyIndex];
  }

  const isValid = await checkRapidKey(apiKey);
  if (!isValid) {
    return getRapidApiKey(); // Recursive try
  }

  return apiKey;
}

module.exports = getRapidApiKey;
