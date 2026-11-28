const mongoose = require('mongoose');
const {
  VALID_CONTENT_TYPES,
  VALID_TONES,
  VALID_LENGTHS,
  VALID_CREATIVITY_LEVELS,
} = require('../config/constants');

const generationSchema = new mongoose.Schema(
  {
    prompt: {
      type: String,
      required: [true, 'Prompt is required'],
      trim: true,
      minlength: [3, 'Prompt must be at least 3 characters'],
      maxlength: [5000, 'Prompt cannot exceed 5000 characters'],
    },
    generatedContent: {
      type: String,
      required: [true, 'Generated content is required'],
      trim: true,
    },
    contentType: {
      type: String,
      required: true,
      enum: {
        values: VALID_CONTENT_TYPES,
        message: 'Invalid content type: {VALUE}',
      },
      default: 'general',
      index: true,
    },
    tone: {
      type: String,
      required: true,
      enum: {
        values: VALID_TONES,
        message: 'Invalid tone: {VALUE}',
      },
      default: 'professional',
      index: true,
    },
    length: {
      type: String,
      enum: {
        values: VALID_LENGTHS,
        message: 'Invalid output length: {VALUE}',
      },
      default: 'medium',
    },
    creativity: {
      type: String,
      enum: {
        values: VALID_CREATIVITY_LEVELS,
        message: 'Invalid creativity level: {VALUE}',
      },
      default: 'balanced',
    },
    additionalInstructions: {
      type: String,
      trim: true,
      maxlength: [1000, 'Additional instructions cannot exceed 1000 characters'],
      default: '',
    },
    wordCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    charCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    provider: {
      type: String,
      default: 'gemini',
      trim: true,
    },
    model: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Index for fast recent-first retrieval and filtering
generationSchema.index({ createdAt: -1 });
generationSchema.index({ contentType: 1, tone: 1, createdAt: -1 });

const Generation = mongoose.model('Generation', generationSchema);

module.exports = Generation;
