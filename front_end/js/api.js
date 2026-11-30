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

