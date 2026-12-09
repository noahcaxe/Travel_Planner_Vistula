const BASE = '/api';

function getToken() {
  return localStorage.getItem('access_token');
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getToken()}`,
  };
}

async function handle(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  if (res.status === 204) return null;
  return res.json();
}


export async function register(username, email, password) {
  return handle(await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  }));
}

export async function login(email, password) {
  return handle(await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }));
}

export async function logout() {
  return authFetch(`/auth/logout`, {
    method: 'POST',
  });
}

// The backend rotates refresh tokens: each one works only once. Requests that
// fail with 401 at the same time share a single refresh call.
let refreshing = null;

async function refreshTokens() {
  const refresh_token = localStorage.getItem('refresh_token');
  if (!refresh_token) throw new Error('No refresh token');
  const data = await handle(await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token }),
  }));
  localStorage.setItem('access_token', data.access_token);
  localStorage.setItem('refresh_token', data.refresh_token);
  return data;
}

// fetch with the access token; on 401 refreshes the tokens once and retries.
// If the session can't be refreshed, the app signs the user out.
async function authFetch(path, options = {}) {
  const send = () => fetch(`${BASE}${path}`, { ...options, headers: authHeaders() });
  const res = await send();
  if (res.status !== 401) return handle(res);

  try {
    refreshing ??= refreshTokens().finally(() => { refreshing = null; });
    await refreshing;
  } catch {
    window.dispatchEvent(new Event('auth:expired'));
    throw new Error('Session expired, please sign in again');
  }
  return handle(await send());
}


export async function getProjects() {
  return authFetch('/projects');
}

export async function createProject(data) {
  return authFetch(`/projects`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProject(id, data) {
  return authFetch(`/projects/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteProject(id) {
  return authFetch(`/projects/${id}`, {
    method: 'DELETE',
  });
}


export async function getPlaces(projectId) {
  return authFetch(`/projects/${projectId}/places`);
}

export async function addPlace(projectId, data) {
  return authFetch(`/projects/${projectId}/places`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePlace(projectId, placeId, data) {
  return authFetch(`/projects/${projectId}/places/${placeId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deletePlace(projectId, placeId) {
  return authFetch(`/projects/${projectId}/places/${placeId}`, {
    method: 'DELETE',
  });
}


export async function searchPlaces(query) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=6&addressdetails=1`,
    { headers: { 'Accept-Language': 'en' } }
  );
  return res.json();
}
