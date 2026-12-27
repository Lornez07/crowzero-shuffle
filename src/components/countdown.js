import { escapeHtml } from '../core/constants.js';

/**
 * Displays a Crowzero-themed countdown overlay before revealing teams or brackets.
 * Returns a Promise<boolean>: `true` if completed/skipped to reveal, `false` if cancelled.
 */
export function runCountdown(seconds = 3, label = 'SHUFFLING SQUADS') {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total === 0) return Promise.resolve(true);

  return new Promise((resolve) => {
    let remaining = total;
    let settled = false;

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="countdown-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(label)}">
        <img src="./assets/CROWZERO-LOGO.png" alt="Crowzero clan crest" class="countdown-logo" />
        <div class="countdown-label">${escapeHtml(label)}</div>
        <div class="countdown-number" id="cd-num">${remaining}</div>
        <div class="panel-sub">Locking in the Crowzero lineup…</div>
        <div class="row" style="margin-top: 6px;">
          <button type="button" class="btn btn-ghost btn-sm" id="cd-cancel">Cancel</button>
          <button type="button" class="btn btn-gold btn-sm" id="cd-skip">Reveal Now</button>
        </div>
      </div>
    `;

    const numEl = overlay.querySelector('#cd-num');

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      overlay.remove();
      resolve(ok);
    };

    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        finish(true);
      } else {
        numEl.textContent = String(remaining);
      }
    }, 1000);

    overlay.querySelector('#cd-cancel').addEventListener('click', () => finish(false));
    overlay.querySelector('#cd-skip').addEventListener('click', () => finish(true));

    document.body.appendChild(overlay);
  });
}
