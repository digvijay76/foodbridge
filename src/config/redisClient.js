// src/config/redisClient.js
const { createClient } = require('redis');

// Connects to your local Redis instance (default port 6379)
const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://127.0.0.1:6379'
});

redisClient.on('error', (err) => console.log('❌ Redis Client Error:', err));

// Connect immediately
redisClient.connect().then(() => {
  console.log('🟢 [Redis] Connected for Live Fleet Tracking');
});

module.exports = redisClient;