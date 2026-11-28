/**
 * Shared application constants for TextGenius.
 * Keeps validation, Mongoose schema, and AI prompt engineering in sync.
 */

const CONTENT_TYPES = {
  blog_post: {
    label: 'Blog Post',
    instruction:
      'Write a well-structured, engaging blog post with a compelling title, clear subheadings, and a strong conclusion.',
  },
  email: {
    label: 'Email',
    instruction:
      'Write a polished, ready-to-send email including a clear Subject line, appropriate greeting, concise body, and professional sign-off.',
  },
  social_media: {
    label: 'Social Media Caption',
    instruction:
      'Write an engaging social media caption with a strong hook, clear value or call-to-action, and relevant hashtags at the end.',
  },
  product_description: {
    label: 'Product Description',
    instruction:
      'Write a persuasive product description highlighting key benefits, standout features, target audience appeal, and a compelling call-to-action.',
  },
  essay: {
    label: 'Essay Writing',
    instruction:
      'Write a coherent, well-argued essay with an engaging introduction and thesis statement, structured body paragraphs, and a thoughtful conclusion.',
  },
  short_story: {
    label: 'Short Story',
    instruction:
      'Write a vivid, imaginative short story with a captivating opening, developed characters or setting, narrative tension, and a satisfying ending.',
  },
  general: {
    label: 'General Text',
    instruction:
      'Write clear, accurate, well-organized text directly addressing the user prompt.',
  },
};

const TONES = {
  professional: {
    label: 'Professional',
    instruction: 'Use a polished, confident, business-appropriate tone.',
  },
  friendly: {
    label: 'Friendly',
    instruction: 'Use a warm, approachable, conversational, and welcoming tone.',
  },
  creative: {
    label: 'Creative',
    instruction: 'Use an expressive, imaginative, vivid, and original tone.',
  },
  informative: {
    label: 'Informative',
    instruction: 'Use an objective, educational, clear, and fact-oriented tone.',
  },
  formal: {
    label: 'Formal',
    instruction: 'Use an elevated, respectful, precise, and structured formal tone without slang or contractions.',
  },
};

const OUTPUT_LENGTHS = {
  short: {
    label: 'Short',
    wordRange: '100-180 words',
    maxTokens: 450,
  },
  medium: {
    label: 'Medium',
    wordRange: '250-420 words',
    maxTokens: 900,
  },
  long: {
    label: 'Long',
    wordRange: '500-800 words',
    maxTokens: 1600,
  },
  detailed: {
    label: 'Detailed',
    wordRange: '850-1200 words',
    maxTokens: 2400,
  },
};

const CREATIVITY_LEVELS = {
  precise: {
    label: 'Precise',
    temperature: 0.25,
  },
  balanced: {
    label: 'Balanced',
    temperature: 0.65,
  },
  creative: {
    label: 'Creative',
    temperature: 0.9,
  },
  imaginative: {
    label: 'Highly Creative',
    temperature: 1.0,
  },
};

module.exports = {
  CONTENT_TYPES,
  TONES,
  OUTPUT_LENGTHS,
  CREATIVITY_LEVELS,
  VALID_CONTENT_TYPES: Object.keys(CONTENT_TYPES),
  VALID_TONES: Object.keys(TONES),
  VALID_LENGTHS: Object.keys(OUTPUT_LENGTHS),
  VALID_CREATIVITY_LEVELS: Object.keys(CREATIVITY_LEVELS),
};
