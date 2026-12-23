import test from 'node:test';
import assert from 'node:assert/strict';

import { SAMPLE_PLAYERS, ROLES, DEFAULT_MAPS } from '../src/core/constants.js';
import {
  shuffleBalanced5v5,
  shuffleQuickRandom,
  getMaxBalancedTeams,
} from '../src/core/shuffler.js';
import {
  generateBracket,
  setMatchResult,
  computeStandings,
  buildBracketPreview,
} from '../src/core/bracket.js';
import { drawMaps, assignStageMaps, getMapGameCount } from '../src/core/maps.js';
import { formatTeamsText } from '../src/core/share.js';
import { createBackupPayload, validateBackupPayload } from '../src/core/storage.js';

function makeActiveRoster(extras = []) {
  const base = SAMPLE_PLAYERS.map((p, i) => ({
    id: `p_${i}`,
    name: p.name,
    role: p.role,
    active: true,
  }));
  return [...base, ...extras];
}

test('shuffleBalanced5v5 builds equal STR 30 squads, ignores AFK, and benches leftovers', () => {
  const roster = makeActiveRoster([
    { id: 'ex1', name: 'ExtraSniper', role: 'Sniper', active: true },
    { id: 'ex2', name: 'ExtraT1', role: 'TIER 1', active: true },
    { id: 'afk1', name: 'OfflinePro', role: 'Sniper', active: false },
  ]);

  assert.equal(getMaxBalancedTeams(roster), 2);
  const res = shuffleBalanced5v5(roster, { useCallsigns: true });
  assert.equal(res.ok, true);
  assert.equal(res.teams.length, 2);
  assert.equal(res.teams[0].name, 'Crow Talon');
  assert.equal(res.teams[1].name, 'Crow Shadow');

  for (const team of res.teams) {
    assert.equal(team.members.length, 5);
    assert.equal(team.strength, 30);
    const roles = team.members.map((m) => m.role).sort();
    assert.deepEqual(roles, [...ROLES].sort());
    assert.ok(!team.members.some((m) => m.name === 'OfflinePro'));
  }

  assert.equal(res.bench.length, 2);
  const benchRoles = res.bench.map((p) => p.role).sort();
  assert.deepEqual(benchRoles, ['Sniper', 'TIER 1']);
  assert.ok(!res.bench.some((p) => p.name === 'OfflinePro'));
});

test('shuffleBalanced5v5 returns clear error when a role is missing', () => {
  const roster = makeActiveRoster().filter((p) => p.role !== 'TIER 3');
  const res = shuffleBalanced5v5(roster);
  assert.equal(res.ok, false);
  assert.deepEqual(res.missingRoles, ['TIER 3']);
});

test('shuffleQuickRandom handles teams mode and size mode with benchRemainder', () => {
  const roster = makeActiveRoster([{ id: 'ex', name: 'Eleventh', role: 'Sniper', active: true }]);

  const byTeams = shuffleQuickRandom(roster, { sizing: 'teams', teamCount: 3 });
  assert.equal(byTeams.ok, true);
  assert.equal(byTeams.teams.length, 3);
  assert.equal(byTeams.bench.length, 0);
  assert.equal(
    byTeams.teams.reduce((s, t) => s + t.members.length, 0),
    11
  );

  const bySizeBench = shuffleQuickRandom(roster, {
    sizing: 'size',
    teamSize: 5,
    benchRemainder: true,
  });
  assert.equal(bySizeBench.ok, true);
  assert.equal(bySizeBench.teams.length, 2);
  assert.equal(bySizeBench.teams[0].members.length, 5);
  assert.equal(bySizeBench.teams[1].members.length, 5);
  assert.equal(bySizeBench.bench.length, 1);

  const bySizeSpread = shuffleQuickRandom(roster, {
    sizing: 'size',
    teamSize: 5,
    benchRemainder: false,
  });
  assert.equal(bySizeSpread.ok, true);
  assert.equal(bySizeSpread.teams.length, 2);
  assert.equal(bySizeSpread.bench.length, 0);
  assert.equal(
    bySizeSpread.teams.reduce((s, t) => s + t.members.length, 0),
    11
  );
});

