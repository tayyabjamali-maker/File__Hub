const shareToken = new URLSearchParams(window.location.search).get('token');

const shareHeading = document.getElementById('shareHeading');
const shareMessageBox = document.getElementById('message');
const passwordForm = document.getElementById('passwordForm');
const passwordInput = document.getElementById('password');
const fileInfoBox = document.getElementById('fileInfo');
const fileNameText = document.getElementById('fileName');
const fileMetaText = document.getElementById('fileMeta');
const downloadBtn = document.getElementById('downloadBtn');

let useLogin = false;
let needsPassword = false;
let enteredPassword = '';
let sharedFile = null;

openSharedLink();

function linkPath(end) {
  return '/s/' + encodeURIComponent(shareToken) + end;
}

function showProblem(text) {
  shareHeading.textContent = 'This link is not available';
  passwordForm.hidden = true;
  fileInfoBox.hidden = true;
  showMessage(shareMessageBox, text, 'error');
}

function showPasswordForm() {
  shareHeading.textContent = 'This file is protected';
  passwordForm.hidden = false;
  fileInfoBox.hidden = true;
}

function showFile(file) {
  sharedFile = file;

  shareHeading.textContent = 'A file has been shared with you';
  passwordForm.hidden = true;
  fileInfoBox.hidden = false;

  fileNameText.textContent = file.name;

  let details = file.category + ' | ' + formatBytes(file.size);
  details += ' | shared on ' + new Date(file.sharedAt).toLocaleDateString();

  if (file.expiresAt) {
    details += ' | available until ' + new Date(file.expiresAt).toLocaleString();
  }

  fileMetaText.textContent = details;
}

async function openSharedLink() {
  if (!shareToken) {
    showProblem('This link looks incomplete. Please check the address and try again.');
    return;
  }

  try {
    let response = await apiFetch(linkPath(''), { auth: false });

    // A private link: try to use the login of this browser (the owner's)
    if (response.status === 403 && (await refreshAccessToken())) {
      useLogin = true;
      response = await apiFetch(linkPath(''));
    }

    const data = await readJson(response);

    if (!response.ok) {
      let text = data.message || 'This link cannot be opened.';

      if (response.status === 403) {
        text += '. If this is your link, please log in in this browser and open it again.';
      }

      showProblem(text);
      return;
    }

    if (data.requiresPassword) {
      needsPassword = true;
      showPasswordForm();
    } else {
      showFile(data.file);
    }
  } catch (error) {
    showProblem(error.message);
  }
}

passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(shareMessageBox);

  const password = passwordInput.value;

  try {
    const response = await apiFetch(linkPath('/access'), {
      auth: useLogin,
      ...jsonOptions('POST', { password }),
    });
    const data = await readJson(response);

    if (!response.ok) {
      showMessage(shareMessageBox, data.message || 'We could not unlock this file.', 'error');
      return;
    }

    enteredPassword = password;
    showFile(data.file);
  } catch (error) {
    showMessage(shareMessageBox, error.message, 'error');
  }
});

downloadBtn.addEventListener('click', async () => {
  clearMessage(shareMessageBox);
  downloadBtn.disabled = true;

  try {
    const options = needsPassword
      ? jsonOptions('POST', { password: enteredPassword })
      : { method: 'GET' };

    const response = await apiFetch(linkPath('/download'), { auth: useLogin, ...options });

    if (!response.ok) {
      const data = await readJson(response);
      throw new Error(data.message || 'The download did not work. Please try again.');
    }

    saveBlob(await response.blob(), sharedFile.name);
  } catch (error) {
    showMessage(shareMessageBox, error.message, 'error');
  }

  downloadBtn.disabled = false;
});