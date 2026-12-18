import template from './login.html?raw';
import logoUrl from '../assets/logo.png';
import { loginWithEmailAndPassword } from '../services/auth.js';
import { getDefaultRouteForSession } from '../router.js';

export function render(container, { navigate }) {
  container.innerHTML = template;

  const logoImg = container.querySelector('#login-logo-img');
  if (logoImg) logoImg.src = logoUrl;

  const tabPublic = container.querySelector('#tab-public');
  const tabAdmin = container.querySelector('#tab-admin');
  const userIdInput = container.querySelector('#user-id-input');
  const passwordInput = container.querySelector('#password-input');
  const togglePassword = container.querySelector('#toggle-password');
  const eyeIcon = container.querySelector('#eye-icon');
  const rememberMe = container.querySelector('#remember-me');
  const forgotLink = container.querySelector('#forgot-password-link');
  const loginForm = container.querySelector('#login-form');
  const errorAlert = container.querySelector('#login-error-alert');
  const errorText = container.querySelector('#login-error-text');
  const submitBtn = container.querySelector('#login-submit-btn');
  const spinnerEl = container.querySelector('#login-spinner');
  const btnLabelEl = container.querySelector('#login-btn-label');

  let selectedRole = 'public';
  let isSubmitting = false;

  function setRole(role) {
    selectedRole = role;
    const isPublic = role === 'public';
    tabPublic.setAttribute('aria-selected', isPublic ? 'true' : 'false');
    tabAdmin.setAttribute('aria-selected', isPublic ? 'false' : 'true');
    tabPublic.classList.toggle('is-active', isPublic);
    tabAdmin.classList.toggle('is-active', !isPublic);
    userIdInput.placeholder = isPublic ? 'Username or email' : 'Admin email';
    clearError();
  }

  function setLoading(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    tabPublic.disabled = loading;
    tabAdmin.disabled = loading;
    spinnerEl.classList.toggle('d-none', !loading);
    btnLabelEl.textContent = loading ? 'Logging in...' : 'Login';
  }

  function showError(message) {
    errorText.textContent = message || 'Wrong ID or password. Please try again.';
    errorAlert.classList.remove('d-none');
    errorAlert.classList.add('d-flex');
  }

  function clearError() {
    errorAlert.classList.add('d-none');
    errorAlert.classList.remove('d-flex');
  }

  tabPublic.addEventListener('click', () => setRole('public'));
  tabAdmin.addEventListener('click', () => setRole('admin'));

  togglePassword.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    eyeIcon.textContent = isHidden ? 'visibility_off' : 'visibility';
    togglePassword.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  });

  [userIdInput, passwordInput].forEach((input) => {
    input.addEventListener('input', () => {
      clearError();
    });
  });

  forgotLink?.addEventListener('click', (event) => {
    event.preventDefault();
    navigate('#forgot-password');
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearError();

    if (!loginForm.checkValidity()) {
      loginForm.classList.add('was-validated');
      return;
    }

    loginForm.classList.remove('was-validated');
    setLoading(true);
    try {
      const session = await loginWithEmailAndPassword({
        email: userIdInput.value,
        password: passwordInput.value,
        remember: rememberMe.checked,
        selectedRole,
      });
      navigate(`#${getDefaultRouteForSession(session)}`);
    } catch {
      showError('Wrong ID or password. Please try again.');
    } finally {
      setLoading(false);
    }
  });
}