test('generateBracket pads to power of 2, auto-advances BYEs, and cascades upstream edits', () => {
  const teams = ['A', 'B', 'C'].map((n) => ({ id: n, name: `Squad ${n}` }));
  const preview = buildBracketPreview(3);
  assert.equal(preview.slots, 4);
  assert.equal(preview.byes, 1);
  assert.equal(preview.totalRounds, 2);

  let bracket = generateBracket(teams);
  assert.equal(bracket.byes, 1);
  assert.equal(bracket.rounds[0].matches[0].isBye, true);
  // Seed 1 (Squad A) gets auto-advanced to Finals slotA
  assert.equal(bracket.rounds[1].matches[0].slotA?.id, 'A');

  // Play Semifinal 2: B vs C -> B wins
  bracket = setMatchResult(bracket, 0, 1, { winnerId: 'B', scoreA: 2, scoreB: 1 });
  assert.equal(bracket.rounds[1].matches[0].slotB?.id, 'B');

  // Play Finals: A vs B -> B wins champion
  bracket = setMatchResult(bracket, 1, 0, { winnerId: 'B', scoreA: 1, scoreB: 3 });
  assert.equal(bracket.championId, 'B');

  const standings = computeStandings(teams, bracket);
  assert.equal(standings[0].id, 'B');
  assert.equal(standings[0].rankLabel, '1st');
  assert.equal(standings[0].points, 6);
  assert.equal(standings[0].isChampion, true);

  // Changing Semifinal 2 winner to C must clear B from Finals & championId
  bracket = setMatchResult(bracket, 0, 1, { winnerId: 'C', scoreA: 1, scoreB: 2 });
  assert.equal(bracket.rounds[1].matches[0].slotB?.id, 'C');
  assert.equal(bracket.rounds[1].matches[0].winnerId, null);
  assert.equal(bracket.championId, null);
});

test('map rotation draws without duplicates, respects excluded maps, and auto-refills', () => {
  const pool = { maps: [...DEFAULT_MAPS], used: [], excluded: ['Plasma'] };
  const first = drawMaps(pool, 9, () => 0);
  assert.equal(first.drawn.length, 9);
  assert.equal(new Set(first.drawn).size, 9);
  assert.ok(!first.drawn.includes('Plasma'));

  // Next draw triggers refill without immediate boundary repeat
  const second = drawMaps(first.mappool, 3, () => 0);
  assert.equal(second.drawn.length, 3);
  assert.notEqual(second.drawn[0], first.drawn[first.drawn.length - 1]);
  assert.ok(!second.drawn.includes('Plasma'));

  assert.equal(getMapGameCount('BO1'), 1);
  assert.equal(getMapGameCount('BO5'), 5);
  assert.equal(getMapGameCount('BO7'), 7);

  const bracket = generateBracket(
    ['A', 'B'].map((x) => ({ id: x, name: `Squad ${x}` })),
    { r1: 'BO1', r2: 'BO3', sf: 'BO3', finals: 'BO5' }
  );
  const { schedule } = assignStageMaps(bracket, { maps: [...DEFAULT_MAPS], used: [], excluded: [] });
  assert.equal(schedule.length, 1);
  assert.equal(schedule[0].maps.length, 5);
});

test('formatTeamsText produces shareable GC/Discord text with squads, bench, and maps', () => {
  const res = shuffleBalanced5v5(
    makeActiveRoster([{ id: 'sub', name: 'BenchGuy', role: 'Sniper', active: true }])
  );
  const text = formatTeamsText({
    teams: res.teams,
    bench: res.bench,
    mode: res.mode,
    schedule: [{ label: 'Finals', format: 'BO5', maps: ['Shang', 'KF', 'Xroad', 'Dessert', 'Venezia'] }],
  });
  assert.match(text, /CROWZERO/);
  assert.match(text, /Squad 1 \(STR 30\)/);
  assert.match(text, new RegExp(`Bench \\/ Subs: ${res.bench[0].name}`));
  assert.match(text, /Finals \(BO5\): Shang • KF/);
});

test('backup export and validation sanitizes duplicates and rejects invalid JSON', () => {
  const bad = validateBackupPayload('{broken');
  assert.equal(bad.ok, false);

  const wrongApp = validateBackupPayload({ app: 'other-app', data: { roster: [] } });
  assert.equal(wrongApp.ok, false);

  const payload = createBackupPayload(
    {
      roster: [
        { id: '1', name: '  Alpha  ', role: 'Sniper', active: true },
        { id: '2', name: 'alpha', role: 'TIER 1', active: true }, // duplicate
        { id: '3', name: 'x', role: 'TIER 1', active: true }, // too short
        { id: '4', name: 'Bravo', role: 'TIER 2', active: false },
      ],
      settings: { countdownSec: 10, useCallsigns: true, formats: { finals: 'BO7' } },
      mappool: { maps: [...DEFAULT_MAPS], used: ['Venezia'], excluded: [] },
      arena: {},
      history: [],
      matchups: [],
      wheel: { names: ['Alpha', 'Bravo'], removeWinner: true, highlightWinner: true, history: [] },
    },
    'all'
  );

  const valid = validateBackupPayload(JSON.stringify(payload));
  assert.equal(valid.ok, true);
  assert.equal(valid.data.roster.length, 2);
  assert.equal(valid.data.roster[0].name, 'Alpha');
  assert.equal(valid.data.roster[1].active, false);
  assert.equal(valid.data.settings.countdownSec, 10);
  assert.equal(valid.data.settings.formats.finals, 'BO7');
});
