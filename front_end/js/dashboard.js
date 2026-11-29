const usernameText = document.getElementById('username');
const adminLink = document.getElementById('adminLink');
const fileList = document.getElementById('fileList');
const emptyText = document.getElementById('emptyText');
const fileMessage = document.getElementById('fileMessage');
const uploadForm = document.getElementById('uploadForm');
const uploadMessage = document.getElementById('uploadMessage');
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const uploadProgress = document.getElementById('uploadProgress');
const filterButtons = document.querySelectorAll('.filter-btn');

let currentCategory = '';
let previewUrls = [];

startDashboard();

async function startDashboard() {
  setupLogout();

  if (!(await requireLogin())) return;

  try {
    const data = await apiJson('/auth/me');
    usernameText.textContent = data.user.username;

    if (data.user.role === 'admin') {
      adminLink.hidden = false;
    }
  } catch (error) {
    showMessage(fileMessage, error.message, 'error');
  }

  await refreshDashboard();
}

async function refreshDashboard() {
  await Promise.all([loadStatsCards(), loadFileCards()]);
}

async function loadStatsCards() {
  try {
    const stats = await getStats();

    document.getElementById('statTotal').textContent = stats.totalFiles;
    document.getElementById('statImages').textContent = stats.images;
    document.getElementById('statVideos').textContent = stats.videos;
    document.getElementById('statPdfs').textContent = stats.pdfs;
    document.getElementById('statStorage').textContent = formatBytes(stats.storageUsedBytes);
  } catch (error) {
    showMessage(fileMessage, error.message, 'error');
  }
}

async function loadFileCards() {
  try {
    const files = await getFiles(currentCategory);
    renderFiles(files);
  } catch (error) {
    showMessage(fileMessage, error.message, 'error');
  }
}

function renderFiles(files) {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls = [];

  fileList.innerHTML = '';
  emptyText.hidden = files.length > 0;

  files.forEach((file) => {
    fileList.appendChild(buildFileCard(file));
  });
}

function buildFileCard(file) {
  const card = document.getElementById('fileCardTemplate').content.cloneNode(true);
  const preview = card.querySelector('.file-preview');

  card.querySelector('.file-name').textContent = file.originalName;
  card.querySelector('.file-meta').textContent =
    file.mimeType + ' | ' + formatBytes(file.size) + ' | ' + new Date(file.createdAt).toLocaleDateString();
  card.querySelector('.badge').textContent = file.category;

  if (file.category === 'image') {
    showImagePreview(preview, file);
  } else {
    preview.textContent = file.category === 'video' ? '🎬' : '📄';
  }

  card.querySelector('.download-btn').addEventListener('click', () => handleDownload(file));
  card.querySelector('.share-btn').addEventListener('click', () => openShareDialog(file));
  card.querySelector('.delete-btn').addEventListener('click', () => handleDelete(file));

  return card;
}

async function showImagePreview(preview, file) {
  try {
    const url = await getPreviewUrl(file._id);
    previewUrls.push(url);

    const image = document.createElement('img');
    image.src = url;
    image.alt = file.originalName;
    preview.appendChild(image);
  } catch (error) {
    preview.textContent = '🖼️';
  }
}

async function handleDownload(file) {
  clearMessage(fileMessage);

  try {
    await downloadFile(file);
  } catch (error) {
    showMessage(fileMessage, error.message, 'error');
  }
}

async function handleDelete(file) {
  if (!confirm('Delete "' + file.originalName + '"? This cannot be undone.')) {
    return;
  }

  clearMessage(fileMessage);

  try {
    await deleteFile(file._id);
    showMessage(fileMessage, 'The file has been deleted.', 'success');
    await refreshDashboard();
  } catch (error) {
    showMessage(fileMessage, error.message, 'error');
  }
}

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(uploadMessage);

  const files = fileInput.files;

  if (files.length === 0) {
    showMessage(uploadMessage, 'Please choose at least one file first.', 'error');
    return;
  }

  if (files.length > 6) {
    showMessage(uploadMessage, 'You can upload up to 6 files at a time.', 'error');
    return;
  }

  uploadBtn.disabled = true;
  uploadProgress.value = 0;
  uploadProgress.hidden = false;

  try {
    await uploadFiles(files, (percent) => {
      uploadProgress.value = percent;
    });

    showMessage(uploadMessage, 'Your files were uploaded successfully.', 'success');
    uploadForm.reset();
    await refreshDashboard();
  } catch (error) {
    showMessage(uploadMessage, error.message, 'error');
  }

  uploadBtn.disabled = false;
  uploadProgress.hidden = true;
});

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    filterButtons.forEach((other) => other.classList.remove('active'));
    button.classList.add('active');

    currentCategory = button.dataset.category;
    loadFileCards();
  });
});