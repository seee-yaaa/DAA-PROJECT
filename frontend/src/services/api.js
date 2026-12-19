const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'
).replace(/\/$/, '');

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorCode = data?.error?.code || `HTTP_${response.status}`;
    const errorMessage =
      data?.error?.message || `Request failed with status ${response.status}.`;
    const err = new Error(errorMessage);
    err.code = errorCode;
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  baseUrl: API_BASE_URL,
  getHealth: () => requestJson('/api/health'),
  createGame: (mapId = 'city-01', difficulty = 'normal') =>
    requestJson('/api/game/new', {
      method: 'POST',
      body: JSON.stringify({ mapId, difficulty }),
    }),
  getGame: (gameId) => requestJson(`/api/game/${encodeURIComponent(gameId)}`),
  analyzeGame: (gameId) =>
    requestJson(`/api/game/${encodeURIComponent(gameId)}/analyze`, {
      method: 'POST',
    }),
  acceptDelivery: (gameId, requestId) =>
    requestJson(`/api/game/${encodeURIComponent(gameId)}/deliveries/accept`, {
      method: 'POST',
      body: JSON.stringify({ requestId }),
    }),
  advanceGame: (gameId, action = 'complete_current_delivery') =>
    requestJson(`/api/game/${encodeURIComponent(gameId)}/advance`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  applyRoadEvent: (gameId, { from, to, open, travelTime }) =>
    requestJson(`/api/game/${encodeURIComponent(gameId)}/road-event`, {
      method: 'POST',
      body: JSON.stringify({ from, to, open, travelTime }),
    }),
  getResults: (gameId) =>
    requestJson(`/api/game/${encodeURIComponent(gameId)}/results`),
};
