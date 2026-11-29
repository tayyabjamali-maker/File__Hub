const messageBox = document.getElementById('message');
const submitBtn = document.getElementById('submitBtn');
const registerForm = document.getElementById('registerForm');
const loginForm = document.getElementById('loginForm');

if (registerForm) {
  registerForm.addEventListener('submit', handleRegister);
}

if (loginForm) {
  loginForm.addEventListener('submit', handleLogin);
}

// Returns a gentle message if something is wrong, or an empty text if all is fine
function checkRegisterInput(username, email, password, confirmPassword) {
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    return 'Your username should have 3 to 30 characters: letters, numbers or underscore.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }

  if (password.length < 8 || password.length > 72) {
    return 'Your password should have 8 to 72 characters.';
  }

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Your password should include at least one letter and one number.';
  }

  if (password !== confirmPassword) {
    return 'The two passwords do not match.';
  }

  return '';
}

async function handleRegister(event) {
  event.preventDefault();
  clearMessage(messageBox);

  const username = document.getElementById('username').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;

  const problem = checkRegisterInput(username, email, password, confirmPassword);
  if (problem) {
    showMessage(messageBox, problem, 'error');
    return;
  }

  submitBtn.disabled = true;

  try {
    await apiJson('/auth/register', {
      auth: false,
      ...jsonOptions('POST', { username, email, password }),
    });

    showMessage(messageBox, 'Your account is ready. Taking you to the login page...', 'success');
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 1500);
  } catch (error) {
    showMessage(messageBox, error.message, 'error');
    submitBtn.disabled = false;
  }
}

async function handleLogin(event) {
  event.preventDefault();
  clearMessage(messageBox);

  const identifier = document.getElementById('identifier').value.trim();
  const password = document.getElementById('password').value;

  if (!identifier || !password) {
    showMessage(messageBox, 'Please enter your email or username, and your password.', 'error');
    return;
  }

  submitBtn.disabled = true;

  try {
    await apiJson('/auth/login', {
      auth: false,
      ...jsonOptions('POST', { identifier, password }),
    });

    window.location.href = 'dashboard.html';
  } catch (error) {
    showMessage(messageBox, error.message, 'error');
    submitBtn.disabled = false;
  }
}