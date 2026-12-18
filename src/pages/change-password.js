import template from './change-password.html?raw';
import { changeUserPassword } from '../services/auth.js';
import { showToast } from '../components/toasts.js';

const DEFAULT_OLD_FEEDBACK = 'Please enter your current password.';
const DEFAULT_CONFIRM_FEEDBACK = 'Please confirm your new password.';

export function evaluatePasswordStrength(value) {
  const val = String(value || '');
  let score = 0;
  if (val.length >= 4) score++;
  if (val.length >= 8) score++;
  if (/[0-9]/.test(val) && /[a-zA-Z]/.test(val)) score++;
  if (/[^a-zA-Z0-9]/.test(val) || val.length >= 12) score++;

  const labels = ['Too short', 'Weak', 'Fair', 'Strong', 'Super Strong'];
  const stateClasses = ['', 'is-weak', 'is-fair', 'is-strong', 'is-strong'];
  const textClasses = [
    'text-on-surface-variant',
    'text-danger',
    'text-warning',
    'text-success',
    'text-success',
  ];

  return {
    score,
    percent: score * 25,
    label: labels[score],
    stateClass: stateClasses[score],
    textClass: textClasses[score],
  };
}

export function render(container, { session, navigate }) {
  container.innerHTML = template;

  const backBtn = container.querySelector('#change-pw-back-btn');
  const form = container.querySelector('#change-password-form');
  const errorAlert = container.querySelector('#change-pw-error-alert');
  const errorText = container.querySelector('#change-pw-error-text');
  const oldPwInput = container.querySelector('#old-password');
  const oldPwFeedback = container.querySelector('#old-password-feedback');
  const newPwInput = container.querySelector('#new-password');
  const confirmPwInput = container.querySelector('#confirm-password');
  const confirmPwFeedback = container.querySelector('#confirm-password-feedback');
  const strengthLabel = container.querySelector('#strength-label');
  const strengthBar = container.querySelector('#strength-progressbar');
  const segments = [
    container.querySelector('#seg-1'),
    container.querySelector('#seg-2'),
    container.querySelector('#seg-3'),
    container.querySelector('#seg-4'),
  ];
  const submitBtn = container.querySelector('#update-password-btn');
  const spinnerEl = container.querySelector('#update-pw-spinner');
  const btnLabelEl = container.querySelector('#update-pw-label');

  let isSubmitting = false;

  const backTarget = session?.role === 'admin' ? '#admin/settings' : '#profile';
  backBtn?.setAttribute(
    'aria-label',
    session?.role === 'admin' ? 'Back to App Settings' : 'Back to Profile',
  );
  backBtn?.addEventListener('click', () => {
    navigate(backTarget);
  });

  // Show / Hide Eye Toggle Buttons
  container.querySelectorAll('.toggle-pw').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-target');
      const input = container.querySelector(`#${targetId}`);
      const icon = btn.querySelector('.material-symbols-outlined');
      if (!input || !icon) return;

      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      icon.textContent = isHidden ? 'visibility_off' : 'visibility';
      const baseLabel = btn.getAttribute('aria-label')?.replace(/^(Show|Hide)/, '').trim() || 'password';
      btn.setAttribute('aria-label', `${isHidden ? 'Hide' : 'Show'} ${baseLabel}`);
    });
  });

  function updateStrengthUI(val) {
    const { score, percent, label, stateClass, textClass } = evaluatePasswordStrength(val);
    if (strengthLabel) {
      strengthLabel.textContent = label;
      strengthLabel.className = `small fw-semibold ${textClass}`;
    }
    if (strengthBar) {
      strengthBar.setAttribute('aria-valuenow', String(percent));
    }
    segments.forEach((seg, idx) => {
      if (!seg) return;
      seg.className = `mr-strength-seg d-block ${idx < score ? stateClass : ''}`.trim();
    });
  }

  function validateConfirmMatch() {
    const confirmVal = confirmPwInput?.value || '';
    const newVal = newPwInput?.value || '';
    if (confirmVal && confirmVal !== newVal) {
      confirmPwInput.setCustomValidity('Passwords do not match.');
      if (confirmPwFeedback) confirmPwFeedback.textContent = 'Passwords do not match.';
    } else {
      confirmPwInput?.setCustomValidity('');
      if (confirmPwFeedback) confirmPwFeedback.textContent = DEFAULT_CONFIRM_FEEDBACK;
    }
  }

  function clearError() {
    errorAlert?.classList.add('d-none');
    errorAlert?.classList.remove('d-flex');
    oldPwInput?.classList.remove('is-invalid');
    if (oldPwFeedback) oldPwFeedback.textContent = DEFAULT_OLD_FEEDBACK;
  }

  function showError(message) {
    const msg = message || 'Wrong old password. Please try again.';
    if (errorText) errorText.textContent = msg;
    errorAlert?.classList.remove('d-none');
    errorAlert?.classList.add('d-flex');
    if (msg.toLowerCase().includes('old password')) {
      oldPwInput?.classList.add('is-invalid');
      if (oldPwFeedback) oldPwFeedback.textContent = msg;
    }
  }

  function setLoading(loading) {
    isSubmitting = loading;
    if (submitBtn) submitBtn.disabled = loading;
    spinnerEl?.classList.toggle('d-none', !loading);
    if (btnLabelEl) btnLabelEl.textContent = loading ? 'Updating...' : 'Update Password';
  }

  newPwInput?.addEventListener('input', () => {
    updateStrengthUI(newPwInput.value);
    validateConfirmMatch();
    clearError();
  });

  confirmPwInput?.addEventListener('input', () => {
    validateConfirmMatch();
    clearError();
  });

  oldPwInput?.addEventListener('input', () => {
    clearError();
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearError();
    validateConfirmMatch();

    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    form.classList.remove('was-validated');
    setLoading(true);
    try {
      await changeUserPassword({
        oldPassword: oldPwInput.value,
        newPassword: newPwInput.value,
      });
    } catch (err) {
      setLoading(false);
      showError(err?.message || 'Wrong old password. Please try again.');
      return;
    }

    setLoading(false);
    form.reset();
    updateStrengthUI('');
    showToast({
      message: 'Password changed successfully.',
      variant: 'success',
    });
  });
}
