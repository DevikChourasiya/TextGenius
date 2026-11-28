const express = require('express');
const {
  getHistory,
  getHistoryStats,
  getHistoryItemById,
  deleteHistoryItem,
  clearHistory,
} = require('../controllers/historyController');
const { validateObjectId, validateHistoryQuery } = require('../middleware/validateRequest');

const router = express.Router();

// GET /api/history/stats
router.get('/stats', getHistoryStats);

// GET /api/history
router.get('/', validateHistoryQuery, getHistory);

// DELETE /api/history (clear all)
router.delete('/', clearHistory);

// GET /api/history/:id
router.get('/:id', validateObjectId, getHistoryItemById);

// DELETE /api/history/:id
router.delete('/:id', validateObjectId, deleteHistoryItem);

module.exports = router;
