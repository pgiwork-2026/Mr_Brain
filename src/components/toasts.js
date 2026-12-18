// Reusable Bootstrap 5 Toast notification helper
import { Toast } from 'bootstrap';

function getToastContainer() {
  let container = document.getElementById('mr-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'mr-toast-container';
    container.className = 'toast-container position-fixed top-0 end-0 p-3';
    container.style.zIndex = '1090';
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Display a Bootstrap 5 toast message.
 * @param {object} options
 * @param {string} options.message
 * @param {'success'|'error'|'info'|'warning'} [options.variant='info']
 * @param {number} [options.delay=3500]
 */
export function showToast({ message, variant = 'info', delay = 3500 }) {
  const container = getToastContainer();

  const variantConfig = {
    success: {
      toastClass: 'bg-success-container border-success',
      badgeClass: 'bg-success text-white',
      icon: 'check',
    },
    error: {
      toastClass: 'bg-error-container border-danger',
      badgeClass: 'bg-danger text-white',
      icon: 'error',
    },
    warning: {
      toastClass: 'bg-accent-container border-warning',
      badgeClass: 'bg-warning text-dark',
      icon: 'info',
    },
    info: {
      toastClass: 'bg-primary-container border-primary',
      badgeClass: 'bg-primary text-white',
      icon: 'info',
    },
  };

  const config = variantConfig[variant] || variantConfig.info;

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center border-2 rounded-card shadow ${config.toastClass}`;
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  toastEl.setAttribute('aria-atomic', 'true');

  toastEl.innerHTML = `
    <div class="d-flex align-items-center px-3 py-2 gap-2">
      <span class="mr-toast-icon-badge ${config.badgeClass} rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0">
        <span class="material-symbols-outlined filled" style="font-size: 18px;" aria-hidden="true">${config.icon}</span>
      </span>
      <div class="toast-body p-0 fw-semibold small flex-grow-1">${message}</div>
      <button type="button" class="btn-close ms-2" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  `;

  container.appendChild(toastEl);
  const instance = new Toast(toastEl, { delay });
  toastEl.addEventListener('hidden.bs.toast', () => {
    toastEl.remove();
  });
  instance.show();
  return instance;
}
