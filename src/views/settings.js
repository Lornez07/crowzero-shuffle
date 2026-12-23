import {
  COUNTDOWN_OPTIONS,
  DEFAULT_MAPS,
  escapeHtml,
  sanitizeName,
} from '../core/constants.js';
import {
  createBackupPayload,
  getStorageStats,
  validateBackupPayload,
} from '../core/storage.js';
import { store } from '../core/store.js';
import { confirmDialog } from '../components/modal.js';
import { showToast } from '../components/toast.js';

function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderSettingsView(container) {
  function render() {
    const state = store.getState();
    const { settings, mappool, roster, matchups, history, wheel } = state;
    const stats = getStorageStats();
    const totalBytes = stats.reduce((s, row) => s + row.bytes, 0);
    const excludedSet = new Set(mappool.excluded || []);

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Crowzero Clan • Module E</span>
            <h1 class="page-title">Settings &amp; Backup</h1>
            <p class="page-desc">Configure countdown timing, edit the SF Legends map pool, share JSON backups, and inspect local storage.</p>
          </div>
          <div class="head-actions">
            <span class="badge badge-frost">Total Saved: ${(totalBytes / 1024).toFixed(1)} KB</span>
          </div>
        </div>

        <div class="grid-2">
          <section class="panel stack">
            <h2 class="panel-title">Shuffle Preferences</h2>
            <div class="field">
              <span class="field-label">Default Reveal Countdown</span>
              <div class="segmented" style="width:fit-content;">
                ${COUNTDOWN_OPTIONS.map(
                  (sec) => `
                  <button type="button" class="seg-btn ${settings.countdownSec === sec ? 'active' : ''}" data-set-cd="${sec}">
                    ${sec === 0 ? 'Instant' : `${sec}s`}
                  </button>
                `
                ).join('')}
              </div>
              <p class="panel-sub">Applies to both Arena team shuffles and Match Up bracket generation.</p>
            </div>

            <label class="toggle-row">
              <input type="checkbox" id="set-callsigns" ${settings.useCallsigns ? 'checked' : ''} />
              <span>Use Crowzero callsigns by default (Talon, Shadow, Frost…)</span>
            </label>

            <label class="toggle-row">
              <input type="checkbox" id="set-avoid" ${settings.avoidRepeats ? 'checked' : ''} />
              <span>Avoid repeat teammates when reshuffling</span>
            </label>
          </section>

          <section class="panel stack">
            <h2 class="panel-title">JSON Backup &amp; Restore</h2>
            <p class="panel-sub">Share your Crowzero roster with other officers or back up all tournaments before clearing browser data.</p>
            <div class="row">
              <button type="button" class="btn btn-primary btn-sm" id="btn-export-all">Export All (JSON)</button>
              <button type="button" class="btn btn-bone btn-sm" id="btn-export-roster">Export Roster Only</button>
            </div>
            <hr class="divider" />
            <div class="row" style="align-items:center;">
              <label class="btn btn-sm" for="input-import-file" style="cursor:pointer;">
                Import Backup JSON
              </label>
              <input type="file" id="input-import-file" accept=".json,application/json" class="sr-only" />
              <select id="import-mode" class="select select-sm" style="width:184px;">
                <option value="merge">Merge with current</option>
                <option value="replace">Replace existing</option>
              </select>
            </div>
          </section>
        </div>

        <section class="panel stack">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">Editable SF Legends Map Pool (${mappool.maps.length})</h2>
              <p class="panel-sub">Toggle any map OFF to exclude it from draws, or add custom maps for special clan events.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-default-maps">Reset Default 10</button>
          </div>

          <div class="row">
            <input type="text" id="input-add-map" class="input input-sm" style="max-width:240px;" placeholder="Add custom map name…" maxlength="28" />
            <button type="button" class="btn btn-sm" id="btn-add-map">+ Add Map</button>
          </div>

          <div class="map-grid">
            ${mappool.maps
              .map((map) => {
                const isExcluded = excludedSet.has(map);
                return `
                  <div class="name-tag" style="padding:6px 10px;border-color:${isExcluded ? 'rgba(224,99,110,0.4)' : 'var(--border-steel)'};">
                    <button
                      type="button"
                      data-toggle-exclude="${escapeHtml(map)}"
                      style="color:${isExcluded ? 'var(--accent-crimson)' : 'var(--accent-emerald)'};font-family:var(--font-mono);font-size:0.7rem;font-weight:700;"
                      title="${isExcluded ? 'Enable map' : 'Exclude map'}"
                    >${isExcluded ? 'OFF' : 'ON'}</button>
                    <span style="opacity:${isExcluded ? '0.45' : '1'};text-decoration:${isExcluded ? 'line-through' : 'none'};">${escapeHtml(map)}</span>
                    <button type="button" data-del-map="${escapeHtml(map)}" aria-label="Remove ${escapeHtml(map)}">×</button>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="panel stack">
          <h2 class="panel-title">Local Storage Inspector</h2>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Status</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                ${stats
                  .map(
                    (row) => `
                    <tr>
                      <td class="mono">${escapeHtml(row.key)}</td>
                      <td>
                        <span class="badge ${row.exists ? 'badge-emerald' : ''}">${row.exists ? 'Saved' : 'Empty'}</span>
                      </td>
                      <td class="mono">${row.bytes} B</td>
                    </tr>
                  `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div class="row" style="padding-top:6px;">
            <button type="button" class="btn btn-danger btn-sm" id="btn-reset-roster-only">Clear Roster (${roster.length})</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-reset-history-only">Clear History (${history.length})</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-reset-matchups-only">Clear Match Ups (${matchups.length})</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-reset-wheel-only">Clear Wheel (${wheel.names.length})</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-factory-reset">Factory Reset All</button>
          </div>
        </section>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    for (const btn of container.querySelectorAll('[data-set-cd]')) {
      btn.addEventListener('click', () => {
        store.patch('settings', { countdownSec: Number(btn.dataset.setCd) });
        showToast('Countdown preference saved.', 'success');
        render();
      });
    }

    container.querySelector('#set-callsigns')?.addEventListener('change', (e) => {
      store.patch('settings', { useCallsigns: e.target.checked });
    });

    container.querySelector('#set-avoid')?.addEventListener('change', (e) => {
      store.patch('settings', { avoidRepeats: e.target.checked });
    });

    const stamp = new Date().toISOString().slice(0, 10);

    container.querySelector('#btn-export-all')?.addEventListener('click', () => {
      const payload = createBackupPayload(store.getState(), 'all');
      downloadJson(payload, `crowzero-backup-${stamp}.json`);
      showToast('Full JSON backup downloaded.', 'success');
    });

    container.querySelector('#btn-export-roster')?.addEventListener('click', () => {
      const payload = createBackupPayload(store.getState(), 'roster');
      downloadJson(payload, `crowzero-roster-${stamp}.json`);
      showToast('Roster JSON backup downloaded.', 'success');
    });

    container.querySelector('#input-import-file')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const mode = container.querySelector('#import-mode').value;
      try {
        const text = await file.text();
        const res = validateBackupPayload(text);
        if (!res.ok) {
          showToast(res.error, 'error', 4000);
          return;
        }
        const summary = Object.entries(res.counts)
          .map(([k, v]) => `${v} ${k}`)
          .join(', ');
        const ok = await confirmDialog({
          title: `Import backup (${mode})?`,
          message: `Found: ${summary || 'settings data'}. Proceed to ${mode} with your current device data?`,
          confirmLabel: 'Import Now',
        });
        if (!ok) return;
        store.applyBackup(res.data, mode);
        showToast('Backup imported successfully!', 'success');
        render();
      } catch (err) {
        showToast(`Failed to read file: ${err.message}`, 'error');
      } finally {
        e.target.value = '';
      }
    });

    const addMap = () => {
      const input = container.querySelector('#input-add-map');
      const name = sanitizeName(input.value);
      if (!name) return;
      const pool = store.getState().mappool;
      if (pool.maps.some((m) => m.toLowerCase() === name.toLowerCase())) {
        showToast('Map already exists in the pool.', 'error');
        return;
      }
      store.update('mappool', { ...pool, maps: [...pool.maps, name] });
      input.value = '';
      showToast(`Added map "${name}".`, 'success');
      render();
    };

    container.querySelector('#btn-add-map')?.addEventListener('click', addMap);
    container.querySelector('#input-add-map')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addMap();
      }
    });

    container.querySelector('#btn-reset-default-maps')?.addEventListener('click', () => {
      store.update('mappool', { maps: [...DEFAULT_MAPS], used: [], excluded: [] });
      showToast('Restored default 10 SF Legends maps.', 'success');
      render();
    });

    for (const btn of container.querySelectorAll('[data-toggle-exclude]')) {
      btn.addEventListener('click', () => {
        const map = btn.dataset.toggleExclude;
        const pool = store.getState().mappool;
        const excluded = new Set(pool.excluded || []);
        if (excluded.has(map)) excluded.delete(map);
        else excluded.add(map);
        store.update('mappool', { ...pool, excluded: Array.from(excluded) });
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-del-map]')) {
      btn.addEventListener('click', () => {
        const map = btn.dataset.delMap;
        const pool = store.getState().mappool;
        if (pool.maps.length <= 1) {
          showToast('Keep at least 1 map in the pool.', 'error');
          return;
        }
        store.update('mappool', {
          maps: pool.maps.filter((m) => m !== map),
          used: (pool.used || []).filter((m) => m !== map),
          excluded: (pool.excluded || []).filter((m) => m !== map),
        });
        render();
      });
    }

    container.querySelector('#btn-reset-roster-only')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: 'Clear Roster?', message: 'Deletes all clan members.', confirmLabel: 'Clear', danger: true }))) return;
      store.update('roster', []);
      showToast('Roster cleared.', 'info');
      render();
    });
    container.querySelector('#btn-reset-history-only')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: 'Clear Shuffle History?', message: 'Deletes all saved past lineups.', confirmLabel: 'Clear', danger: true }))) return;
      store.update('history', []);
      showToast('History cleared.', 'info');
      render();
    });
    container.querySelector('#btn-reset-matchups-only')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: 'Clear Match Up Cups?', message: 'Deletes all saved tournaments.', confirmLabel: 'Clear', danger: true }))) return;
      store.update('matchups', []);
      showToast('Match Ups cleared.', 'info');
      render();
    });
    container.querySelector('#btn-reset-wheel-only')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: 'Clear Wheel Data?', message: 'Deletes wheel entries and spin history.', confirmLabel: 'Clear', danger: true }))) return;
      store.update('wheel', { names: [], removeWinner: false, highlightWinner: true, history: [], lastWinner: null });
      showToast('Wheel cleared.', 'info');
      render();
    });
    container.querySelector('#btn-factory-reset')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: 'Factory Reset All Data?', message: 'Removes roster, Arena squads, brackets, history, Match Ups, wheel, and custom maps from this device.', confirmLabel: 'Reset Everything', danger: true }))) return;
      store.resetAll();
      showToast('All Crowzero data reset.', 'info');
      render();
    });
  }

  render();
}
