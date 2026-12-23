// ─────────────────────────────────────────────────────────────────────────────
// CarePulse Unified HTTP Client (JWT Bearer + GET TTL Cache + Request Deduplication)
// Eliminates duplicate parallel calls & speeds up tab switches dramatically.
// ─────────────────────────────────────────────────────────────────────────────

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'
).replace(/\/+$/, '');

const CACHE_TTL_MS = 20_000; // 20s client cache for read-heavy GETs (invalidated on any write)
const getCache = new Map();
const inFlight = new Map();

export function getStoredToken() {
  try {
    return localStorage.getItem('token') || '';
  } catch {
    return '';
  }
}

export function clearHttpCache() {
  getCache.clear();
  inFlight.clear();
}

export async function apiRequest(path, { method = 'GET', body, auth = true, cache = true } = {}) {
  const token = auth ? getStoredToken() : '';
  const isGet = method === 'GET';
  const cacheKey = isGet ? `${token ? 'u:' : 'p:'}${path}` : '';

  if (isGet && cache) {
    const hit = getCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return hit.data;
    }
    if (inFlight.has(cacheKey)) {
      return inFlight.get(cacheKey);
    }
  }

  const doFetch = async () => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : await res.text().catch(() => '');

    if (!res.ok) {
      const message =
        (data && typeof data === 'object' && (data.message || data.error)) ||
        `Request failed (${res.status})`;
      const err = new Error(message);
      err.statusCode = res.status;
      throw err;
    }

    if (isGet && cache) {
      getCache.set(cacheKey, { data, at: Date.now() });
    } else if (!isGet) {
      // Any mutation clears cached GETs so views immediately reflect fresh data
      getCache.clear();
    }
    return data;
  };

  if (isGet && cache) {
    const promise = doFetch().finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, promise);
    return promise;
  }

  return doFetch();
}

export const http = {
  get: (path, opts) => apiRequest(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => apiRequest(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => apiRequest(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => apiRequest(path, { ...opts, method: 'DELETE' }),
};
