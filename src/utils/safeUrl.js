// Hides the secret share token in a URL before it is written to the logs
function safeUrl(url) {
  return url.replace(/^\/api\/s\/[^/?]+/, '/api/s/***');
}

module.exports = safeUrl;