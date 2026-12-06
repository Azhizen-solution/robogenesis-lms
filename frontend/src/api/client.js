const TOKEN_KEY = 'rg_lms_token';
export const API_BASE = (
  import.meta.env.VITE_API_BASE || 'https://robogenesis-lms-api.onrender.com'
).replace(/\/$/, '');

export function resolveApiUrl(path) {
  if (!path || /^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/api') || path.startsWith('/uploads')) {
    return `${API_BASE}${path}`;
  }
  return path;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  const res = await fetch(resolveApiUrl(path), { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
