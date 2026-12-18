import * as bootstrap from 'bootstrap';
import template from './admin-settings.html?raw';
import defaultLogoUrl from '../assets/logo.png';
import { getAppSettings, updateAppSettings } from '../services/settings.js';
import { getCurrentSession } from '../services/auth.js';
import { updateUserProfile } from '../services/users.js';
import { createCategory, createQuestion, getCategories } from '../services/quiz.js';

export async function render(container, { navigate }) {
  container.innerHTML = template;

  const generalForm = container.querySelector('#settings-general-form');
  const quizForm = container.querySelector('#settings-quiz-form');
  const accountForm = container.querySelector('#settings-account-form');
  const openChangePwBtn = container.querySelector('#set-open-change-pw');

  const appNameInput = container.querySelector('#set-app-name');
  const logoPreview = container.querySelector('#set-logo-preview');
  const logoUpload = container.querySelector('#set-logo-upload');
  const contactEmailInput = container.querySelector('#set-contact-email');
  const supportPhoneInput = container.querySelector('#set-support-phone');

  const qCountInput = container.querySelector('#set-q-count');
  const qTimeInput = container.querySelector('#set-q-time');
  const showCorrectSwitch = container.querySelector('#set-show-correct');
  const shuffleSwitch = container.querySelector('#set-shuffle-q');
  const soundFxSwitch = container.querySelector('#set-sound-fx');

  const adminNameInput = container.querySelector('#set-admin-name');
  const adminEmailInput = container.querySelector('#set-admin-email');
  const adminAvatarSelect = container.querySelector('#set-admin-avatar');

  const toastEl = container.querySelector('#settings-toast');
  const toastBody = container.querySelector('#settings-toast-body');
  const toast = toastEl ? new bootstrap.Toast(toastEl, { delay: 3000 }) : null;

  const showToast = (msg) => {
    if (toastBody) toastBody.textContent = msg;
    toast?.show();
  };

  if (logoPreview) logoPreview.src = defaultLogoUrl;
  let uploadedLogoDataUrl = '';

  logoUpload?.addEventListener('change', () => {
    const file = logoUpload.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      uploadedLogoDataUrl = String(reader.result || '');
      if (logoPreview && uploadedLogoDataUrl) logoPreview.src = uploadedLogoDataUrl;
    };
    reader.readAsDataURL(file);
  });

  const currentSettings = await getAppSettings();
  if (appNameInput) appNameInput.value = currentSettings.appName || 'Mr.Brain';
  if (contactEmailInput) contactEmailInput.value = currentSettings.contactEmail || 'support@mrbrain.app';
  if (supportPhoneInput) supportPhoneInput.value = currentSettings.supportPhone || '+1 800 555 0199';
  if (currentSettings.logoDataUrl && logoPreview) logoPreview.src = currentSettings.logoDataUrl;

  if (qCountInput) qCountInput.value = String(currentSettings.questionsPerQuiz ?? 10);
  if (qTimeInput) qTimeInput.value = String(currentSettings.secondsPerQuestion ?? 30);
  if (showCorrectSwitch) showCorrectSwitch.checked = currentSettings.showCorrectAnswer !== false;
  if (shuffleSwitch) shuffleSwitch.checked = currentSettings.shuffleQuestions !== false;
  if (soundFxSwitch) soundFxSwitch.checked = currentSettings.soundEffects !== false;

  const session = getCurrentSession();
  if (session) {
    if (adminNameInput) adminNameInput.value = session.name || 'Admin';
    if (adminEmailInput) adminEmailInput.value = session.email || '';
    if (adminAvatarSelect) adminAvatarSelect.value = session.avatar || 'default';
  }

  generalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    generalForm.classList.add('was-validated');
    if (!generalForm.checkValidity()) return;

    await updateAppSettings({
      ...currentSettings,
      appName: appNameInput?.value.trim(),
      contactEmail: contactEmailInput?.value.trim(),
      supportPhone: supportPhoneInput?.value.trim(),
      logoDataUrl: uploadedLogoDataUrl || currentSettings.logoDataUrl || '',
    });
    showToast('General settings saved successfully.');
  });

  quizForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    quizForm.classList.add('was-validated');
    if (!quizForm.checkValidity()) return;

    await updateAppSettings({
      ...currentSettings,
      questionsPerQuiz: Number(qCountInput?.value) || 10,
      secondsPerQuestion: Number(qTimeInput?.value) || 30,
      showCorrectAnswer: Boolean(showCorrectSwitch?.checked),
      shuffleQuestions: Boolean(shuffleSwitch?.checked),
      soundEffects: Boolean(soundFxSwitch?.checked),
    });
    showToast('Quiz settings saved successfully.');
  });

  accountForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    accountForm.classList.add('was-validated');
    if (!accountForm.checkValidity()) return;

    if (session?.uid) {
      await updateUserProfile(session.uid, {
        name: adminNameInput?.value.trim(),
        email: adminEmailInput?.value.trim(),
        ageGroup: session.ageGroup || '8-10',
        avatar: adminAvatarSelect?.value || 'default',
      });
    }
    showToast('Admin account updated successfully.');
  });

  openChangePwBtn?.addEventListener('click', () => navigate('#change-password'));

  const addCatForm = container.querySelector('#settings-add-category-form');
  const addQForm = container.querySelector('#settings-add-question-form');
  const qCatSelect = container.querySelector('#q-category-select');

  const loadCategoryOptions = async () => {
    if (!qCatSelect) return;
    const cats = await getCategories();
    qCatSelect.innerHTML = cats
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');
  };
  await loadCategoryOptions();

  addCatForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    addCatForm.classList.add('was-validated');
    if (!addCatForm.checkValidity()) return;

    await createCategory({
      name: container.querySelector('#cat-name-input')?.value,
      icon: container.querySelector('#cat-icon-input')?.value,
      color: container.querySelector('#cat-color-select')?.value,
    });
    addCatForm.reset();
    addCatForm.classList.remove('was-validated');
    await loadCategoryOptions();
    showToast('Category added successfully.');
  });

  addQForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    addQForm.classList.add('was-validated');
    if (!addQForm.checkValidity()) return;

    const options = [
      container.querySelector('#q-opt-1')?.value.trim(),
      container.querySelector('#q-opt-2')?.value.trim(),
      container.querySelector('#q-opt-3')?.value.trim(),
      container.querySelector('#q-opt-4')?.value.trim(),
    ];
    const correctIdx = Number(container.querySelector('#q-correct-select')?.value || 0);

    await createQuestion({
      categoryId: qCatSelect?.value,
      questionText: container.querySelector('#q-text-input')?.value,
      options,
      correctOption: options[correctIdx],
    });
    addQForm.reset();
    addQForm.classList.remove('was-validated');
    showToast('Quiz question added successfully.');
  });
}
