const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const msg = document.getElementById('msg');

function showTab(tab) {
  const isLogin = tab === 'login';
  tabLogin.classList.toggle('active', isLogin);
  tabRegister.classList.toggle('active', !isLogin);
  loginForm.style.display = isLogin ? 'block' : 'none';
  registerForm.style.display = isLogin ? 'none' : 'block';
  msg.innerHTML = '';
}

tabLogin.addEventListener('click', () => showTab('login'));
tabRegister.addEventListener('click', () => showTab('register'));

function showError(text) {
  msg.innerHTML = `<div class="error">${text}</div>`;
}

async function afterAuth(res) {
  const data = await res.json();
  if (!res.ok) {
    showError(data.error || 'Algo salió mal.');
    return;
  }
  window.location.href = '/app.html';
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.innerHTML = '';
  const body = {
    username: loginForm.username.value,
    password: loginForm.password.value,
  };
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await afterAuth(res);
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.innerHTML = '';
  const body = {
    name: registerForm.name.value,
    username: registerForm.username.value,
    password: registerForm.password.value,
  };
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await afterAuth(res);
});

(async () => {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  if (data.user) window.location.href = '/app.html';
})();
