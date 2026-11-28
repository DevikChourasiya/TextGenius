const Generation = require('../models/Generation');
const { generateTextWithAI } = require('../config/ai');
const { isDatabaseConnected } = require('../config/db');

/**
 * Counts words and characters cleanly for any text string.
 */
function computeTextStats(text) {
  const trimmed = (text || '').trim();
  const charCount = trimmed.length;
  const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  return { wordCount, charCount };
}

/**
 * POST /api/generate
 * Sends prompt & options to configured AI API, saves generation to MongoDB, and returns result.
 */
async function generateText(req, res, next) {
  try {
    const {
      prompt,
      contentType,
      tone,
      length,
      creativity,
      additionalInstructions,
    } = req.validatedBody;

    // Allow injecting custom fetch in tests via app.locals.aiFetch
    const aiFetch = req.app?.locals?.aiFetch || global.fetch;

    const { generatedContent, provider, model } = await generateTextWithAI(
      {
        prompt,
        contentType,
        tone,
        length,
        creativity,
        additionalInstructions,
      },
      aiFetch
    );

    const { wordCount, charCount } = computeTextStats(generatedContent);

    let savedRecord = null;
    let savedToHistory = false;

    if (isDatabaseConnected()) {
      savedRecord = await Generation.create({
        prompt,
        generatedContent,
        contentType,
        tone,
        length,
        creativity,
        additionalInstructions,
        wordCount,
        charCount,
        provider,
        model,
      });
      savedToHistory = true;
    }

    return res.status(201).json({
      success: true,
      savedToHistory,
      data: savedRecord || {
        _id: null,
        prompt,
        generatedContent,
        contentType,
        tone,
        length,
        creativity,
        additionalInstructions,
        wordCount,
        charCount,
        provider,
        model,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  generateText,
  computeTextStats,
};
