import {
  BO_OPTIONS,
  NAME_MAX_LEN,
  NAME_MIN_LEN,
  ROLES,
  ROLE_COLORS,
  SAMPLE_PLAYERS,
  escapeHtml,
  makeId,
  parseBulkNames,
  sanitizeName,
} from '../core/constants.js';
import { getMaxBalancedTeams, getRoleCounts } from '../core/shuffler.js';
import { store } from '../core/store.js';
import { showToast } from '../components/toast.js';
import { confirmDialog } from '../components/modal.js';

export function renderRosterView(container, { navigate }) {
  let filter = 'ALL'; // 'ALL' | 'ACTIVE' | 'AFK' | role
  let search = '';
  let editingId = null;

  function render() {
    const state = store.getState();
    const roster = state.roster;
    const activeCount = roster.filter((p) => p.active !== false).length;
    const afkCount = roster.length - activeCount;
    const roleCounts = getRoleCounts(roster);
    const maxTeams = getMaxBalancedTeams(roster);

    const q = search.trim().toLowerCase();
    const filtered = roster.filter((p) => {
      if (filter === 'ACTIVE' && p.active === false) return false;
      if (filter === 'AFK' && p.active !== false) return false;
      if (ROLES.includes(filter) && p.role !== filter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.role.toLowerCase().includes(q)) return false;
      return true;
    });

    if (editingId && !roster.some((p) => p.id === editingId)) {
      editingId = null;
    }

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Crowzero Clan • Module A</span>
            <h1 class="page-title">Clan Roster</h1>
            <p class="page-desc">Manage active SF Legends members, assign roles, and toggle AFK without deleting anyone.</p>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-bone btn-sm" id="btn-load-sample">Load 10 Sample</button>
            <button type="button" class="btn btn-sm" id="btn-go-arena">Go to Arena →</button>
            ${
              roster.length > 0
                ? `<button type="button" class="btn btn-danger btn-sm" id="btn-clear-roster">Clear All</button>`
                : ''
            }
          </div>
        </div>

        <div class="stat-strip">
          <div class="stat-tile">
            <span class="stat-label">Active / Total</span>
            <span class="stat-value">${activeCount}<span style="font-size:0.95rem;color:var(--text-muted);">/${roster.length}</span></span>
          </div>
          ${ROLES.map(
            (role) => `
              <div class="stat-tile">
                <span class="stat-label">
                  <span class="role-dot" style="background:${ROLE_COLORS[role]}"></span>
                  ${escapeHtml(role)}
                </span>
                <span class="stat-value">${roleCounts[role]}</span>
              </div>
            `
          ).join('')}
          <div class="stat-tile highlight">
            <span class="stat-label">Max 5v5</span>
            <span class="stat-value">${maxTeams}</span>
          </div>
        </div>

        <div class="grid-2">
          <section class="panel stack">
            <div class="panel-header" style="margin-bottom:0;">
              <div>
                <h2 class="panel-title">Add Clan Members</h2>
                <p class="panel-sub">Paste one name per line or comma-separated (${NAME_MIN_LEN}–${NAME_MAX_LEN} chars).</p>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="roster-bulk-input">Member Names</label>
              <textarea
                id="roster-bulk-input"
                class="textarea"
                placeholder="Kuro&#10;Frosty&#10;Vex, Nyx, Zero"
              ></textarea>
            </div>
            <div class="row" style="align-items:flex-end;">
              <div class="field" style="flex:1;min-width:150px;">
                <label class="field-label" for="roster-role-select">SF Legends Role</label>
                <select id="roster-role-select" class="select">
                  ${ROLES.map((r) => `<option value="${r}">${r}</option>`).join('')}
                </select>
              </div>
              <button type="button" class="btn btn-primary" id="btn-add-players">Add Members</button>
            </div>
          </section>

          <section class="panel stack">
            <div class="panel-header" style="margin-bottom:0;">
              <div>
                <h2 class="panel-title">Stage Best-of Formats</h2>
                <p class="panel-sub">Default match formats for Arena Brackets and new Match Up cups.</p>
              </div>
            </div>
            <div class="grid-2" style="gap:12px;">
              ${[
                ['r1', 'Round 1 / Early'],
                ['r2', 'Quarterfinals'],
                ['sf', 'Semifinals'],
                ['finals', 'Finals'],
              ]
                .map(
                  ([key, label]) => `
                  <div class="field">
                    <label class="field-label" for="fmt-${key}">${label}</label>
                    <select id="fmt-${key}" class="select" data-fmt="${key}">
                      ${BO_OPTIONS.map(
                        (opt) =>
                          `<option value="${opt}" ${state.settings.formats[key] === opt ? 'selected' : ''}>${opt}</option>`
                      ).join('')}
                    </select>
                  </div>
                `
                )
                .join('')}
            </div>
          </section>
        </div>

        <section class="panel stack">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">Saved Squad Directory (${roster.length})</h2>
              <p class="panel-sub">Tap Active/AFK to include or exclude members from the next shuffle.</p>
            </div>
            <div class="row">
              ${
                afkCount > 0
                  ? `<button type="button" class="btn btn-xs" id="btn-all-active">Set All Active</button>`
                  : ''
              }
              <input
                type="search"
                id="roster-search"
                class="input input-sm"
                style="width:190px;"
                placeholder="Search member…"
                value="${escapeHtml(search)}"
              />
            </div>
          </div>

          <div class="pill-bar">
            <button type="button" class="pill ${filter === 'ALL' ? 'active' : ''}" data-filter="ALL">All (${roster.length})</button>
            <button type="button" class="pill ${filter === 'ACTIVE' ? 'active' : ''}" data-filter="ACTIVE">Active (${activeCount})</button>
            <button type="button" class="pill ${filter === 'AFK' ? 'active' : ''}" data-filter="AFK">AFK (${afkCount})</button>
            ${ROLES.map(
              (r) => `
              <button type="button" class="pill ${filter === r ? 'active' : ''}" data-filter="${r}">
                <span class="role-dot" style="background:${ROLE_COLORS[r]}"></span>
                ${r} (${roster.filter((p) => p.role === r).length})
              </button>
            `
            ).join('')}
          </div>

          ${
            roster.length === 0
              ? `
              <div class="empty-state">
                <div class="empty-title">No Crowzero members yet</div>
                <p class="empty-desc">Paste your clanmates above, or load a 10-player sample squad to test balanced 5v5 shuffling and brackets right away.</p>
                <button type="button" class="btn btn-primary btn-sm" id="btn-empty-sample">Load 10 Sample Players</button>
              </div>
            `
              : filtered.length === 0
                ? `<div class="empty-state"><div class="empty-title">No matches</div><p class="empty-desc">Try clearing the search box or switching role filters.</p></div>`
                : `
                <div class="roster-list">
                  ${filtered
                    .map((p) => {
                      const isEditing = editingId === p.id;
                      const isActive = p.active !== false;
                      if (isEditing) {
                        return `
                          <div class="roster-row" data-player-id="${p.id}">
                            <div class="row" style="flex:1;min-width:220px;">
                              <input type="text" class="input input-sm" id="edit-name-${p.id}" value="${escapeHtml(p.name)}" maxlength="${NAME_MAX_LEN}" style="flex:1;min-width:130px;" />
                              <select class="select select-sm" id="edit-role-${p.id}" style="width:120px;">
                                ${ROLES.map((r) => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>`).join('')}
                              </select>
                            </div>
                            <div class="roster-actions">
                              <button type="button" class="btn btn-primary btn-xs" data-save-edit="${p.id}">Save</button>
                              <button type="button" class="btn btn-ghost btn-xs" data-cancel-edit="1">Cancel</button>
                            </div>
                          </div>
                        `;
                      }
                      return `
                        <div class="roster-row ${isActive ? '' : 'is-afk'}" data-player-id="${p.id}">
                          <div class="roster-identity">
                            <span class="role-dot" style="background:${ROLE_COLORS[p.role] || '#8f9aa8'}"></span>
                            <span class="roster-name">${escapeHtml(p.name)}</span>
                            <span class="badge" style="color:${ROLE_COLORS[p.role]};">${escapeHtml(p.role)}</span>
                          </div>
                          <div class="roster-actions">
                            <button type="button" class="status-toggle ${isActive ? '' : 'afk'}" data-toggle-active="${p.id}">
                              ${isActive ? 'Active' : 'AFK'}
                            </button>
                            <button type="button" class="btn btn-ghost btn-xs" data-edit="${p.id}">Edit</button>
                            <button type="button" class="btn btn-danger btn-xs" data-remove="${p.id}">Remove</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
          }
        </section>
      </div>
    `;

    bindEvents();
  }

  function loadSampleSquad() {
    const existing = new Set(store.getState().roster.map((p) => p.name.toLowerCase()));
    const toAdd = [];
    for (const sample of SAMPLE_PLAYERS) {
      if (existing.has(sample.name.toLowerCase())) continue;
      toAdd.push({
        id: makeId('pl'),
        name: sample.name,
        role: sample.role,
        active: true,
      });
    }
    if (toAdd.length === 0) {
      showToast('Sample squad members are already in your roster.', 'info');
      return;
    }
    store.update('roster', [...store.getState().roster, ...toAdd]);
    showToast(`Added ${toAdd.length} sample Crowzero players.`, 'success');
    render();
  }

  function bindEvents() {
    container.querySelector('#btn-go-arena')?.addEventListener('click', () => navigate('arena'));
    container.querySelector('#btn-load-sample')?.addEventListener('click', loadSampleSquad);
    container.querySelector('#btn-empty-sample')?.addEventListener('click', loadSampleSquad);

    container.querySelector('#btn-add-players')?.addEventListener('click', () => {
      const ta = container.querySelector('#roster-bulk-input');
      const role = container.querySelector('#roster-role-select').value;
      const names = parseBulkNames(ta.value);
      if (names.length === 0) {
        showToast('Enter at least one player name first.', 'error');
        return;
      }

      const roster = [...store.getState().roster];
      const existing = new Set(roster.map((p) => p.name.toLowerCase()));
      let added = 0;
      let skipped = 0;

      for (const rawName of names) {
        if (rawName.length < NAME_MIN_LEN || rawName.length > NAME_MAX_LEN) {
          skipped += 1;
          continue;
        }
        const key = rawName.toLowerCase();
        if (existing.has(key)) {
          skipped += 1;
          continue;
        }
        existing.add(key);
        roster.push({
          id: makeId('pl'),
          name: rawName,
          role,
          active: true,
        });
        added += 1;
      }

      if (added > 0) {
        store.update('roster', roster);
        ta.value = '';
        showToast(
          `Added ${added} member${added > 1 ? 's' : ''}${skipped ? ` (${skipped} skipped)` : ''}.`,
          'success'
        );
      } else {
        showToast(`No new members added (${skipped} duplicate or invalid).`, 'error');
      }
      render();
    });

    container.querySelector('#btn-clear-roster')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Clear entire roster?',
        message: 'This removes all saved Crowzero members from this device. Consider exporting a JSON backup in Settings first.',
        confirmLabel: 'Clear Roster',
        danger: true,
      });
      if (!ok) return;
      editingId = null;
      store.update('roster', []);
      showToast('Roster cleared.', 'info');
      render();
    });

    container.querySelector('#btn-all-active')?.addEventListener('click', () => {
      const next = store.getState().roster.map((p) => ({ ...p, active: true }));
      store.update('roster', next);
      showToast('All members marked Active.', 'success');
      render();
    });

    for (const sel of container.querySelectorAll('[data-fmt]')) {
      sel.addEventListener('change', () => {
        const key = sel.dataset.fmt;
        const settings = store.getState().settings;
        store.patch('settings', {
          formats: { ...settings.formats, [key]: sel.value },
        });
        showToast(`Stage format updated to ${sel.value}.`, 'info');
      });
    }

    container.querySelector('#roster-search')?.addEventListener('input', (e) => {
      search = e.target.value;
      const caret = e.target.selectionStart;
      render();
      const input = container.querySelector('#roster-search');
      if (input) {
        input.focus();
        input.setSelectionRange(caret, caret);
      }
    });

    for (const btn of container.querySelectorAll('[data-filter]')) {
      btn.addEventListener('click', () => {
        filter = btn.dataset.filter;
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-toggle-active]')) {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleActive;
        const next = store.getState().roster.map((p) =>
          p.id === id ? { ...p, active: p.active === false } : p
        );
        store.update('roster', next);
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-edit]')) {
      btn.addEventListener('click', () => {
        editingId = btn.dataset.edit;
        render();
        container.querySelector(`#edit-name-${editingId}`)?.focus();
      });
    }

    for (const btn of container.querySelectorAll('[data-cancel-edit]')) {
      btn.addEventListener('click', () => {
        editingId = null;
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-save-edit]')) {
      btn.addEventListener('click', () => {
        const id = btn.dataset.saveEdit;
        const name = sanitizeName(container.querySelector(`#edit-name-${id}`).value);
        const role = container.querySelector(`#edit-role-${id}`).value;
        if (name.length < NAME_MIN_LEN || name.length > NAME_MAX_LEN) {
          showToast(`Name must be ${NAME_MIN_LEN}–${NAME_MAX_LEN} characters.`, 'error');
          return;
        }
        const roster = store.getState().roster;
        const dup = roster.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase());
        if (dup) {
          showToast(`"${name}" already exists in the roster.`, 'error');
          return;
        }
        store.update(
          'roster',
          roster.map((p) => (p.id === id ? { ...p, name, role } : p))
        );
        editingId = null;
        showToast(`Updated ${name}.`, 'success');
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-remove]')) {
      btn.addEventListener('click', () => {
        const id = btn.dataset.remove;
        const roster = store.getState().roster;
        const target = roster.find((p) => p.id === id);
        if (editingId === id) editingId = null;
        store.update(
          'roster',
          roster.filter((p) => p.id !== id)
        );
        if (target) showToast(`Removed ${target.name}.`, 'info');
        render();
      });
    }
  }

  render();
}
