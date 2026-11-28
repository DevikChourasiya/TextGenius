const {
  CONTENT_TYPES,
  TONES,
  OUTPUT_LENGTHS,
  CREATIVITY_LEVELS,
} = require('./constants');
const { AppError } = require('../middleware/errorHandler');

const PROVIDER_DEFAULTS = {
  gemini: {
    envKey: 'GEMINI_API_KEY',
    modelEnv: 'GEMINI_MODEL',
    defaultModel: 'gemini-2.5-flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  },
  openai: {
    envKey: 'OPENAI_API_KEY',
    modelEnv: 'OPENAI_MODEL',
    defaultModel: 'gpt-4o-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions',
  },
  groq: {
    envKey: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'llama-3.3-70b-versatile',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
};

function isValidApiKey(key) {
  if (!key || typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (trimmed.length < 10) return false;
  if (/^your_.*_here$/i.test(trimmed)) return false;
  return true;
}

/**
 * Resolves active AI provider settings from environment variables.
 * Never returns the API key outside internal server calls.
 */
function resolveProviderConfig() {
  const provider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
  const meta = PROVIDER_DEFAULTS[provider];

  if (!meta) {
    throw new AppError(
      `Unsupported AI_PROVIDER "${provider}". Supported providers: gemini, openai, groq.`,
      500,
      'AI_PROVIDER_INVALID'
    );
  }

  const apiKey = (process.env[meta.envKey] || '').trim();
  const model = (process.env[meta.modelEnv] || meta.defaultModel).trim();

  return {
    provider,
    model,
    apiKey,
    envKey: meta.envKey,
    endpoint: meta.endpoint || null,
    baseUrl: meta.baseUrl || null,
  };
}

/**
 * Safe public status summary for /api/health (never exposes API key).
 */
function getAIConfigStatus() {
  try {
    const config = resolveProviderConfig();
    return {
      provider: config.provider,
      model: config.model,
      configured: isValidApiKey(config.apiKey),
      requiredEnvVar: config.envKey,
    };
  } catch (err) {
    return {
      provider: process.env.AI_PROVIDER || 'unknown',
      model: null,
      configured: false,
      error: err.message,
    };
  }
}

/**
 * Builds structured system and user prompts from user workspace options.
 */
function buildPrompts({ prompt, contentType, tone, length, additionalInstructions }) {
  const contentMeta = CONTENT_TYPES[contentType] || CONTENT_TYPES.general;
  const toneMeta = TONES[tone] || TONES.professional;
  const lengthMeta = OUTPUT_LENGTHS[length] || OUTPUT_LENGTHS.medium;

  const systemPrompt = [
    'You are TextGenius, an expert AI writing assistant that produces clean, original, high-quality written content.',
    `Content Type: ${contentMeta.label}. ${contentMeta.instruction}`,
    `Tone: ${toneMeta.label}. ${toneMeta.instruction}`,
    `Target Length: Approximately ${lengthMeta.wordRange}.`,
    'Output ONLY the requested content directly without meta-commentary like "Sure, here is your text:".',
  ].join('\n');

  let userPrompt = prompt;
  if (additionalInstructions && additionalInstructions.trim().length > 0) {
    userPrompt += `\n\nAdditional Instructions:\n${additionalInstructions.trim()}`;
  }

  return { systemPrompt, userPrompt, maxTokens: lengthMeta.maxTokens };
}

/**
 * Maps upstream HTTP error responses to clear operational AppErrors.
 */
function mapUpstreamError(provider, status, errorBody) {
  const rawMessage =
    errorBody?.error?.message ||
    errorBody?.message ||
    (typeof errorBody === 'string' ? errorBody : '');

  if (status === 401 || status === 403) {
    return new AppError(
      `Authentication failed with ${provider.toUpperCase()} API. Please verify your API key in the backend .env file.`,
      502,
      'AI_AUTH_ERROR'
    );
  }

  if (status === 429) {
    return new AppError(
      `The ${provider.toUpperCase()} API rate limit or quota was exceeded. Please wait a moment and try again.`,
      429,
      'AI_RATE_LIMIT'
    );
  }

  if (status === 400) {
    return new AppError(
      `The ${provider.toUpperCase()} API rejected the request${rawMessage ? `: ${rawMessage}` : '.'}`,
      400,
      'AI_BAD_REQUEST'
    );
  }

  if (status === 404) {
    return new AppError(
      `Configured AI model was not found on ${provider.toUpperCase()}. Please check your model setting in .env.`,
      502,
      'AI_MODEL_NOT_FOUND'
    );
  }

  return new AppError(
    `The ${provider.toUpperCase()} AI service returned an error (HTTP ${status}). Please try again shortly.`,
    502,
    'AI_UPSTREAM_ERROR'
  );
}

/**
 * Calls Google Gemini generateContent REST API.
 */
async function callGeminiAPI({ config, systemPrompt, userPrompt, temperature, maxTokens, fetchImpl }) {
  const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`;

  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw mapUpstreamError('gemini', response.status, data);
  }

  const candidate = data?.candidates?.[0];
  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new AppError(
        `The prompt could not be processed due to AI safety filters (${blockReason}). Please revise your prompt.`,
        422,
        'AI_CONTENT_BLOCKED'
      );
    }
    throw new AppError(
      'The AI service returned an empty response. Please try again with a more detailed prompt.',
      502,
      'AI_EMPTY_RESPONSE'
    );
  }

  const text = (candidate.content?.parts || [])
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('')
    .trim();

  if (!text) {
    throw new AppError(
      'The AI service returned an empty response. Please try again.',
      502,
      'AI_EMPTY_RESPONSE'
    );
  }

  return text;
}

/**
 * Calls OpenAI or Groq Chat Completions REST API.
 */
async function callOpenAICompatibleAPI({ config, systemPrompt, userPrompt, temperature, maxTokens, fetchImpl }) {
  const response = await fetchImpl(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw mapUpstreamError(config.provider, response.status, data);
  }

  const text = data?.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new AppError(
      'The AI service returned an empty response. Please try again.',
      502,
      'AI_EMPTY_RESPONSE'
    );
  }

  return text;
}

/**
 * Generates text using the configured real AI provider.
 * @param {Object} options - Validated user prompt and generation settings.
 * @param {Function} [fetchImpl=global.fetch] - Optional fetch implementation for testing.
 */
async function generateTextWithAI(options, fetchImpl = global.fetch) {
  const config = resolveProviderConfig();

  if (!isValidApiKey(config.apiKey)) {
    throw new AppError(
      `AI API key is not configured. Please set ${config.envKey} in your backend .env file and restart the server.`,
      503,
      'AI_API_NOT_CONFIGURED'
    );
  }

  const creativityMeta = CREATIVITY_LEVELS[options.creativity] || CREATIVITY_LEVELS.balanced;
  const { systemPrompt, userPrompt, maxTokens } = buildPrompts(options);

  try {
    let generatedContent;

    if (config.provider === 'gemini') {
      generatedContent = await callGeminiAPI({
        config,
        systemPrompt,
        userPrompt,
        temperature: creativityMeta.temperature,
        maxTokens,
        fetchImpl,
      });
    } else {
      generatedContent = await callOpenAICompatibleAPI({
        config,
        systemPrompt,
        userPrompt,
        temperature: creativityMeta.temperature,
        maxTokens,
        fetchImpl,
      });
    }

    return {
      generatedContent,
      provider: config.provider,
      model: config.model,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new AppError(
        'The AI generation request timed out. Please try again or choose a shorter output length.',
        504,
        'AI_TIMEOUT'
      );
    }

    throw new AppError(
      `Failed to connect to the ${config.provider.toUpperCase()} AI service. Check your internet connection and try again.`,
      502,
      'AI_NETWORK_ERROR'
    );
  }
}

module.exports = {
  generateTextWithAI,
  getAIConfigStatus,
  buildPrompts,
};
