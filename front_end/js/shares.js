const shareDialog = document.getElementById('shareDialog');
const shareTitle = document.getElementById('shareTitle');
const closeShareBtn = document.getElementById('closeShare');
const shareForm = document.getElementById('shareForm');
const shareAccess = document.getElementById('shareAccess');
const sharePassword = document.getElementById('sharePassword');
const shareExpiry = document.getElementById('shareExpiry');
const shareMessage = document.getElementById('shareMessage');
const newLinkBox = document.getElementById('newLinkBox');
const newLinkInput = document.getElementById('newLink');
const copyLinkBtn = document.getElementById('copyLinkBtn');
const shareList = document.getElementById('shareList');
const noShares = document.getElementById('noShares');

let sharingFile = null;

function buildShareLink(token) {
  return new URL('share.html?token=' + encodeURIComponent(token), window.location.href).href;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showMessage(shareMessage, 'The link has been copied.', 'success');
  } catch (error) {
    showMessage(shareMessage, 'Could not copy automatically. Please copy the link by hand.', 'error');
  }
}

function openShareDialog(file) {
  sharingFile = file;
  shareTitle.textContent = 'Share "' + file.originalName + '"';
  shareForm.reset();
  clearMessage(shareMessage);
  newLinkBox.hidden = true;
  shareDialog.showModal();
  loadShares();
}

async function loadShares() {
  try {
    const data = await apiJson('/files/' + sharingFile._id + '/shares');
    renderShares(data.shares);
  } catch (error) {
    showMessage(shareMessage, error.message, 'error');
  }
}

function describeShare(share) {
  const who = share.isPublic ? 'Anyone with the link' : 'Only you';
  const password = share.hasPassword ? 'password protected' : 'no password';
  const expiry = share.expiresAt
    ? 'expires ' + new Date(share.expiresAt).toLocaleString()
    : 'never expires';

  return who + ', ' + password + ', ' + expiry;
}

function renderShares(shares) {
  const template = document.getElementById('shareRowTemplate');

  shareList.innerHTML = '';
  noShares.hidden = shares.length > 0;

  shares.forEach((share) => {
    const row = template.content.cloneNode(true);
    const status = row.querySelector('.share-status');
    const revokeBtn = row.querySelector('.revoke-btn');

    status.textContent = share.status.charAt(0).toUpperCase() + share.status.slice(1);
    status.className = 'share-status status-' + share.status;
    row.querySelector('.share-info').textContent = ' - ' + describeShare(share);

    revokeBtn.disabled = share.status !== 'active';
    revokeBtn.addEventListener('click', () => revokeLink(share));
    row.querySelector('.copy-share-btn').addEventListener('click', () => {
      copyText(buildShareLink(share.token));
    });

    shareList.appendChild(row);
  });
}

async function revokeLink(share) {
  if (!confirm('Revoke this link? Nobody will be able to open it after this.')) {
    return;
  }

  try {
    await apiJson('/shares/' + share.id, { method: 'DELETE' });
    showMessage(shareMessage, 'The link has been revoked.', 'success');
    await loadShares();
  } catch (error) {
    showMessage(shareMessage, error.message, 'error');
  }
}

async function handleShareSubmit(event) {
  event.preventDefault();
  clearMessage(shareMessage);

  const body = { isPublic: shareAccess.value === 'public' };

  if (sharePassword.value) {
    if (sharePassword.value.length < 4) {
      showMessage(shareMessage, 'The share password needs at least 4 characters.', 'error');
      return;
    }
    body.password = sharePassword.value;
  }

  if (shareExpiry.value) {
    const expiry = new Date(shareExpiry.value);

    if (expiry <= new Date()) {
      showMessage(shareMessage, 'Please choose an expiry time in the future.', 'error');
      return;
    }
    body.expiresAt = expiry.toISOString();
  }

  try {
    const data = await apiJson('/files/' + sharingFile._id + '/share', jsonOptions('POST', body));

    newLinkInput.value = buildShareLink(data.share.token);
    newLinkBox.hidden = false;
    sharePassword.value = '';
    shareExpiry.value = '';
    showMessage(shareMessage, 'Your share link is ready.', 'success');
    await loadShares();
  } catch (error) {
    showMessage(shareMessage, error.message, 'error');
  }
}

shareForm.addEventListener('submit', handleShareSubmit);
closeShareBtn.addEventListener('click', () => shareDialog.close());
copyLinkBtn.addEventListener('click', () => copyText(newLinkInput.value));