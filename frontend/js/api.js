/**
 * TextGenius Backend API Client
 * Communicates strictly with the Express.js REST API (no API keys in frontend).
 */

const TextGeniusAPI = (() => {
  const BASE_URL = '/api';

  async function request(endpoint, options = {}) {
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    };

    let response;
    try {
      response = await fetch(`${BASE_URL}${endpoint}`, config);
    } catch (_networkError) {
      const error = new Error(
        'Cannot reach the TextGenius backend server. Make sure the Node.js Express server is running.'
      );
      error.code = 'NETWORK_ERROR';
      error.status = 0;
      throw error;
    }

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMessage =
        payload?.error?.message ||
        payload?.message ||
        `Request failed with status ${response.status}.`;
      const error = new Error(errorMessage);
      error.status = response.status;
      error.code = payload?.error?.code || 'HTTP_ERROR';
      error.details = payload?.error?.details || null;
      throw error;
    }

    return payload;
  }

  function getHealth() {
    return request('/health', { method: 'GET' });
  }

  function generateText(body) {
    return request('/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  function getHistory({ page = 1, limit = 12, contentType = 'all', tone = 'all', search = '' } = {}) {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (contentType && contentType !== 'all') params.set('contentType', contentType);
    if (tone && tone !== 'all') params.set('tone', tone);
    if (search && search.trim()) params.set('search', search.trim());

    return request(`/history?${params.toString()}`, { method: 'GET' });
  }

  function getHistoryStats() {
    return request('/history/stats', { method: 'GET' });
  }

  function getHistoryItem(id) {
    return request(`/history/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  function deleteHistoryItem(id) {
    return request(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  function clearAllHistory() {
    return request('/history', { method: 'DELETE' });
  }

  return {
    getHealth,
    generateText,
    getHistory,
    getHistoryStats,
    getHistoryItem,
    deleteHistoryItem,
    clearAllHistory,
  };
})();
