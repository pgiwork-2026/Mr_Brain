import template from './forgot-password.html?raw';
import mascotUrl from '../assets/forgot-password-mascot.png';
import { requestPasswordReset } from '../services/auth.js';

const DEFAULT_EMAIL_FEEDBACK = 'Please enter a valid email address.';

export function render(container, { navigate }) {
  container.innerHTML = template;

  const mascotImg = container.querySelector('#forgot-mascot-img');
  if (mascotImg) mascotImg.src = mascotUrl;

  const backBtn = container.querySelector('#forgot-back-btn');
  const form = container.querySelector('#forgot-form');
  const emailInput = container.querySelector('#reset-email');
  const emailFeedback = container.querySelector('#reset-email-feedback');
  const submitBtn = container.querySelector('#forgot-submit-btn');
  const spinnerEl = container.querySelector('#forgot-spinner');
  const btnLabelEl = container.querySelector('#forgot-btn-label');
  const successBanner = container.querySelector('#reset-success-banner');

  let isSubmitting = false;

  function setLoading(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    spinnerEl.classList.toggle('d-none', !loading);
    btnLabelEl.textContent = loading ? 'Sending...' : 'Send Reset Link';
  }

  function showInlineEmailError(message) {
    emailFeedback.textContent = message || DEFAULT_EMAIL_FEEDBACK;
    emailInput.classList.add('is-invalid');
    successBanner.classList.add('d-none');
    successBanner.classList.remove('d-flex');
  }

  function clearInlineError() {
    emailInput.classList.remove('is-invalid');
    emailFeedback.textContent = DEFAULT_EMAIL_FEEDBACK;
  }

  function showSuccess() {
    successBanner.classList.remove('d-none');
    successBanner.classList.add('d-flex');
  }

  backBtn?.addEventListener('click', () => {
    navigate('#login');
  });

  emailInput?.addEventListener('input', () => {
    clearInlineError();
    successBanner.classList.add('d-none');
    successBanner.classList.remove('d-flex');
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearInlineError();

    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    form.classList.remove('was-validated');
    setLoading(true);
    try {
      await requestPasswordReset(emailInput.value);
      showSuccess();
    } catch (err) {
      showInlineEmailError(err?.message || 'No account found with that email address.');
    } finally {
      setLoading(false);
    }
  });
}
