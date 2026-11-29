const adminMessage = document.getElementById('adminMessage');
const usersBody = document.getElementById('usersBody');
const noUsers = document.getElementById('noUsers');
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageInfo = document.getElementById('pageInfo');

const USERS_PER_PAGE = 10;

let currentPage = 1;
let totalPages = 1;
let currentSearch = '';
let myId = '';

startAdminPage();

async function startAdminPage() {
  setupLogout();

  if (!(await requireLogin())) return;

  try {
    const data = await apiJson('/auth/me');

    // Only admins may stay on this page
    if (data.user.role !== 'admin') {
      window.location.href = 'dashboard.html';
      return;
    }

    myId = data.user._id;
    await Promise.all([loadSystemStats(), loadUsers()]);
  } catch (error) {
    showMessage(adminMessage, error.message, 'error');
  }
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return days + ' d ' + hours + ' h';
  if (hours > 0) return hours + ' h ' + minutes + ' min';
  return minutes + ' min ' + (seconds % 60) + ' s';
}

async function loadSystemStats() {
  const data = await apiJson('/admin/stats');
  const stats = data.stats;

  document.getElementById('statUsers').textContent = stats.users.total;
  document.getElementById('statAdmins').textContent = stats.users.admins;
  document.getElementById('statFiles').textContent = stats.files.total;
  document.getElementById('statStorage').textContent = formatBytes(stats.files.storageBytes);
  document.getElementById('statShares').textContent = stats.shares.total;
  document.getElementById('statActiveShares').textContent = stats.shares.active;

  document.getElementById('srvNode').textContent = stats.server.nodeVersion;
  document.getElementById('srvEnv').textContent = stats.server.environment;
  document.getElementById('srvUptime').textContent = formatUptime(stats.server.uptimeSeconds);
  document.getElementById('srvDb').textContent = stats.server.database;
}

async function loadUsers() {
  let query = '?page=' + currentPage + '&limit=' + USERS_PER_PAGE;

  if (currentSearch) {
    query += '&search=' + encodeURIComponent(currentSearch);
  }

  const data = await apiJson('/admin/users' + query);

  // If the last user of a page was deleted, go back one page
  if (data.users.length === 0 && currentPage > 1) {
    currentPage = currentPage - 1;
    return loadUsers();
  }

  totalPages = data.totalPages || 1;
  renderUsers(data.users);

  pageInfo.textContent = 'Page ' + currentPage + ' of ' + totalPages;
  prevBtn.disabled = currentPage <= 1;
  nextBtn.disabled = currentPage >= totalPages;
}

function renderUsers(users) {
  const template = document.getElementById('userRowTemplate');

  usersBody.innerHTML = '';
  noUsers.hidden = users.length > 0;

  users.forEach((user) => {
    const row = template.content.cloneNode(true);
    const deleteBtn = row.querySelector('.delete-user-btn');

    row.querySelector('.u-name').textContent = user.username;
    row.querySelector('.u-email').textContent = user.email;
    row.querySelector('.u-role').textContent = user.role;
    row.querySelector('.u-files').textContent = user.fileCount;
    row.querySelector('.u-storage').textContent = formatBytes(user.storageBytes);
    row.querySelector('.u-joined').textContent = new Date(user.createdAt).toLocaleDateString();

    // Admins (including you) cannot be deleted from here
    if (user.role === 'admin' || user._id === myId) {
      deleteBtn.hidden = true;
    }

    deleteBtn.addEventListener('click', () => deleteUserAccount(user));

    usersBody.appendChild(row);
  });
}

async function deleteUserAccount(user) {
  const question = 'Delete "' + user.username + '" and all of their files? This cannot be undone.';

  if (!confirm(question)) return;

  clearMessage(adminMessage);

  try {
    await apiJson('/admin/users/' + user._id, { method: 'DELETE' });
    showMessage(adminMessage, 'The user and their data have been deleted.', 'success');
    await Promise.all([loadSystemStats(), loadUsers()]);
  } catch (error) {
    showMessage(adminMessage, error.message, 'error');
  }
}

searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  currentSearch = searchInput.value.trim();
  currentPage = 1;

  try {
    await loadUsers();
  } catch (error) {
    showMessage(adminMessage, error.message, 'error');
  }
});

prevBtn.addEventListener('click', async () => {
  currentPage = currentPage - 1;
  await loadUsers();
});

nextBtn.addEventListener('click', async () => {
  currentPage = currentPage + 1;
  await loadUsers();
});