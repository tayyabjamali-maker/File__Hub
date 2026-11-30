const API_BASE =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://' + window.location.hostname + ':5000/api'
    : 'https://file-hub-6e6e4.containers.snapdeploy.app/api';

// The access token is kept only in memory. After a page reload we get a new one
// by using the refresh cookie.
let accessToken = null;
let refreshPromise = null;


// ---------- Small helpers ----------

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = 'message ' + type;
}

function clearMessage(element) {
  element.textContent = '';
  element.className = 'message';
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return {};
  }
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';

  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value = value / 1024;
    unit++;
  }

  return value.toFixed(1) + ' ' + units[unit];
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Tokens ----------

async function requestNewToken() {
  try {
    const response = await fetch(API_BASE + '/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    });

    if (!response.ok) return false;

    const data = await response.json();
    accessToken = data.accessToken;
    return true;
  } catch (error) {
    return false;
  }
}

// If several parts of the page ask at the same time, they share one request.
// (Two refresh calls at once would look like a stolen token to the server.)
function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = requestNewToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function requireLogin() {
  const loggedIn = await refreshAccessToken();

  if (!loggedIn) {
    window.location.href = 'login.html';
  }

  return loggedIn;
}

// ---------- Requests ----------

async function apiFetch(path, options = {}) {
  const { auth = true, ...fetchOptions } = options;

  async function send() {
    const headers = { ...fetchOptions.headers };

    if (auth && accessToken) {
      headers.Authorization = 'Bearer ' + accessToken;
    }

    try {
      return await fetch(API_BASE + path, { ...fetchOptions, headers, credentials: 'include' });
    } catch (error) {
      throw new Error('Could not reach the server. Please make sure the backend is running.');
    }
  }

  let response = await send();

  // The access token may have expired: get a new one and try once more
  if (auth && response.status === 401 && (await refreshAccessToken())) {
    response = await send();
  }

  return response;
}

async function apiJson(path, options = {}) {
  const response = await apiFetch(path, options);
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong. Please try again.');
  }

  return data;
}

// ---------- Logout ----------

async function logout() {
  try {
    await apiFetch('/auth/logout', { method: 'POST', auth: false });
  } catch (error) {
    // Even if the server cannot be reached, we still leave this page
  }

  accessToken = null;
  window.location.href = 'login.html';
}

function setupLogout() {
  const button = document.getElementById('logoutBtn');

  if (button) {
    button.addEventListener('click', logout);
  }
}


// Wake up backend automatically when website opens (bypasses CORS during cold start)
fetch(`${API_BASE}/health`, { mode: 'no-cors' }).catch(() => {});

// =========================================================
// AUTO WAKE-UP & RETRY ENGINE FOR SLEEPING SERVER
// =========================================================
(function initAutoWakeUp() {
  // Only run on live website (not localhost)
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') return;

  // 1. Create a small floating status banner
  const banner = document.createElement('div');
  banner.id = 'server-wake-banner';
  banner.style.cssText = `
    position: fixed; bottom: 16px; right: 16px; z-index: 9999;
    background: #1e293b; color: #f8fafc; padding: 10px 16px;
    border-radius: 8px; font-family: sans-serif; font-size: 13px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.25); display: none;
    border-left: 4px solid #f59e0b;
  `;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(banner));

  let isServerAwake = false;

  // 2. Ping /api/health every 4 seconds until server wakes up
  async function wakeUpServer() {
    let attempts = 0;
    while (!isServerAwake && attempts < 20) {
      attempts++;
      try {
        const res = await fetch(`${API_BASE}/health`, { method: 'GET' });
        if (res.ok) {
          isServerAwake = true;
          banner.style.borderLeftColor = '#10b981';
          banner.textContent = 'Server is ready! ✅';
          setTimeout(() => { banner.style.display = 'none'; }, 2500);
          return;
        }
      } catch (e) {
        // Trigger SnapDeploy container wake-up
        fetch(`${API_BASE}/health`, { mode: 'no-cors' }).catch(() => {});
      }

      if (!isServerAwake) {
        banner.style.display = 'block';
        banner.textContent = `Waking up server... please wait (${attempts * 4}s) ⏳`;
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }

  wakeUpServer();

  // 3. Auto-retry any failed API request (Login/Register/Upload) while server is waking up
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
    if (!url.startsWith(API_BASE) || url.endsWith('/health')) {
      return originalFetch.apply(this, args);
    }

    for (let retry = 0; retry < 12; retry++) {
      try {
        const response = await originalFetch.apply(this, args);
        isServerAwake = true;
        return response;
      } catch (err) {
        banner.style.display = 'block';
        banner.textContent = 'Server is starting up, retrying automatically... ⏳';
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
    return originalFetch.apply(this, args);
  };
})();

