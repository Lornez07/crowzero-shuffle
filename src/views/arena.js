import {
  COUNTDOWN_OPTIONS,
  ROLE_COLORS,
  ROLE_SHORT,
  escapeHtml,
  makeId,
} from '../core/constants.js';
import {
  getMaxBalancedTeams,
  shuffleBalanced5v5,
  shuffleQuickRandom,
} from '../core/shuffler.js';
import { generateBracket, setMatchResult } from '../core/bracket.js';
import { assignStageMaps, getActivePool } from '../core/maps.js';
import {
  cardFileName,
  copyImageToClipboard,
  copyToClipboard,
  downloadBlob,
  exportTeamCardPNG,
  formatDateStamp,
  formatTeamsText,
  renderMapCardBlob,
  renderTeamCardBlob,
} from '../core/share.js';
import { store } from '../core/store.js';
import { runCountdown } from '../components/countdown.js';
import { confirmDialog } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export function renderArenaView(container, { navigate }) {
  let showHistory = false;

  /**
   * Renders a share card to a PNG blob and copies it to the clipboard as an image.
   * Falls back to downloading the PNG when the browser cannot write images to the clipboard.
   */
  async function copyCardImage(btn, { buildBlob, fileName, okMessage }) {
    if (!btn || btn.disabled) return;
    const originalLabel = btn.textContent.trim();
    btn.disabled = true;
    btn.textContent = 'Rendering…';
    try {
      const blob = await buildBlob();
      const copied = await copyImageToClipboard(blob);
      if (copied) {
        showToast(okMessage, 'success');
      } else {
        downloadBlob(blob, fileName);
        showToast('Image clipboard is not supported here — PNG downloaded instead.', 'info', 4500);
      }
    } catch (err) {
      showToast(`Image copy failed: ${err.message}`, 'error', 4000);
    } finally {
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  }

  function renderBracketHTML(bracket, teams) {
    if (!bracket) return '';
    const champion = bracket.championId
      ? teams.find((t) => t.id === bracket.championId) ||
        bracket.rounds[bracket.rounds.length - 1]?.matches?.[0]?.slotA
      : null;
    const champTeam = teams.find((t) => t.id === bracket.championId);

    return `
      <div class="bracket-scroll">
        <div class="bracket-grid">
          ${bracket.rounds
            .map(
              (round) => `
              <div class="bracket-round">
                <div class="bracket-round-head">
                  <span class="bracket-round-title">${escapeHtml(round.label)}</span>
                  <span class="badge">${round.format} • FT${round.winTarget}</span>
                </div>
                <div class="bracket-matches">
                  ${round.matches
                    .map((match) => {
                      const nameA = match.slotA ? match.slotA.name : match.isBye ? 'BYE' : 'TBD';
                      const nameB = match.slotB ? match.slotB.name : match.isBye ? 'BYE' : 'TBD';
                      const canPick = Boolean(match.slotA && match.slotB && !match.isBye);
                      const winA = match.winnerId && match.slotA?.id === match.winnerId;
                      const winB = match.winnerId && match.slotB?.id === match.winnerId;
                      return `
                        <div class="match-card ${match.isBye ? 'is-bye' : ''}">
                          <button
                            type="button"
                            class="match-slot ${winA ? 'winner' : ''}"
                            ${canPick ? `data-pick-winner="${round.roundIndex}|${match.matchIndex}|${match.slotA.id}"` : 'disabled'}
                          >
                            <span>${escapeHtml(nameA)}</span>
                            <span class="match-score">${match.scoreA !== null ? match.scoreA : match.isBye && match.slotA ? 'BYE' : '-'}</span>
                          </button>
                          <button
                            type="button"
                            class="match-slot ${winB ? 'winner' : ''}"
                            ${canPick ? `data-pick-winner="${round.roundIndex}|${match.matchIndex}|${match.slotB.id}"` : 'disabled'}
                          >
                            <span>${escapeHtml(nameB)}</span>
                            <span class="match-score">${match.scoreB !== null ? match.scoreB : match.isBye && match.slotB ? 'BYE' : '-'}</span>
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
        bracket.championId && (champTeam || champion)
          ? `
          <div class="champion-banner">
            <img src="./assets/CROWZERO-LOGO.png" alt="Crowzero clan crest" class="champion-logo" />
            <div>
              <div class="champion-title">Crowzero Arena Champion</div>
              <div class="champion-name">${escapeHtml((champTeam || champion).name)}</div>
              ${
                champTeam?.members?.length
                  ? `<div class="panel-sub" style="margin-top:4px;">${champTeam.members.map((m) => escapeHtml(m.name)).join(' • ')}</div>`
                  : ''
              }
            </div>
          </div>
        `
          : ''
      }
    `;
  }

  function render() {
    const state = store.getState();
    const { roster, arena, settings, mappool, history } = state;
    const activePlayers = roster.filter((p) => p.active !== false);
    const maxBalanced = getMaxBalancedTeams(roster);
    const hasTeams = arena.teams.length > 0;
    const hasBracket = Boolean(arena.bracket);
    const hasMaps = arena.schedule.length > 0;
    const activeMaps = getActivePool(mappool);
    const usedSet = new Set(mappool.used || []);
    const excludedSet = new Set(mappool.excluded || []);
    const remainingMaps = activeMaps.filter((m) => !usedSet.has(m)).length;

    container.innerHTML = `
      <div class="stack">
        <div class="page-head">
          <div class="page-title-group">
            <span class="page-eyebrow">Crowzero Clan</span>
            <h1 class="page-title">Shuffle Arena</h1>
            <p class="page-desc">Shuffle balanced 5v5 or flexible random squads, run brackets, rotate SF Legends maps, and share lineups.</p>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-sm" id="btn-toggle-history">
              History (${history.length})
            </button>
            ${
              hasTeams
                ? `<button type="button" class="btn btn-danger btn-sm" id="btn-reset-arena">Reset Arena</button>`
                : ''
            }
          </div>
        </div>

        <div class="stepper">
          <div class="step-card ${hasTeams ? 'done' : 'active'}">
            <span class="step-num">${hasTeams ? '✓' : '1'}</span>
            <div class="step-meta">
              <span class="step-title">Shuffle Squads</span>
              <span class="step-desc">${hasTeams ? `${arena.teams.length} squads ready` : `${activePlayers.length} active players`}</span>
            </div>
          </div>
          <div class="step-card ${hasBracket ? 'done' : hasTeams ? 'active' : ''}">
            <span class="step-num">${hasBracket ? '✓' : '2'}</span>
            <div class="step-meta">
              <span class="step-title">Bracket</span>
              <span class="step-desc">${hasBracket ? `${arena.bracket.slots}-slot • ${arena.bracket.byes} BYE` : 'Elimination tree'}</span>
            </div>
          </div>
          <div class="step-card ${hasMaps ? 'done' : hasBracket ? 'active' : ''}">
            <span class="step-num">${hasMaps ? '✓' : '3'}</span>
            <div class="step-meta">
              <span class="step-title">Map Pool</span>
              <span class="step-desc">${remainingMaps}/${activeMaps.length} maps left</span>
            </div>
          </div>
        </div>

        <!-- Step 1: Shuffle Controls -->
        <section class="panel stack">
          <div class="row-between">
            <div class="segmented" role="tablist" aria-label="Shuffle mode">
              <button type="button" class="seg-btn ${arena.mode === 'balanced' ? 'active' : ''}" data-mode="balanced">
                Role-Balanced 5v5
              </button>
              <button type="button" class="seg-btn ${arena.mode === 'random' ? 'active' : ''}" data-mode="random">
                Quick Random
              </button>
            </div>

            <div class="row">
              <span class="field-label" style="margin:0;">Countdown</span>
              <div class="segmented" role="group" aria-label="Countdown timer">
                ${COUNTDOWN_OPTIONS.map(
                  (sec) => `
                  <button type="button" class="seg-btn ${settings.countdownSec === sec ? 'active' : ''}" data-cd="${sec}">
                    ${sec === 0 ? 'Instant' : `${sec}s`}
                  </button>
                `
                ).join('')}
              </div>
            </div>
          </div>

          ${
            arena.mode === 'random'
              ? `
              <div class="row" style="gap:14px;">
                <div class="field" style="width:170px;">
                  <label class="field-label" for="rnd-sizing">Split Mode</label>
                  <select id="rnd-sizing" class="select select-sm">
                    <option value="teams" ${arena.randomSizing === 'teams' ? 'selected' : ''}>By # of Squads</option>
                    <option value="size" ${arena.randomSizing === 'size' ? 'selected' : ''}>By Squad Size</option>
                  </select>
                </div>
                ${
                  arena.randomSizing === 'teams'
                    ? `
                    <div class="field" style="width:120px;">
                      <label class="field-label" for="rnd-teams">Squads</label>
                      <input type="number" min="2" max="16" id="rnd-teams" class="input input-sm" value="${arena.randomTeamCount}" />
                    </div>
                  `
                    : `
                    <div class="field" style="width:120px;">
                      <label class="field-label" for="rnd-size">Per Squad</label>
                      <input type="number" min="1" max="10" id="rnd-size" class="input input-sm" value="${arena.randomTeamSize}" />
                    </div>
                    <label class="toggle-row" style="margin-top:20px;">
                      <input type="checkbox" id="rnd-bench" ${arena.benchRemainder ? 'checked' : ''} />
                      <span>Bench leftovers</span>
                    </label>
                  `
                }
              </div>
            `
              : `
              <div class="row" style="gap:10px;">
                <span class="badge badge-violet">Active: ${activePlayers.length}</span>
                <span class="badge ${maxBalanced >= 2 ? 'badge-emerald' : 'badge-gold'}">Max 5v5 Squads: ${maxBalanced}</span>
                <span class="panel-sub">1 Sniper + 1 TIER 1 + 1 TIER 2 + 1 TIER 3 + 1 TIER 4 per squad.</span>
              </div>
            `
          }

          <div class="row-between">
            <div class="row" style="gap:18px;">
              <label class="toggle-row">
                <input type="checkbox" id="opt-callsigns" ${settings.useCallsigns ? 'checked' : ''} />
                <span>Crow callsign names</span>
              </label>
              <label class="toggle-row">
                <input type="checkbox" id="opt-avoid" ${settings.avoidRepeats ? 'checked' : ''} />
                <span>Avoid repeat teammates</span>
              </label>
            </div>
            <div class="row">
              ${
                activePlayers.length < 2
                  ? `<button type="button" class="btn btn-sm" id="btn-need-roster">Add Players in Roster →</button>`
                  : ''
              }
              <button type="button" class="btn btn-primary" id="btn-shuffle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>
                ${hasTeams ? 'Reshuffle Teams' : 'Shuffle Teams'}
              </button>
            </div>
          </div>

          ${
            hasTeams
              ? `
              <hr class="divider" />
              <div class="row-between">
                <div class="row">
                  <span class="badge badge-emerald">${arena.teams.length} Squads</span>
                  <span class="badge">${arena.mode === 'balanced' ? 'Balanced 5v5' : 'Quick Random'}</span>
                  ${
                    arena.lastRepeatAvoided === true
                      ? `<span class="badge badge-violet">Fresh pairings</span>`
                      : ''
                  }
                </div>
                <div class="row">
                  <button type="button" class="btn btn-gold btn-sm" id="btn-copy-teams" title="Copy the lineup card as an image — paste directly in GC/Discord">Copy Image for GC</button>
                  <button type="button" class="btn btn-sm" id="btn-png-teams">Download PNG</button>
                  <button type="button" class="btn btn-sm" id="btn-send-wheel">Send to Wheel</button>
                </div>
              </div>

              <div class="squad-grid">
                ${arena.teams
                  .map(
                    (team, idx) => `
                    <div class="squad-card">
                      <div class="squad-head">
                        <input
                          type="text"
                          class="squad-name-input"
                          value="${escapeHtml(team.name)}"
                          data-rename-team="${idx}"
                          aria-label="Squad name"
                          maxlength="28"
                        />
                        ${
                          arena.mode === 'balanced' && team.strength
                            ? `<span class="badge badge-violet">STR ${team.strength}</span>`
                            : `<span class="badge">${team.members.length}p</span>`
                        }
                      </div>
                      <div class="member-list">
                        ${team.members
                          .map(
                            (m) => `
                            <div class="member-chip">
                              <span class="member-chip-left">
                                <span class="role-dot" style="background:${ROLE_COLORS[m.role] || '#8f9aa8'}"></span>
                                <span class="member-chip-name">${escapeHtml(m.name)}</span>
                              </span>
                              <span class="member-role-tag" style="color:${ROLE_COLORS[m.role] || '#8f9aa8'}">${escapeHtml(ROLE_SHORT[m.role] || 'PLY')}</span>
                            </div>
                          `
                          )
                          .join('')}
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>

              ${
                arena.bench.length > 0
                  ? `
                  <div class="bench-tray">
                    <div class="row-between" style="margin-bottom:8px;">
                      <span class="field-label" style="color:var(--accent-gold);">Bench / Subs (${arena.bench.length})</span>
                    </div>
                    <div class="pill-bar">
                      ${arena.bench
                        .map(
                          (p) => `
                          <span class="badge badge-gold">
                            <span class="role-dot" style="background:${ROLE_COLORS[p.role] || '#e6bd7a'}"></span>
                            ${escapeHtml(p.name)}
                          </span>
                        `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                  : ''
              }
            `
              : `
              <div class="empty-state">
                <div class="empty-title">Ready for deployment</div>
                <p class="empty-desc">Choose Role-Balanced 5v5 or Quick Random above, then tap <strong>Shuffle Teams</strong> to build your Crowzero squads.</p>
              </div>
            `
          }
        </section>

        <!-- Step 2: Elimination Bracket -->
        <section class="panel stack">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">Step 2 — Elimination Bracket</h2>
              <p class="panel-sub">Click a squad inside any match to toggle the winner. BYEs auto-advance top seeds.</p>
            </div>
            <button type="button" class="btn ${hasTeams ? 'btn-gold' : ''} btn-sm" id="btn-gen-bracket" ${arena.teams.length < 2 ? 'disabled' : ''}>
              ${hasBracket ? 'Regenerate Bracket' : 'Generate Bracket'}
            </button>
          </div>
          ${
            hasBracket
              ? renderBracketHTML(arena.bracket, arena.teams)
              : `<p class="panel-sub">${arena.teams.length < 2 ? 'Shuffle at least 2 squads above to unlock bracket generation.' : 'Squads are ready—generate the bracket and draw SF Legends stage maps.'}</p>`
          }
        </section>

        <!-- Step 3: Map Pool Rotation -->
        <section class="panel stack">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">Step 3 — SF Legends Map Pool</h2>
              <p class="panel-sub">${remainingMaps} of ${activeMaps.length} active maps left before auto-reset. Tap a chip to toggle used status.</p>
            </div>
            <div class="row">
              ${
                hasMaps
                  ? `<button type="button" class="btn btn-gold btn-sm" id="btn-copy-maps" title="Copy the assigned stage maps as an image — paste directly in GC/Discord">Copy Maps Image</button>`
                  : ''
              }
              ${hasBracket ? `<button type="button" class="btn btn-sm" id="btn-redraw-maps">Redraw Maps</button>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-rotation">Reset Rotation</button>
            </div>
          </div>

          <div class="map-grid">
            ${mappool.maps
              .map((map) => {
                const isExcluded = excludedSet.has(map);
                const isUsed = !isExcluded && usedSet.has(map);
                return `
                  <button
                    type="button"
                    class="map-chip ${isUsed ? 'used' : ''} ${isExcluded ? 'excluded' : ''}"
                    data-toggle-map="${escapeHtml(map)}"
                    title="${isExcluded ? 'Excluded in Settings' : isUsed ? 'Click to mark available' : 'Click to mark used'}"
                    ${isExcluded ? 'disabled' : ''}
                  >
                    ${escapeHtml(map)}
                    ${isUsed ? '<span style="font-size:0.75rem;">×</span>' : isExcluded ? '<span style="font-size:0.7rem;">OFF</span>' : ''}
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            hasMaps
              ? `
              <div class="table-wrap" style="margin-top:4px;">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Stage</th>
                      <th>Format</th>
                      <th>Assigned Maps</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${arena.schedule
                      .map(
                        (s) => `
                        <tr>
                          <td><strong>${escapeHtml(s.label)}</strong></td>
                          <td class="mono">${escapeHtml(s.format)} (FT${s.winTarget})</td>
                          <td>
                            <div class="row" style="gap:6px;">
                              ${s.maps
                                .map(
                                  (m, idx) =>
                                    `<span class="badge badge-violet">G${idx + 1}: ${escapeHtml(m)}</span>`
                                )
                                .join('')}
                            </div>
                          </td>
                        </tr>
                      `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
              : ''
          }
        </section>

        ${
          showHistory
            ? `
            <section class="panel stack">
              <div class="panel-header" style="margin-bottom:0;">
                <div>
                  <h2 class="panel-title">Shuffle History (Last 20)</h2>
                  <p class="panel-sub">Restore or copy any previous lineup.</p>
                </div>
                ${
                  history.length > 0
                    ? `<button type="button" class="btn btn-danger btn-xs" id="btn-clear-history">Clear History</button>`
                    : ''
                }
              </div>
              ${
                history.length === 0
                  ? `<p class="panel-sub">No shuffles logged yet.</p>`
                  : `
                  <div class="stack" style="gap:8px;">
                    ${history
                      .map(
                        (h) => `
                        <div class="history-item">
                          <div>
                            <div style="font-weight:600;font-size:0.9rem;">
                              ${escapeHtml(h.teams.map((t) => t.name).join(' vs '))}
                            </div>
                            <div class="panel-sub">
                              ${escapeHtml(h.mode === 'balanced' ? 'Balanced 5v5' : 'Quick Random')} • ${escapeHtml(formatDateStamp(h.createdAt))} • ${h.teams.length} squads${h.bench?.length ? ` • ${h.bench.length} bench` : ''}
                            </div>
                          </div>
                          <div class="row">
                            <button type="button" class="btn btn-xs" data-restore-history="${h.id}">Restore</button>
                            <button type="button" class="btn btn-ghost btn-xs" data-copy-history="${h.id}">Copy</button>
                          </div>
                        </div>
                      `
                      )
                      .join('')}
                  </div>
                `
              }
            </section>
          `
            : ''
        }
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelector('#btn-need-roster')?.addEventListener('click', () => navigate('roster'));

    container.querySelector('#btn-toggle-history')?.addEventListener('click', () => {
      showHistory = !showHistory;
      render();
    });

    for (const btn of container.querySelectorAll('[data-mode]')) {
      btn.addEventListener('click', () => {
        store.patch('arena', { mode: btn.dataset.mode });
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-cd]')) {
      btn.addEventListener('click', () => {
        const sec = Number(btn.dataset.cd);
        store.patch('settings', { countdownSec: sec });
        render();
      });
    }

    container.querySelector('#rnd-sizing')?.addEventListener('change', (e) => {
      store.patch('arena', { randomSizing: e.target.value });
      render();
    });
    container.querySelector('#rnd-teams')?.addEventListener('change', (e) => {
      const val = Math.max(2, Math.min(16, Number(e.target.value) || 2));
      store.patch('arena', { randomTeamCount: val });
    });
    container.querySelector('#rnd-size')?.addEventListener('change', (e) => {
      const val = Math.max(1, Math.min(10, Number(e.target.value) || 5));
      store.patch('arena', { randomTeamSize: val });
    });
    container.querySelector('#rnd-bench')?.addEventListener('change', (e) => {
      store.patch('arena', { benchRemainder: e.target.checked });
    });

    container.querySelector('#opt-callsigns')?.addEventListener('change', (e) => {
      store.patch('settings', { useCallsigns: e.target.checked });
    });
    container.querySelector('#opt-avoid')?.addEventListener('change', (e) => {
      store.patch('settings', { avoidRepeats: e.target.checked });
    });

    container.querySelector('#btn-shuffle')?.addEventListener('click', async () => {
      const state = store.getState();
      const { roster, arena, settings } = state;

      const result =
        arena.mode === 'balanced'
          ? shuffleBalanced5v5(roster, {
              useCallsigns: settings.useCallsigns,
              avoidRepeats: settings.avoidRepeats,
              previousTeams: arena.teams,
            })
          : shuffleQuickRandom(roster, {
              sizing: arena.randomSizing,
              teamCount: arena.randomTeamCount,
              teamSize: arena.randomTeamSize,
              benchRemainder: arena.benchRemainder,
              useCallsigns: settings.useCallsigns,
              avoidRepeats: settings.avoidRepeats,
              previousTeams: arena.teams,
            });

      if (!result.ok) {
        showToast(result.error, 'error', 4000);
        return;
      }

      const proceed = await runCountdown(
        settings.countdownSec,
        arena.mode === 'balanced' ? 'BALANCING 5V5 SQUADS' : 'SHUFFLING SQUADS'
      );
      if (!proceed) return;

      const stamp = new Date().toISOString();
      store.patch('arena', {
        teams: result.teams,
        bench: result.bench,
        lastShuffleAt: stamp,
        lastRepeatAvoided: result.repeatPairsAvoided,
        bracket: null,
        schedule: [],
      });

      store.pushHistory({
        id: makeId('hist'),
        mode: result.mode,
        teams: result.teams,
        bench: result.bench,
        createdAt: stamp,
      });

      showToast(
        `${result.teams.length} squad${result.teams.length > 1 ? 's' : ''} locked in${result.bench.length ? ` (${result.bench.length} benched)` : ''}!`,
        'success'
      );
      render();
    });

    for (const input of container.querySelectorAll('[data-rename-team]')) {
      input.addEventListener('change', () => {
        const idx = Number(input.dataset.renameTeam);
        const val = input.value.trim();
        if (!val) {
          render();
          return;
        }
        const arena = store.getState().arena;
        const teams = arena.teams.map((t, i) => (i === idx ? { ...t, name: val } : t));
        let bracket = arena.bracket;
        if (bracket) {
          const teamId = teams[idx].id;
          bracket = JSON.parse(JSON.stringify(bracket));
          for (const round of bracket.rounds) {
            for (const m of round.matches) {
              if (m.slotA?.id === teamId) m.slotA.name = val;
              if (m.slotB?.id === teamId) m.slotB.name = val;
            }
          }
        }
        store.patch('arena', { teams, bracket });
        showToast(`Renamed to ${val}.`, 'info');
      });
    }

    container.querySelector('#btn-copy-teams')?.addEventListener('click', async (e) => {
      const { arena } = store.getState();
      await copyCardImage(e.currentTarget, {
        buildBlob: () =>
          renderTeamCardBlob({
            teams: arena.teams,
            bench: arena.bench,
            mode: arena.mode,
            schedule: arena.schedule,
            createdAt: arena.lastShuffleAt,
          }),
        fileName: cardFileName('teams'),
        okMessage: 'Lineup image copied! Paste it straight into GC/Discord.',
      });
    });

    container.querySelector('#btn-copy-maps')?.addEventListener('click', async (e) => {
      const { arena } = store.getState();
      await copyCardImage(e.currentTarget, {
        buildBlob: () =>
          renderMapCardBlob({
            schedule: arena.schedule,
            createdAt: arena.lastShuffleAt,
          }),
        fileName: cardFileName('maps'),
        okMessage: 'Map image copied! Paste it straight into GC/Discord.',
      });
    });

    container.querySelector('#btn-png-teams')?.addEventListener('click', async () => {
      const btn = container.querySelector('#btn-png-teams');
      btn.disabled = true;
      btn.textContent = 'Rendering…';
      try {
        const { arena } = store.getState();
        const res = await exportTeamCardPNG({
          teams: arena.teams,
          bench: arena.bench,
          mode: arena.mode,
          schedule: arena.schedule,
          createdAt: arena.lastShuffleAt,
        });
        if (!res.cancelled) {
          showToast(res.shared ? 'Team card shared!' : `Saved ${res.fileName}`, 'success');
        }
      } catch (err) {
        showToast(`PNG export failed: ${err.message}`, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Download PNG';
      }
    });

    container.querySelector('#btn-send-wheel')?.addEventListener('click', () => {
      const names = store.getState().arena.teams.map((t) => t.name);
      store.patch('wheel', { names, lastWinner: null });
      showToast(`Loaded ${names.length} squads into the Wheel.`, 'success');
      navigate('wheel');
    });

    container.querySelector('#btn-gen-bracket')?.addEventListener('click', () => {
      const { arena, settings, mappool } = store.getState();
      const bracket = generateBracket(arena.teams, settings.formats);
      if (!bracket) {
        showToast('Need at least 2 squads to generate a bracket.', 'error');
        return;
      }
      const { schedule, mappool: nextPool } = assignStageMaps(bracket, mappool);
      store.update('mappool', nextPool);
      store.patch('arena', { bracket, schedule });
      showToast('Bracket & stage maps generated!', 'success');
      render();
    });

    container.querySelector('#btn-redraw-maps')?.addEventListener('click', () => {
      const { arena, mappool } = store.getState();
      if (!arena.bracket) return;
      const { schedule, mappool: nextPool } = assignStageMaps(arena.bracket, mappool);
      store.update('mappool', nextPool);
      store.patch('arena', { schedule });
      showToast('Redrew maps from rotation.', 'info');
      render();
    });

    container.querySelector('#btn-reset-rotation')?.addEventListener('click', () => {
      const pool = store.getState().mappool;
      store.update('mappool', { ...pool, used: [] });
      showToast('Map pool rotation reset.', 'success');
      render();
    });

    for (const chip of container.querySelectorAll('[data-toggle-map]')) {
      chip.addEventListener('click', () => {
        const map = chip.dataset.toggleMap;
        const pool = store.getState().mappool;
        const used = new Set(pool.used || []);
        if (used.has(map)) used.delete(map);
        else used.add(map);
        store.update('mappool', { ...pool, used: Array.from(used) });
        render();
      });
    }

    for (const slotBtn of container.querySelectorAll('[data-pick-winner]')) {
      slotBtn.addEventListener('click', () => {
        const [rStr, mStr, winnerId] = slotBtn.dataset.pickWinner.split('|');
        const r = Number(rStr);
        const m = Number(mStr);
        const current = store.getState().arena.bracket;
        const match = current.rounds[r].matches[m];
        const nextWinner = match.winnerId === winnerId ? null : winnerId;
        const updated = setMatchResult(current, r, m, { winnerId: nextWinner });
        store.patch('arena', { bracket: updated });
        render();
      });
    }

    container.querySelector('#btn-reset-arena')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Reset Arena?',
        message: 'Clears current squads, bracket, and map schedule. Your Clan Roster and History remain safe.',
        confirmLabel: 'Reset Arena',
        danger: true,
      });
      if (!ok) return;
      store.resetArena();
      showToast('Arena reset.', 'info');
      render();
    });

    container.querySelector('#btn-clear-history')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Clear shuffle history?',
        message: 'Removes all 20 saved past lineups from this device.',
        confirmLabel: 'Clear History',
        danger: true,
      });
      if (!ok) return;
      store.update('history', []);
      showToast('Shuffle history cleared.', 'info');
      render();
    });

    for (const btn of container.querySelectorAll('[data-restore-history]')) {
      btn.addEventListener('click', () => {
        const item = store.getState().history.find((h) => h.id === btn.dataset.restoreHistory);
        if (!item) return;
        store.patch('arena', {
          mode: item.mode,
          teams: item.teams,
          bench: item.bench || [],
          lastShuffleAt: item.createdAt,
          bracket: null,
          schedule: [],
        });
        showToast('Lineup restored from history.', 'success');
        render();
      });
    }

    for (const btn of container.querySelectorAll('[data-copy-history]')) {
      btn.addEventListener('click', async () => {
        const item = store.getState().history.find((h) => h.id === btn.dataset.copyHistory);
        if (!item) return;
        const ok = await copyToClipboard(formatTeamsText(item));
        showToast(ok ? 'Past lineup copied.' : 'Copy failed.', ok ? 'success' : 'error');
      });
    }
  }

  render();
}
