import template from './edit-profile.html?raw';
import { AVATARS, resolveAvatarUrl } from '../assets/avatars.js';
import { updateUserProfile } from '../services/users.js';
import { showToast } from '../components/toasts.js';

export function render(container, { session, navigate }) {
  container.innerHTML = template;

  const backBtn = container.querySelector('#edit-profile-back-btn');
  const currentAvatarImg = container.querySelector('#current-avatar-img');
  const toggleGridBtn = container.querySelector('#toggle-avatar-grid-btn');
  const gridCard = container.querySelector('#animal-avatar-grid-card');
  const avatarGrid = container.querySelector('#avatar-options-grid');
  const form = container.querySelector('#edit-profile-form');
  const nameInput = container.querySelector('#profile-name-input');
  const ageSelect = container.querySelector('#profile-age-group');
  const emailInput = container.querySelector('#profile-email-input');
  const saveBtn = container.querySelector('#save-profile-btn');
  const spinnerEl = container.querySelector('#save-profile-spinner');
  const labelEl = container.querySelector('#save-profile-label');

  let selectedAvatarId = session?.avatar || 'default';
  let isSaving = false;

  if (nameInput) nameInput.value = session?.name || '';
  if (ageSelect) ageSelect.value = session?.ageGroup || '8-10';
  if (emailInput) emailInput.value = session?.email || '';
  if (currentAvatarImg) {
    currentAvatarImg.src = resolveAvatarUrl(selectedAvatarId);
    currentAvatarImg.alt = `${session?.name || 'Player'}'s current avatar`;
  }

  backBtn?.addEventListener('click', () => {
    navigate('#profile');
  });

  toggleGridBtn?.addEventListener('click', () => {
    if (!gridCard) return;
    const isHidden = gridCard.classList.toggle('d-none');
    toggleGridBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
  });

  const renderAvatarOptions = () => {
    if (!avatarGrid) return;
    avatarGrid.innerHTML = AVATARS.map((item) => {
      const isSelected = item.id === selectedAvatarId;
      return `
        <div class="col-3">
          <button
            type="button"
            data-avatar-id="${item.id}"
            aria-label="Select ${item.name} avatar"
            aria-checked="${isSelected ? 'true' : 'false'}"
            class="btn w-100 p-1 rounded-control border-2 position-relative d-flex flex-column align-items-center gap-1 ${
              isSelected ? 'border-primary bg-primary-container' : 'border-outline-variant bg-light'
            }"
          >
            <img src="${item.src}" alt="Cute ${item.name} avatar" class="rounded-circle object-fit-cover" style="width: 48px; height: 48px;" />
            <span class="small fw-semibold" style="font-size: 11px;">${item.name}</span>
          </button>
        </div>
      `;
    }).join('');

    avatarGrid.querySelectorAll('[data-avatar-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAvatarId = btn.getAttribute('data-avatar-id') || 'default';
        if (currentAvatarImg) {
          currentAvatarImg.src = resolveAvatarUrl(selectedAvatarId);
        }
        renderAvatarOptions();
      });
    });
  };

  renderAvatarOptions();

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSaving) return;

    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    form.classList.remove('was-validated');
    isSaving = true;
    if (saveBtn) saveBtn.disabled = true;
    spinnerEl?.classList.remove('d-none');
    if (labelEl) labelEl.textContent = 'Saving...';

    try {
      await updateUserProfile(session?.uid, {
        name: nameInput?.value,
        ageGroup: ageSelect?.value,
        email: emailInput?.value,
        avatar: selectedAvatarId,
      });
      showToast({
        message: 'Profile updated! Looking great!',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        message: err?.message || 'Could not update profile.',
        variant: 'error',
      });
    } finally {
      isSaving = false;
      if (saveBtn) saveBtn.disabled = false;
      spinnerEl?.classList.add('d-none');
      if (labelEl) labelEl.textContent = 'Save Changes';
    }
  });
}
