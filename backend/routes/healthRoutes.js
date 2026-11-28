const express = require('express');
const { isDatabaseConnected } = require('../config/db');
const { getAIConfigStatus } = require('../config/ai');

const router = express.Router();

// GET /api/health
router.get('/', (req, res) => {
  const dbConnected = isDatabaseConnected();
  const aiStatus = getAIConfigStatus();

  res.status(200).json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      database: {
        connected: dbConnected,
        status: dbConnected ? 'connected' : 'disconnected',
      },
      ai: aiStatus,
    },
  });
});

module.exports = router;
