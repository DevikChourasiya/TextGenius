const mongoose = require('mongoose');
const {
  VALID_CONTENT_TYPES,
  VALID_TONES,
  VALID_LENGTHS,
  VALID_CREATIVITY_LEVELS,
} = require('../config/constants');
const { AppError } = require('./errorHandler');

/**
 * Validates POST /api/generate request payloads.
 */
function validateGenerateInput(req, res, next) {
  const {
    prompt,
    contentType = 'general',
    tone = 'professional',
    length = 'medium',
    creativity = 'balanced',
    additionalInstructions = '',
  } = req.body || {};

  const errors = [];

  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    errors.push('Prompt is required and must be a non-empty string.');
  } else {
    const trimmedPrompt = prompt.trim();
    if (trimmedPrompt.length < 3) {
      errors.push('Prompt must be at least 3 characters long.');
    }
    if (trimmedPrompt.length > 5000) {
      errors.push('Prompt cannot exceed 5,000 characters.');
    }
  }

  if (!VALID_CONTENT_TYPES.includes(contentType)) {
    errors.push(`Invalid contentType. Allowed values: ${VALID_CONTENT_TYPES.join(', ')}.`);
  }

  if (!VALID_TONES.includes(tone)) {
    errors.push(`Invalid tone. Allowed values: ${VALID_TONES.join(', ')}.`);
  }

  if (!VALID_LENGTHS.includes(length)) {
    errors.push(`Invalid length. Allowed values: ${VALID_LENGTHS.join(', ')}.`);
  }

  if (!VALID_CREATIVITY_LEVELS.includes(creativity)) {
    errors.push(`Invalid creativity level. Allowed values: ${VALID_CREATIVITY_LEVELS.join(', ')}.`);
  }

  if (additionalInstructions !== undefined && additionalInstructions !== null) {
    if (typeof additionalInstructions !== 'string') {
      errors.push('additionalInstructions must be a string.');
    } else if (additionalInstructions.trim().length > 1000) {
      errors.push('Additional instructions cannot exceed 1,000 characters.');
    }
  }

  if (errors.length > 0) {
    return next(new AppError('Please fix the highlighted input errors.', 400, 'VALIDATION_ERROR', errors));
  }

  // Attach sanitized values for downstream controller
  req.validatedBody = {
    prompt: prompt.trim(),
    contentType,
    tone,
    length,
    creativity,
    additionalInstructions: typeof additionalInstructions === 'string' ? additionalInstructions.trim() : '',
  };

  return next();
}

/**
 * Validates MongoDB ObjectId path parameter (:id).
 */
function validateObjectId(req, res, next) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Invalid history record ID format.', 400, 'INVALID_ID'));
  }
  return next();
}

/**
 * Validates query parameters for GET /api/history.
 */
function validateHistoryQuery(req, res, next) {
  const { contentType, tone, page, limit } = req.query;
  const errors = [];

  if (contentType && contentType !== 'all' && !VALID_CONTENT_TYPES.includes(contentType)) {
    errors.push(`Invalid contentType filter. Allowed values: all, ${VALID_CONTENT_TYPES.join(', ')}.`);
  }

  if (tone && tone !== 'all' && !VALID_TONES.includes(tone)) {
    errors.push(`Invalid tone filter. Allowed values: all, ${VALID_TONES.join(', ')}.`);
  }

  if (page !== undefined && (!/^\d+$/.test(String(page)) || Number(page) < 1)) {
    errors.push('Query parameter "page" must be a positive integer.');
  }

  if (limit !== undefined && (!/^\d+$/.test(String(limit)) || Number(limit) < 1 || Number(limit) > 100)) {
    errors.push('Query parameter "limit" must be an integer between 1 and 100.');
  }

  if (errors.length > 0) {
    return next(new AppError('Invalid query parameters.', 400, 'VALIDATION_ERROR', errors));
  }

  return next();
}

module.exports = {
  validateGenerateInput,
  validateObjectId,
  validateHistoryQuery,
};
