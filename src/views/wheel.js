import { escapeHtml, makeId, parseBulkNames, sanitizeName } from '../core/constants.js';
import { store } from '../core/store.js';
import { confirmDialog } from '../components/modal.js';
import { showToast } from '../components/toast.js';

const WHEEL_PALETTE = [
  '#16212a', // glacial slate
  '#1d222c', // forged iron
  '#232018', // bone charcoal
  '#131922', // obsidian blue-steel
  '#252b36', // weathered steel
  '#192931', // mist teal dark
];

export function renderWheelView(container) {
  let angle = 0;
  let spinning = false;
  let rafId = null;

  function drawWheel(canvas, names) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(240, Math.round(rect.width || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 10;

    ctx.clearRect(0, 0, size, size);

    // Outer forged ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0c0f14';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(196, 206, 218, 0.28)';
    ctx.stroke();

    if (names.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#13171f';
      ctx.fill();
      ctx.fillStyle = '#8b96a5';
      ctx.font = '600 16px Rajdhani, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Add names or import roster', cx, cy);
      return;
    }

    const slice = (Math.PI * 2) / names.length;
    for (let i = 0; i < names.length; i += 1) {
      const start = angle + i * slice;
      const end = start + slice;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_PALETTE[i % WHEEL_PALETTE.length];
      ctx.fill();

      ctx.strokeStyle = 'rgba(196, 206, 218, 0.22)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Subtle icy-cyan or bone outer tick arc
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, start + 0.015, end - 0.015);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(140, 236, 255, 0.65)' : 'rgba(216, 208, 189, 0.48)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Label
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e9eef4';
      const fontSize = names.length > 18 ? 11 : names.length > 10 ? 13 : 15;
      ctx.font = `700 ${fontSize}px Rajdhani, system-ui, sans-serif`;
      const raw = names[i];
      const text = raw.length > 16 ? `${raw.slice(0, 15)}…` : raw;
      ctx.fillText(text, r - 18, 0);
      ctx.restore();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#090b0f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#8cecff';
    ctx.stroke();

    ctx.fillStyle = '#e9eef4';
    ctx.font = '700 13px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CZ', cx, cy + 1);
  }

  function render() {
    const state = store.getState();
    const { wheel, roster, arena } = state;
    const activeRosterCount = roster.filter((p) => p.active !== false).length;

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Crowzero Clan • Module C</span>
            <h1 class="page-title">Captain &amp; Tiebreaker Wheel</h1>
            <p class="page-desc">Spin to pick captains, map tiebreakers, MVP shoutouts, or first-pick sides.</p>
          </div>
          <div class="head-actions">
            <span class="badge badge-frost">Entries: ${wheel.names.length}</span>
            <span class="badge">Spins: ${wheel.history.length}</span>
          </div>
        </div>

        <div class="wheel-layout">
          <section class="panel wheel-stage">
            <div class="wheel-canvas-wrap">
              <div class="wheel-pointer" aria-hidden="true"></div>
              <canvas id="cz-wheel-canvas" class="wheel-canvas"></canvas>
            </div>

            <button
              type="button"
              class="btn btn-primary"
              id="btn-spin-wheel"
              style="min-width:190px;height:44px;font-size:1.05rem;"
              ${wheel.names.length < 2 || spinning ? 'disabled' : ''}
            >
              ${spinning ? 'Spinning…' : 'Spin Wheel'}
            </button>

            ${
              wheel.lastWinner
                ? `
                <div class="wheel-winner-box ${wheel.highlightWinner ? 'flash' : ''}" id="wheel-winner-box">
                  <div class="field-label" style="color:var(--accent-frost);">Selected Winner</div>
                  <div style="font-family:var(--font-display);font-size:1.65rem;font-weight:700;color:var(--text-silver);margin-top:2px;">
                    ${escapeHtml(wheel.lastWinner)}
                  </div>
                </div>
              `
                : ''
            }
          </section>

          <div class="stack">
            <section class="panel stack">
              <div class="row-between">
                <h2 class="panel-title">Wheel Entries</h2>
                <div class="row" style="gap:6px;">
                  <button type="button" class="btn btn-xs" id="btn-wheel-import-roster" ${activeRosterCount === 0 ? 'disabled' : ''}>
                    Import Active (${activeRosterCount})
                  </button>
                  <button type="button" class="btn btn-xs btn-bone" id="btn-wheel-import-squads" ${arena.teams.length === 0 ? 'disabled' : ''}>
                    Import Squads
                  </button>
                </div>
              </div>

              <div class="row">
                <input
                  type="text"
                  id="wheel-single-input"
                  class="input input-sm"
                  style="flex:1;min-width:150px;"
                  placeholder="Add single name…"
                  maxlength="30"
                />
                <button type="button" class="btn btn-sm" id="btn-wheel-add-single">+ Add</button>
              </div>

              <div class="field">
                <label class="field-label" for="wheel-bulk-input">Bulk Paste</label>
                <textarea
                  id="wheel-bulk-input"
                  class="textarea"
                  style="min-height:70px;"
                  placeholder="One name per line or comma-separated"
                ></textarea>
              </div>
              <div class="row-between">
                <button type="button" class="btn btn-sm" id="btn-wheel-add-bulk">Add All</button>
                ${
                  wheel.names.length > 0
                    ? `<button type="button" class="btn btn-danger btn-xs" id="btn-wheel-clear">Clear Wheel</button>`
                    : ''
                }
              </div>

              <div class="row" style="gap:16px;">
                <label class="toggle-row">
                  <input type="checkbox" id="wheel-remove-winner" ${wheel.removeWinner ? 'checked' : ''} />
                  <span>Remove winner after spin</span>
                </label>
                <label class="toggle-row">
                  <input type="checkbox" id="wheel-highlight-winner" ${wheel.highlightWinner ? 'checked' : ''} />
                  <span>Flash winner</span>
                </label>
              </div>

              ${
                wheel.names.length > 0
                  ? `
                  <div class="tag-list">
                    ${wheel.names
                      .map(
                        (name, idx) => `
                        <span class="name-tag">
                          ${escapeHtml(name)}
                          <button type="button" data-wheel-del="${idx}" aria-label="Remove ${escapeHtml(name)}">×</button>
                        </span>
                      `
                      )
                      .join('')}
                  </div>
                `
                  : `<p class="panel-sub">No entries yet. Import your active roster or add custom names above.</p>`
              }
            </section>

            <section class="panel stack">
              <div class="row-between">
                <h2 class="panel-title">Spin History (${wheel.history.length})</h2>
                ${
                  wheel.history.length > 0
                    ? `<button type="button" class="btn btn-ghost btn-xs" id="btn-wheel-clear-hist">Clear</button>`
                    : ''
                }
              </div>
              ${
                wheel.history.length === 0
                  ? `<p class="panel-sub">Your wheel results will appear here.</p>`
                  : `
                  <div class="stack" style="gap:6px;max-height:200px;overflow-y:auto;">
                    ${wheel.history
                      .map(
                        (h, i) => `
                        <div class="roster-row" style="padding:7px 10px;">
                          <div class="roster-identity">
                            <span class="badge">#${wheel.history.length - i}</span>
                            <span class="roster-name">${escapeHtml(h.name)}</span>
                          </div>
                          <span class="panel-sub" style="font-family:var(--font-mono);font-size:0.72rem;">
                            ${new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      `
                      )
                      .join('')}
                  </div>
                `
              }
            </section>
          </div>
        </div>
      </div>
    `;

    drawWheel(container.querySelector('#cz-wheel-canvas'), wheel.names);
    bindEvents();
  }

  function spin() {
    const state = store.getState();
    const names = [...state.wheel.names];
    if (names.length < 2 || spinning) return;

    spinning = true;
    const btn = container.querySelector('#btn-spin-wheel');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Spinning…';
    }

    const canvas = container.querySelector('#cz-wheel-canvas');
    const slice = (Math.PI * 2) / names.length;
    const winnerIndex = Math.floor(Math.random() * names.length);

    // Pointer sits at top (-PI / 2)
    const pointerAngle = -Math.PI / 2;
    const jitter = (Math.random() - 0.5) * slice * 0.65;
    const targetNormalized = pointerAngle - (winnerIndex + 0.5) * slice + jitter;
    const currentMod = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const targetMod = ((targetNormalized % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const delta = ((targetMod - currentMod + Math.PI * 2) % (Math.PI * 2)) + Math.PI * 2 * (5 + Math.floor(Math.random() * 2));

    const startAngle = angle;
    const duration = 4200;
    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      angle = startAngle + delta * eased;
      drawWheel(canvas, names);

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = null;
        spinning = false;
        const winnerName = names[winnerIndex];
        const latest = store.getState().wheel;
        const nextNames = latest.removeWinner
          ? latest.names.filter((_, idx) => idx !== winnerIndex)
          : [...latest.names];
        const nextHistory = [{ id: makeId('sp'), name: winnerName, at: new Date().toISOString() }, ...latest.history].slice(0, 100);
        store.patch('wheel', {
          names: nextNames,
          lastWinner: winnerName,
          history: nextHistory,
        });
        showToast(`Winner: ${winnerName}!`, 'success');
        render();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  function bindEvents() {
    container.querySelector('#btn-spin-wheel')?.addEventListener('click', spin);

    const addSingle = () => {
      const input = container.querySelector('#wheel-single-input');
      const name = sanitizeName(input.value);
      if (!name) return;
      const names = [...store.getState().wheel.names, name];
      store.patch('wheel', { names });
      input.value = '';
      render();
    };

    container.querySelector('#btn-wheel-add-single')?.addEventListener('click', addSingle);
    container.querySelector('#wheel-single-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addSingle();
      }
    });

    container.querySelector('#btn-wheel-add-bulk')?.addEventListener('click', () => {
      const ta = container.querySelector('#wheel-bulk-input');
      const incoming = parseBulkNames(ta.value);
      if (!incoming.length) return;
      store.patch('wheel', { names: [...store.getState().wheel.names, ...incoming] });
      ta.value = '';
      showToast(`Added ${incoming.length} names to the wheel.`, 'success');
      render();
    });

    container.querySelector('#btn-wheel-import-roster')?.addEventListener('click', () => {
      const activeNames = store.getState().roster.filter((p) => p.active !== false).map((p) => p.name);
      if (!activeNames.length) return;
      store.patch('wheel', { names: activeNames, lastWinner: null });
      showToast(`Imported ${activeNames.length} active clan members.`, 'success');
      render();
    });

    container.querySelector('#btn-wheel-import-squads')?.addEventListener('click', () => {
      const squadNames = store.getState().arena.teams.map((t) => t.name);
      if (!squadNames.length) return;
      store.patch('wheel', { names: squadNames, lastWinner: null });
      showToast(`Imported ${squadNames.length} Arena squads.`, 'success');
      render();
    });

    container.querySelector('#wheel-remove-winner')?.addEventListener('change', (e) => {
      store.patch('wheel', { removeWinner: e.target.checked });
    });

    container.querySelector('#wheel-highlight-winner')?.addEventListener('change', (e) => {
      store.patch('wheel', { highlightWinner: e.target.checked });
    });

    for (const btn of container.querySelectorAll('[data-wheel-del]')) {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.wheelDel);
        const names = store.getState().wheel.names.filter((_, i) => i !== idx);
        store.patch('wheel', { names });
        render();
      });
    }

    container.querySelector('#btn-wheel-clear')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Clear wheel entries?',
        message: 'Removes all names currently loaded on the wheel.',
        confirmLabel: 'Clear Wheel',
        danger: true,
      });
      if (!ok) return;
      store.patch('wheel', { names: [], lastWinner: null });
      render();
    });

    container.querySelector('#btn-wheel-clear-hist')?.addEventListener('click', () => {
      store.patch('wheel', { history: [] });
      render();
    });
  }

  render();

  const onResize = () => {
    drawWheel(container.querySelector('#cz-wheel-canvas'), store.getState().wheel.names);
  };
  window.addEventListener('resize', onResize);

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
  };
}
