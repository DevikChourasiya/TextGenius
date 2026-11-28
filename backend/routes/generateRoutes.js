const express = require('express');
const { generateText } = require('../controllers/generateController');
const { validateGenerateInput } = require('../middleware/validateRequest');
const { createRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

const generateRateLimiter = createRateLimiter();

// POST /api/generate
router.post('/', generateRateLimiter, validateGenerateInput, generateText);

module.exports = router;
