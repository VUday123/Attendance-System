// Small fetch wrapper that attaches the JWT and handles errors consistently.

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function logout() {
  clearSession();
  window.location.href = '/index.html';
}

// Redirects to login if not authenticated, or to the correct dashboard
// if logged in but on the wrong role's page. Call at the top of each dashboard.
function requireRole(expectedRole) {
  const token = getToken();
  const user = getUser();
  if (!token || !user) {
    window.location.href = '/index.html';
    return null;
  }
  if (user.role !== expectedRole) {
    window.location.href = `/${user.role}/dashboard.html`;
    return null;
  }
  return user;
}

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    // no JSON body
  }

  if (!res.ok) {
    if (res.status === 403 && data && data.error === 'Invalid or expired token') {
      logout();
    }
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }

  return data;
}
