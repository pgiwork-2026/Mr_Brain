import template from './register.html?raw';
import logoUrl from '../assets/logo.png';
import lionAvatar from '../assets/avatars/lion.png';
import pandaAvatar from '../assets/avatars/panda.png';
import bunnyAvatar from '../assets/avatars/bunny.png';
import foxAvatar from '../assets/avatars/fox.png';
import koalaAvatar from '../assets/avatars/koala.png';
import owlAvatar from '../assets/avatars/owl.png';
import penguinAvatar from '../assets/avatars/penguin.png';
import elephantAvatar from '../assets/avatars/elephant.png';
import { registerPublicUser } from '../services/auth.js';
import { getDefaultRouteForSession } from '../router.js';

const REGISTER_AVATARS = [
  { id: 'lion', label: 'Lion', src: lionAvatar },
  { id: 'panda', label: 'Panda', src: pandaAvatar },
  { id: 'bunny', label: 'Bunny', src: bunnyAvatar },
  { id: 'fox', label: 'Fox', src: foxAvatar },
  { id: 'koala', label: 'Koala', src: koalaAvatar },
  { id: 'owl', label: 'Owl', src: owlAvatar },
  { id: 'penguin', label: 'Penguin', src: penguinAvatar },
  { id: 'elephant', label: 'Elephant', src: elephantAvatar },
];

export function render(container, { navigate }) {
  container.innerHTML = template;

  const logoImg = container.querySelector('#register-logo-img');
  if (logoImg) logoImg.src = logoUrl;

  const backBtn = container.querySelector('#register-back-btn');
  const form = container.querySelector('#register-form');
  const nameInput = container.querySelector('#register-name');
  const ageSelect = container.querySelector('#register-age-group');
  const avatarInput = container.querySelector('#register-avatar');
  const avatarGrid = container.querySelector('#register-avatar-grid');
  const emailInput = container.querySelector('#register-email');
  const passwordInput = container.querySelector('#register-password');
  const errorAlert = container.querySelector('#register-error-alert');
  const errorText = container.querySelector('#register-error-text');
  const submitBtn = container.querySelector('#register-submit-btn');
  const spinnerEl = container.querySelector('#register-spinner');
  const btnLabelEl = container.querySelector('#register-btn-label');

  let isSubmitting = false;

  const renderAvatars = (selectedId) => {
    if (!avatarGrid) return;
    avatarGrid.innerHTML = REGISTER_AVATARS.map((av) => {
      const active = av.id === selectedId;
      return `
        <div class="col-3">
          <button
            type="button"
            class="btn w-100 p-1 rounded-4 border-2 ${active ? 'border-primary bg-primary bg-opacity-10' : 'border-light bg-light'}"
            data-avatar-id="${av.id}"
            aria-label="${av.label}"
          >
            <img src="${av.src}" alt="${av.label}" class="w-100 rounded-3" style="aspect-ratio: 1; object-fit: cover;" />
          </button>
        </div>
      `;
    }).join('');

    avatarGrid.querySelectorAll('[data-avatar-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-avatar-id');
        if (avatarInput) avatarInput.value = id;
        renderAvatars(id);
      });
    });
  };

  renderAvatars(avatarInput?.value || 'lion');

  backBtn?.addEventListener('click', () => navigate('#login'));

  container.querySelectorAll('.toggle-pw').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-target');
      const input = container.querySelector(`#${targetId}`);
      const icon = btn.querySelector('.material-symbols-outlined');
      if (!input || !icon) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      icon.textContent = isHidden ? 'visibility_off' : 'visibility';
    });
  });

  const showError = (msg) => {
    if (errorText) errorText.textContent = msg;
    errorAlert?.classList.remove('d-none');
    errorAlert?.classList.add('d-flex');
  };

  const clearError = () => {
    errorAlert?.classList.add('d-none');
    errorAlert?.classList.remove('d-flex');
  };

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearError();
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    form.classList.remove('was-validated');
    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    spinnerEl?.classList.remove('d-none');
    if (btnLabelEl) btnLabelEl.textContent = 'Creating account...';

    try {
      const session = await registerPublicUser({
        name: nameInput?.value,
        ageGroup: ageSelect?.value,
        avatar: avatarInput?.value || 'lion',
        email: emailInput?.value,
        password: passwordInput?.value,
      });
      navigate(`#${getDefaultRouteForSession(session)}`);
    } catch (err) {
      showError(err?.message || 'Could not create account.');
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      spinnerEl?.classList.add('d-none');
      if (btnLabelEl) btnLabelEl.textContent = 'Create Account';
    }
  });
}
