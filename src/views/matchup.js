import {
  BO_OPTIONS,
  escapeHtml,
  makeId,
  parseBulkNames,
  sanitizeName,
} from '../core/constants.js';
import {
  buildBracketPreview,
  computeStandings,
  generateBracket,
  setMatchResult,
} from '../core/bracket.js';
import { assignStageMaps } from '../core/maps.js';
import { copyToClipboard, formatDateStamp, formatMatchupText } from '../core/share.js';
import { store } from '../core/store.js';
import { runCountdown } from '../components/countdown.js';
import { confirmDialog } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export function renderMatchupView(container) {
  let screen = 'list'; // 'list' | 'create' | 'detail'
  let activeCupId = null;
  let detailTab = 'bracket'; // 'bracket' | 'matches' | 'standings' | 'maps'

  // Draft state for New Cup Builder
  const initFormats = { ...store.getState().settings.formats };
  let draft = {
    name: '',
    formats: initFormats,
    teams: [],
  };

  function getActiveCup() {
    return store.getState().matchups.find((c) => c.id === activeCupId) || null;
  }

  function updateCup(cupId, updater) {
    const next = store.getState().matchups.map((c) => (c.id === cupId ? updater(c) : c));
    store.update('matchups', next);
  }

  function renderList() {
    const cups = store.getState().matchups;
    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Crowzero Clan</span>
            <h1 class="page-title">Match Up Cups</h1>
            <p class="page-desc">Save multiple clan tournaments with custom team names, Challonge-style seeding, match scores, and standings.</p>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btn-new-cup">+ New Cup</button>
          </div>
        </div>

        ${
          cups.length === 0
            ? `
            <div class="empty-state">
              <div class="empty-title">No saved Match Up cups yet</div>
              <p class="empty-desc">Create a weekend scrim bracket, pull squads directly from the Arena, or enter custom clan team names.</p>
              <button type="button" class="btn btn-primary btn-sm" id="btn-empty-new-cup">Create First Cup</button>
            </div>
          `
            : `
            <div class="stack" style="gap:10px;">
              ${cups
                .map((cup) => {
                  const done = Boolean(cup.bracket?.championId);
                  const champ = done ? cup.teams.find((t) => t.id === cup.bracket.championId) : null;
                  return `
                    <div class="cup-card">
                      <div>
                        <div class="row" style="gap:8px;">
                          <strong style="font-family:var(--font-ui);font-size:1.15rem;">${escapeHtml(cup.name)}</strong>
                          <span class="badge ${done ? 'badge-gold' : 'badge-emerald'}">${done ? 'COMPLETED' : 'LIVE'}</span>
                        </div>
                        <div class="panel-sub" style="margin-top:3px;">
                          ${cup.teams.length} teams • ${cup.bracket?.slots || 0}-slot • ${formatDateStamp(cup.createdAt)}${champ ? ` • Champion: ${escapeHtml(champ.name)}` : ''}
                        </div>
                      </div>
                      <div class="row">
                        <button type="button" class="btn btn-sm" data-open-cup="${cup.id}">Open</button>
                        <button type="button" class="btn btn-danger btn-xs" data-del-cup="${cup.id}">Delete</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
        }
      </div>
    `;

    container.querySelector('#btn-new-cup')?.addEventListener('click', () => {
      draft = {
        name: '',
        formats: { ...store.getState().settings.formats },
        teams: [],
      };
      screen = 'create';
      render();
    });
    container.querySelector('#btn-empty-new-cup')?.addEventListener('click', () => {
      draft = {
        name: '',
        formats: { ...store.getState().settings.formats },
        teams: [],
      };
      screen = 'create';
      render();
    });

    for (const btn of container.querySelectorAll('[data-open-cup]')) {
      btn.addEventListener('click', () => {
        activeCupId = btn.dataset.openCup;
        detailTab = 'bracket';
        screen = 'detail';
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-del-cup]')) {
      btn.addEventListener('click', async () => {
        const cup = store.getState().matchups.find((c) => c.id === btn.dataset.delCup);
        const ok = await confirmDialog({
          title: 'Delete tournament?',
          message: `Remove "${cup?.name || 'this cup'}" permanently from this device?`,
          confirmLabel: 'Delete Cup',
          danger: true,
        });
        if (!ok) return;
        store.update(
          'matchups',
          store.getState().matchups.filter((c) => c.id !== btn.dataset.delCup)
        );
        showToast('Tournament deleted.', 'info');
        render();
      });
    }
  }

  function renderCreate() {
    const preview = buildBracketPreview(draft.teams.length, draft.formats);
    const arenaTeams = store.getState().arena.teams;

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Match Up Builder</span>
            <h1 class="page-title">Create New Cup</h1>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-back-list">← All Cups</button>
          </div>
        </div>

        <div class="grid-2">
          <section class="panel stack">
            <div class="field">
              <label class="field-label" for="cup-name">Tournament Name</label>
              <input type="text" id="cup-name" class="input" placeholder="Crowzero Weekend Scrim" value="${escapeHtml(draft.name)}" maxlength="48" />
            </div>

            <div class="grid-2" style="gap:10px;">
              ${[
                ['r1', 'Round 1'],
                ['r2', 'Quarterfinals'],
                ['sf', 'Semifinals'],
                ['finals', 'Finals'],
              ]
                .map(
                  ([key, label]) => `
                  <div class="field">
                    <label class="field-label" for="cup-fmt-${key}">${label}</label>
                    <select id="cup-fmt-${key}" class="select select-sm" data-cup-fmt="${key}">
                      ${BO_OPTIONS.map(
                        (opt) =>
                          `<option value="${opt}" ${draft.formats[key] === opt ? 'selected' : ''}>${opt}</option>`
                      ).join('')}
                    </select>
                  </div>
                `
                )
                .join('')}
            </div>

            <div class="row-between">
              <span class="field-label">Add Teams (${draft.teams.length})</span>
              ${
                arenaTeams.length >= 2
                  ? `<button type="button" class="btn btn-gold btn-xs" id="btn-pull-arena">Pull Arena Squads (${arenaTeams.length})</button>`
                  : ''
              }
            </div>

            <div class="row">
              <input type="text" id="cup-team-single" class="input input-sm" style="flex:1;min-width:140px;" placeholder="Single team name…" maxlength="32" />
              <button type="button" class="btn btn-sm" id="btn-cup-add-single">+ Add</button>
            </div>

            <div class="field">
              <textarea id="cup-team-bulk" class="textarea" style="min-height:76px;" placeholder="Bulk add teams (one per line or comma-separated)"></textarea>
            </div>
            <div class="row-between">
              <button type="button" class="btn btn-sm" id="btn-cup-add-bulk">Add All Teams</button>
              ${
                draft.teams.length > 0
                  ? `<button type="button" class="btn btn-danger btn-xs" id="btn-cup-clear-teams">Clear Teams</button>`
                  : ''
              }
            </div>

            ${
              draft.teams.length > 0
                ? `
                <div class="tag-list">
                  ${draft.teams
                    .map(
                      (t, i) => `
                      <span class="name-tag">
                        <span style="color:var(--accent-violet);font-family:var(--font-mono);font-size:0.72rem;">#${i + 1}</span>
                        ${escapeHtml(t)}
                        <button type="button" data-cup-del-team="${i}" aria-label="Remove ${escapeHtml(t)}">×</button>
                      </span>
                    `
                    )
                    .join('')}
                </div>
              `
                : ''
            }
          </section>

          <section class="panel stack">
            <h2 class="panel-title">Bracket Preview</h2>
            <div class="stat-strip" style="grid-template-columns:repeat(3,minmax(0,1fr));">
              <div class="stat-tile">
                <span class="stat-label">Teams</span>
                <span class="stat-value">${preview.teams}</span>
              </div>
              <div class="stat-tile">
                <span class="stat-label">Slots</span>
                <span class="stat-value">${preview.slots}</span>
              </div>
              <div class="stat-tile highlight">
                <span class="stat-label">BYEs</span>
                <span class="stat-value">${preview.byes}</span>
              </div>
            </div>

            ${
              preview.stages.length > 0
                ? `
                <div class="stack" style="gap:8px;">
                  ${preview.stages
                    .map(
                      (st) => `
                      <div class="roster-row" style="padding:8px 12px;">
                        <span style="font-weight:600;">${escapeHtml(st.label)}</span>
                        <span class="badge badge-violet">${st.format} • ${st.matchCount} match${st.matchCount > 1 ? 'es' : ''}</span>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              `
                : `<p class="panel-sub">Add at least 2 teams to preview rounds, BYEs, and formats.</p>`
            }

            <div style="margin-top:auto;padding-top:10px;">
              <button type="button" class="btn btn-primary" style="width:100%;" id="btn-create-cup" ${draft.teams.length < 2 ? 'disabled' : ''}>
                Generate Tournament
              </button>
              <p class="panel-sub" style="margin-top:8px;text-align:center;">
                Uses your countdown setting (${store.getState().settings.countdownSec === 0 ? 'Instant' : `${store.getState().settings.countdownSec}s`}).
              </p>
            </div>
          </section>
        </div>
      </div>
    `;

    container.querySelector('#btn-back-list')?.addEventListener('click', () => {
      screen = 'list';
      render();
    });

    container.querySelector('#cup-name')?.addEventListener('input', (e) => {
      draft.name = e.target.value;
    });

    for (const sel of container.querySelectorAll('[data-cup-fmt]')) {
      sel.addEventListener('change', () => {
        draft.formats[sel.dataset.cupFmt] = sel.value;
        render();
      });
    }

    container.querySelector('#btn-pull-arena')?.addEventListener('click', () => {
      draft.teams = arenaTeams.map((t) => t.name);
      showToast(`Pulled ${draft.teams.length} Arena squads.`, 'success');
      render();
    });

    const addSingle = () => {
      const input = container.querySelector('#cup-team-single');
      const name = sanitizeName(input.value);
      if (!name) return;
      if (draft.teams.some((t) => t.toLowerCase() === name.toLowerCase())) {
        showToast('Duplicate team name skipped.', 'error');
        return;
      }
      draft.teams.push(name);
      input.value = '';
      render();
    };

    container.querySelector('#btn-cup-add-single')?.addEventListener('click', addSingle);
    container.querySelector('#cup-team-single')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addSingle();
      }
    });

    container.querySelector('#btn-cup-add-bulk')?.addEventListener('click', () => {
      const ta = container.querySelector('#cup-team-bulk');
      const existing = new Set(draft.teams.map((t) => t.toLowerCase()));
      let added = 0;
      for (const name of parseBulkNames(ta.value)) {
        const key = name.toLowerCase();
        if (existing.has(key)) continue;
        existing.add(key);
        draft.teams.push(name);
        added += 1;
      }
      ta.value = '';
      if (added) showToast(`Added ${added} team${added > 1 ? 's' : ''}.`, 'success');
      render();
    });

    container.querySelector('#btn-cup-clear-teams')?.addEventListener('click', () => {
      draft.teams = [];
      render();
    });

    for (const btn of container.querySelectorAll('[data-cup-del-team]')) {
      btn.addEventListener('click', () => {
        draft.teams.splice(Number(btn.dataset.cupDelTeam), 1);
        render();
      });
    }

    container.querySelector('#btn-create-cup')?.addEventListener('click', async () => {
      if (draft.teams.length < 2) return;
      const cupName = sanitizeName(draft.name) || `Crowzero Cup #${store.getState().matchups.length + 1}`;
      const proceed = await runCountdown(store.getState().settings.countdownSec, 'GENERATING BRACKET');
      if (!proceed) return;

      const teams = draft.teams.map((name, idx) => ({ id: `ct_${idx + 1}_${makeId('t')}`, name }));
      const bracket = generateBracket(teams, draft.formats);
      const { schedule, mappool } = assignStageMaps(bracket, store.getState().mappool);
      store.update('mappool', mappool);

      const newCup = {
        id: makeId('cup'),
        name: cupName,
        createdAt: new Date().toISOString(),
        formats: { ...draft.formats },
        teams,
        bracket,
        schedule,
      };

      store.update('matchups', [newCup, ...store.getState().matchups]);
      activeCupId = newCup.id;
      detailTab = 'bracket';
      screen = 'detail';
      showToast(`${cupName} is live!`, 'success');
      render();
    });
  }

  function renderDetail() {
    const cup = getActiveCup();
    if (!cup) {
      screen = 'list';
      renderList();
      return;
    }

    const standings = computeStandings(cup.teams, cup.bracket);
    const champ = cup.bracket?.championId
      ? cup.teams.find((t) => t.id === cup.bracket.championId)
      : null;

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">
              ${champ ? 'COMPLETED CUP' : 'LIVE TOURNAMENT'} • ${cup.teams.length} TEAMS
            </span>
            <h1 class="page-title">${escapeHtml(cup.name)}</h1>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-detail-back">← All Cups</button>
            <button type="button" class="btn btn-sm" id="btn-copy-cup">Copy Summary</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-detail-delete">Delete</button>
          </div>
        </div>

        <div class="segmented" role="tablist">
          ${[
            ['bracket', 'Bracket'],
            ['matches', 'Matches'],
            ['standings', 'Standings'],
            ['maps', 'Maps'],
          ]
            .map(
              ([id, label]) => `
              <button type="button" class="seg-btn ${detailTab === id ? 'active' : ''}" data-dtab="${id}">${label}</button>
            `
            )
            .join('')}
        </div>

        ${
          detailTab === 'bracket'
            ? `
            <section class="panel stack">
              <div class="bracket-scroll">
                <div class="bracket-grid">
                  ${cup.bracket.rounds
                    .map(
                      (round) => `
                      <div class="bracket-round">
                        <div class="bracket-round-head">
                          <span class="bracket-round-title">${escapeHtml(round.label)}</span>
                          <span class="badge">${round.format}</span>
                        </div>
                        <div class="bracket-matches">
                          ${round.matches
                            .map((m) => {
                              const canPick = Boolean(m.slotA && m.slotB && !m.isBye);
                              const winA = m.winnerId && m.slotA?.id === m.winnerId;
                              const winB = m.winnerId && m.slotB?.id === m.winnerId;
                              return `
                                <div class="match-card ${m.isBye ? 'is-bye' : ''}">
                                  <button type="button" class="match-slot ${winA ? 'winner' : ''}" ${canPick ? `data-cup-win="${round.roundIndex}|${m.matchIndex}|${m.slotA.id}"` : 'disabled'}>
                                    <span>${escapeHtml(m.slotA ? m.slotA.name : m.isBye ? 'BYE' : 'TBD')}</span>
                                    <span class="match-score">${m.scoreA !== null ? m.scoreA : m.isBye && m.slotA ? 'BYE' : '-'}</span>
                                  </button>
                                  <button type="button" class="match-slot ${winB ? 'winner' : ''}" ${canPick ? `data-cup-win="${round.roundIndex}|${m.matchIndex}|${m.slotB.id}"` : 'disabled'}>
                                    <span>${escapeHtml(m.slotB ? m.slotB.name : m.isBye ? 'BYE' : 'TBD')}</span>
                                    <span class="match-score">${m.scoreB !== null ? m.scoreB : m.isBye && m.slotB ? 'BYE' : '-'}</span>
                                  </button>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              </div>
              ${
                champ
                  ? `
                  <div class="champion-banner">
                    <img src="./assets/CROWZERO-LOGO.png" alt="Crowzero clan crest" class="champion-logo" />
                    <div>
                      <div class="champion-title">${escapeHtml(cup.name)} Champion</div>
                      <div class="champion-name">${escapeHtml(champ.name)}</div>
                    </div>
                  </div>
                `
                  : ''
              }
            </section>
          `
            : detailTab === 'matches'
              ? `
              <section class="panel stack">
                ${cup.bracket.rounds
                  .map(
                    (round) => `
                    <div class="stack" style="gap:8px;">
                      <div class="row-between">
                        <h3 class="bracket-round-title">${escapeHtml(round.label)}</h3>
                        <span class="badge">${round.format} • FT${round.winTarget}</span>
                      </div>
                      ${round.matches
                        .map((m) => {
                          if (m.isBye) {
                            return `<div class="roster-row" style="opacity:0.6;"><span>${escapeHtml(m.slotA?.name || m.slotB?.name || 'TBD')} — <strong>BYE auto-advance</strong></span></div>`;
                          }
                          if (!m.slotA || !m.slotB) {
                            return `<div class="roster-row" style="opacity:0.55;"><span>${escapeHtml(m.slotA?.name || 'TBD')} vs ${escapeHtml(m.slotB?.name || 'TBD')}</span><span class="badge">Waiting</span></div>`;
                          }
                          return `
                            <div class="roster-row" data-match-row="${round.roundIndex}|${m.matchIndex}">
                              <div class="row" style="flex:1;min-width:220px;gap:8px;">
                                <span style="font-weight:600;flex:1;min-width:80px;">${escapeHtml(m.slotA.name)}</span>
                                <input type="number" min="0" max="9" class="input input-sm" style="width:62px;text-align:center;" id="scA-${round.roundIndex}-${m.matchIndex}" value="${m.scoreA ?? 0}" aria-label="${escapeHtml(m.slotA.name)} score" />
                                <span class="panel-sub">:</span>
                                <input type="number" min="0" max="9" class="input input-sm" style="width:62px;text-align:center;" id="scB-${round.roundIndex}-${m.matchIndex}" value="${m.scoreB ?? 0}" aria-label="${escapeHtml(m.slotB.name)} score" />
                                <span style="font-weight:600;flex:1;min-width:80px;text-align:right;">${escapeHtml(m.slotB.name)}</span>
                              </div>
                              <button type="button" class="btn btn-primary btn-xs" data-save-score="${round.roundIndex}|${m.matchIndex}">Save</button>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>
                  `
                  )
                  .join('')}
              </section>
            `
              : detailTab === 'standings'
                ? `
                <section class="panel table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Team</th>
                        <th>W - L</th>
                        <th>Maps</th>
                        <th>Diff</th>
                        <th>Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${standings
                        .map(
                          (row) => `
                          <tr>
                            <td class="mono"><strong>${row.rankLabel}</strong></td>
                            <td>
                              <strong>${escapeHtml(row.name)}</strong>
                              ${row.isChampion ? ` <span class="badge badge-gold">CHAMP</span>` : ''}
                            </td>
                            <td class="mono">${row.wins} - ${row.losses}</td>
                            <td class="mono">${row.mapsWon} : ${row.mapsLost}</td>
                            <td class="mono" style="color:${row.mapDiff > 0 ? 'var(--accent-emerald)' : row.mapDiff < 0 ? 'var(--accent-crimson)' : 'var(--text-muted)'};">${row.mapDiff > 0 ? `+${row.mapDiff}` : row.mapDiff}</td>
                            <td class="mono"><strong>${row.points}</strong></td>
                          </tr>
                        `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </section>
              `
                : `
                <section class="panel stack">
                  <div class="row-between">
                    <h2 class="panel-title">Stage Map Schedule</h2>
                    <button type="button" class="btn btn-sm" id="btn-cup-redraw-maps">Redraw Maps</button>
                  </div>
                  ${(cup.schedule || [])
                    .map(
                      (s) => `
                      <div class="roster-row">
                        <div>
                          <strong>${escapeHtml(s.label)}</strong>
                          <span class="badge" style="margin-left:6px;">${escapeHtml(s.format)}</span>
                        </div>
                        <div class="row" style="gap:6px;">
                          ${s.maps.map((m, idx) => `<span class="badge badge-violet">G${idx + 1}: ${escapeHtml(m)}</span>`).join('')}
                        </div>
                      </div>
                    `
                    )
                    .join('')}
                </section>
              `
        }
      </div>
    `;

    container.querySelector('#btn-detail-back')?.addEventListener('click', () => {
      screen = 'list';
      render();
    });

    container.querySelector('#btn-copy-cup')?.addEventListener('click', async () => {
      const ok = await copyToClipboard(formatMatchupText(cup, standings));
      showToast(ok ? 'Cup summary copied!' : 'Copy failed.', ok ? 'success' : 'error');
    });

    container.querySelector('#btn-detail-delete')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete tournament?',
        message: `Remove "${cup.name}" permanently?`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!ok) return;
      store.update(
        'matchups',
        store.getState().matchups.filter((c) => c.id !== cup.id)
      );
      screen = 'list';
      render();
    });

    for (const btn of container.querySelectorAll('[data-dtab]')) {
      btn.addEventListener('click', () => {
        detailTab = btn.dataset.dtab;
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-cup-win]')) {
      btn.addEventListener('click', () => {
        const [rStr, mStr, wId] = btn.dataset.cupWin.split('|');
        const r = Number(rStr);
        const m = Number(mStr);
        updateCup(cup.id, (c) => {
          const cur = c.bracket.rounds[r].matches[m];
          const nextWinner = cur.winnerId === wId ? null : wId;
          return {
            ...c,
            bracket: setMatchResult(c.bracket, r, m, { winnerId: nextWinner }),
          };
        });
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-save-score]')) {
      btn.addEventListener('click', () => {
        const [rStr, mStr] = btn.dataset.saveScore.split('|');
        const r = Number(rStr);
        const m = Number(mStr);
        const sA = Math.max(0, Number(container.querySelector(`#scA-${r}-${m}`).value) || 0);
        const sB = Math.max(0, Number(container.querySelector(`#scB-${r}-${m}`).value) || 0);
        const match = cup.bracket.rounds[r].matches[m];
        const winnerId = sA > sB ? match.slotA.id : sB > sA ? match.slotB.id : null;
        if (sA === sB && sA > 0) {
          showToast('Scores are tied—enter a winning score to advance a team.', 'error');
          return;
        }
        updateCup(cup.id, (c) => ({
          ...c,
          bracket: setMatchResult(c.bracket, r, m, { winnerId, scoreA: sA, scoreB: sB }),
        }));
        showToast('Match score saved.', 'success');
        render();
      });
    }

    container.querySelector('#btn-cup-redraw-maps')?.addEventListener('click', () => {
      const { schedule, mappool } = assignStageMaps(cup.bracket, store.getState().mappool);
      store.update('mappool', mappool);
      updateCup(cup.id, (c) => ({ ...c, schedule }));
      showToast('Stage maps redrawn.', 'info');
      render();
    });
  }

  function render() {
    if (screen === 'create') renderCreate();
    else if (screen === 'detail') renderDetail();
    else renderList();
  }

  render();
}
