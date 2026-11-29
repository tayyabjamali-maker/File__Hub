async function getStats() {
  const data = await apiJson('/files/stats');
  return data.stats;
}

async function getFiles(category) {
  const query = category ? '?category=' + encodeURIComponent(category) : '';
  const data = await apiJson('/files' + query);
  return data.files;
}

async function deleteFile(fileId) {
  await apiJson('/files/' + fileId, { method: 'DELETE' });
}

async function downloadFile(file) {
  const response = await apiFetch('/files/' + file._id + '/download');

  if (!response.ok) {
    const data = await readJson(response);
    throw new Error(data.message || 'The download did not work. Please try again.');
  }

  saveBlob(await response.blob(), file.originalName);
}

// Images need the login token, so we fetch them ourselves and show them from memory
async function getPreviewUrl(fileId) {
  const response = await apiFetch('/files/' + fileId + '/preview');

  if (!response.ok) {
    throw new Error('Preview is not available');
  }

  return URL.createObjectURL(await response.blob());
}

// fetch() cannot report upload progress, so uploads use XMLHttpRequest
function sendUpload(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open('POST', API_BASE + '/files');
    request.withCredentials = true;

    if (accessToken) {
      request.setRequestHeader('Authorization', 'Bearer ' + accessToken);
    }

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    request.onload = () => {
      let data = {};
      try {
        data = JSON.parse(request.responseText);
      } catch (error) {
        data = {};
      }
      resolve({ status: request.status, data });
    };

    request.onerror = () => {
      reject(new Error('Could not reach the server. Please make sure the backend is running.'));
    };

    request.send(formData);
  });
}

async function uploadFiles(fileList, onProgress) {
  const formData = new FormData();

  for (const file of fileList) {
    formData.append('files', file);
  }

  let result = await sendUpload(formData, onProgress);

  // The access token may have expired: get a new one and try once more
  if (result.status === 401 && (await refreshAccessToken())) {
    result = await sendUpload(formData, onProgress);
  }

  if (result.status >= 400) {
    throw new Error(result.data.message || 'The upload did not work. Please try again.');
  }

  return result.data;
}