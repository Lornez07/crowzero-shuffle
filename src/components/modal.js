import { escapeHtml } from '../core/constants.js';

export function confirmDialog({
  title = 'Confirm action',
  message = 'Are you sure?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
}) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <h3 class="panel-title">${escapeHtml(title)}</h3>
        <p class="panel-sub" style="line-height: 1.5;">${escapeHtml(message)}</p>
        <div class="row" style="justify-content: flex-end; margin-top: 6px;">
          <button type="button" class="btn btn-ghost btn-sm" id="modal-cancel-btn">${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="modal-confirm-btn">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) cleanup(false);
    });
    overlay.querySelector('#modal-cancel-btn').addEventListener('click', () => cleanup(false));
    overlay.querySelector('#modal-confirm-btn').addEventListener('click', () => cleanup(true));

    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    overlay.querySelector('#modal-confirm-btn').focus();
  });
}
