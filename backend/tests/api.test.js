const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const createApp = require('../app');
const { connectDB, disconnectDB, isDatabaseConnected } = require('../config/db');
const Generation = require('../models/Generation');
const { resetRateLimiter } = require('../middleware/rateLimiter');

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/textgenius_test';

let server;
let baseUrl;
let app;
let dbAvailable = false;

async function apiRequest(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

describe('TextGenius Backend REST API & Integration Tests', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    process.env.RATE_LIMIT_MAX_REQUESTS = '50';

    try {
      await connectDB(TEST_MONGODB_URI);
      dbAvailable = isDatabaseConnected();
    } catch {
      dbAvailable = false;
    }

    app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    resetRateLimiter();
    app.locals.aiFetch = null;
    if (dbAvailable) {
      await Generation.deleteMany({});
    }
  });

  after(async () => {
    if (dbAvailable) {
      await Generation.deleteMany({});
      await disconnectDB();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET / serves the Bootstrap 5 frontend index.html without exposing any API keys', async () => {
    const res = await apiRequest('/');
    assert.equal(res.status, 200);
    assert.match(res.text, /<title>TextGenius/i);
    assert.match(res.text, /bootstrap@5\.3/i);
    assert.doesNotMatch(res.text, /GEMINI_API_KEY|OPENAI_API_KEY|GROQ_API_KEY/);
  });

  it('GET /api/health returns service diagnostics safely', async () => {
    process.env.GEMINI_API_KEY = '';
    const res = await apiRequest('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.services.ai.provider, 'gemini');
    assert.equal(res.json.services.ai.configured, false);
    assert.equal('apiKey' in res.json.services.ai, false);
  });

  it('POST /api/generate returns 400 on invalid inputs', async () => {
    const res = await apiRequest('/api/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Hi',
        contentType: 'invalid_type',
        tone: 'sarcastic',
        length: 'huge',
        creativity: 'wild',
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
    assert.equal(res.json.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(res.json.error.details));
    assert.ok(res.json.error.details.length >= 4);
  });

  it('POST /api/generate returns 503 when AI API key is missing or placeholder', async () => {
    process.env.GEMINI_API_KEY = 'your_gemini_api_key_here';

    const res = await apiRequest('/api/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Write a short welcome message for new students.',
        contentType: 'general',
        tone: 'friendly',
        length: 'short',
        creativity: 'balanced',
      }),
    });

    assert.equal(res.status, 503);
    assert.equal(res.json.error.code, 'AI_API_NOT_CONFIGURED');
  });

  it('POST /api/generate calls Gemini REST endpoint with proper headers, computes counts, and saves to MongoDB', async () => {
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'test-valid-api-key-123456';

    let capturedUrl = '';
    let capturedHeaders = {};
    let capturedPayload = null;

    // Intercept outgoing HTTP fetch to verify exact upstream contract
    app.locals.aiFetch = async (url, init) => {
      capturedUrl = url;
      capturedHeaders = init.headers;
      capturedPayload = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '# Welcome to Cloud Engineering\n\nCloud platforms let teams scale reliably and ship faster.',
                  },
                ],
              },
            },
          ],
        }),
      };
    };

    const res = await apiRequest('/api/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Write an intro blog post about cloud engineering.',
        contentType: 'blog_post',
        tone: 'informative',
        length: 'short',
        creativity: 'creative',
        additionalInstructions: 'Keep it concise.',
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    assert.match(capturedUrl, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-2\.5-flash:generateContent/);
    assert.equal(capturedHeaders['x-goog-api-key'], 'test-valid-api-key-123456');
    assert.equal(capturedPayload.generationConfig.temperature, 0.9);
    assert.match(capturedPayload.contents[0].parts[0].text, /Keep it concise/);
    assert.equal(res.json.data.wordCount, 14);
    assert.ok(res.json.data.charCount > 50);

    if (dbAvailable) {
      assert.equal(res.json.savedToHistory, true);
      assert.ok(res.json.data._id);

      // Verify persisted record via GET /api/history and GET /api/history/:id
      const listRes = await apiRequest('/api/history?contentType=blog_post&tone=informative&search=cloud');
      assert.equal(listRes.status, 200);
      assert.equal(listRes.json.data.length, 1);
      assert.equal(listRes.json.data[0]._id, res.json.data._id);

      const singleRes = await apiRequest(`/api/history/${res.json.data._id}`);
      assert.equal(singleRes.status, 200);
      assert.equal(singleRes.json.data.contentType, 'blog_post');

      // Verify stats endpoint
      const statsRes = await apiRequest('/api/history/stats');
      assert.equal(statsRes.status, 200);
      assert.equal(statsRes.json.data.totalGenerations, 1);
      assert.equal(statsRes.json.data.totalWords, 14);
      assert.equal(statsRes.json.data.topContentType, 'blog_post');

      // Delete record and confirm 404 on subsequent lookup
      const delRes = await apiRequest(`/api/history/${res.json.data._id}`, { method: 'DELETE' });
      assert.equal(delRes.status, 200);

      const afterDelRes = await apiRequest(`/api/history/${res.json.data._id}`);
      assert.equal(afterDelRes.status, 404);
    }
  });

  it('POST /api/generate handles upstream 429 rate limits and empty AI responses cleanly', async () => {
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'test-valid-api-key-123456';

    // Simulate upstream 429
    app.locals.aiFetch = async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Resource exhausted' } }),
    });

    const rateRes = await apiRequest('/api/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Write a short poem about coding.',
        contentType: 'general',
        tone: 'creative',
      }),
    });
    assert.equal(rateRes.status, 429);
    assert.equal(rateRes.json.error.code, 'AI_RATE_LIMIT');

    // Simulate empty candidates
    app.locals.aiFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [] }),
    });

    const emptyRes = await apiRequest('/api/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Write a short poem about coding.',
        contentType: 'general',
        tone: 'creative',
      }),
    });
    assert.equal(emptyRes.status, 502);
    assert.equal(emptyRes.json.error.code, 'AI_EMPTY_RESPONSE');
  });

  it('POST /api/generate enforces local Express rate limiting with HTTP 429', async () => {
    process.env.RATE_LIMIT_MAX_REQUESTS = '2';
    process.env.GEMINI_API_KEY = 'your_gemini_api_key_here';

    const payload = JSON.stringify({
      prompt: 'Test rate limiter behavior.',
      contentType: 'general',
      tone: 'professional',
    });

    await apiRequest('/api/generate', { method: 'POST', body: payload });
    await apiRequest('/api/generate', { method: 'POST', body: payload });
    const thirdRes = await apiRequest('/api/generate', { method: 'POST', body: payload });

    assert.equal(thirdRes.status, 429);
    assert.equal(thirdRes.json.error.code, 'RATE_LIMIT_EXCEEDED');
    assert.ok(thirdRes.headers.get('retry-after'));

    process.env.RATE_LIMIT_MAX_REQUESTS = '50';
  });

  it('GET /api/history/:id validates MongoDB ObjectId and returns 400 on invalid ID', async () => {
    const res = await apiRequest('/api/history/not-a-valid-id');
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'INVALID_ID');
  });

  it('Unknown /api/* route returns structured 404 JSON', async () => {
    const res = await apiRequest('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.json.error.code, 'NOT_FOUND');
  });
});
