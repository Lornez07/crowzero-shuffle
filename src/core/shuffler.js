import { CROW_CALLSIGNS, ROLES, ROLE_WEIGHTS } from './constants.js';

function randomInt(max) {
  if (max <= 1) return 0;
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    let value;
    do {
      globalThis.crypto.getRandomValues(arr);
      value = arr[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

export function fisherYates(items, rng = randomInt) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = rng(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getTeamLabel(index, useCallsigns = false) {
  if (useCallsigns) {
    const callsign = CROW_CALLSIGNS[index % CROW_CALLSIGNS.length];
    const suffix = index >= CROW_CALLSIGNS.length ? ` ${Math.floor(index / CROW_CALLSIGNS.length) + 1}` : '';
    return `Crow ${callsign}${suffix}`;
  }
  return `Squad ${index + 1}`;
}

export function getRoleCounts(players) {
  const counts = {};
  for (const role of ROLES) counts[role] = 0;
  for (const p of players) {
    if (p.active === false) continue;
    if (counts[p.role] !== undefined) counts[p.role] += 1;
  }
  return counts;
}

export function getMaxBalancedTeams(players) {
  const counts = getRoleCounts(players);
  return Math.min(...ROLES.map((r) => counts[r]));
}

export function calculateTeamStrength(members) {
  return members.reduce((sum, m) => sum + (ROLE_WEIGHTS[m.role] ?? 0), 0);
}

function buildPairSet(previousTeams) {
  const pairs = new Set();
  if (!Array.isArray(previousTeams)) return pairs;
  for (const team of previousTeams) {
    const ids = (team.members || []).map((m) => (m.name || '').toLowerCase());
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const a = ids[i];
        const b = ids[j];
        pairs.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      }
    }
  }
  return pairs;
}

function countPairCollisions(teams, pairSet) {
  if (!pairSet.size) return 0;
  let hits = 0;
  for (const team of teams) {
    const ids = team.members.map((m) => m.name.toLowerCase());
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const a = ids[i];
        const b = ids[j];
        if (pairSet.has(a < b ? `${a}|${b}` : `${b}|${a}`)) hits += 1;
      }
    }
  }
  return hits;
}

/**
 * SF Legends role-balanced 5v5 shuffle:
 * Each squad receives exactly 1 Sniper, 1 TIER 1, 1 TIER 2, 1 TIER 3, and 1 TIER 4.
 * Leftover active players are returned cleanly in `bench`.
 */
export function shuffleBalanced5v5(players, options = {}) {
  const {
    useCallsigns = false,
    avoidRepeats = true,
    previousTeams = null,
    rng = randomInt,
  } = options;

  const active = players.filter((p) => p.active !== false);
  const byRole = {};
  for (const role of ROLES) {
    byRole[role] = active.filter((p) => p.role === role);
  }

  const teamCount = Math.min(...ROLES.map((r) => byRole[r].length));
  if (teamCount < 1) {
    const missing = ROLES.filter((r) => byRole[r].length === 0);
    return {
      ok: false,
      error: `Need at least 1 active player in each role. Missing: ${missing.join(', ')}.`,
      missingRoles: missing,
      mode: 'balanced',
      teams: [],
      bench: active,
    };
  }

  const pairSet = avoidRepeats ? buildPairSet(previousTeams) : new Set();
  const attempts = pairSet.size > 0 && teamCount >= 2 ? 12 : 1;

  let bestTeams = null;
  let bestBench = [];
  let bestScore = Infinity;

  for (let a = 0; a < attempts; a += 1) {
    const teams = Array.from({ length: teamCount }, (_, i) => ({
      id: `team_${i + 1}`,
      name: getTeamLabel(i, useCallsigns),
      members: [],
      strength: 0,
    }));
    const bench = [];

    for (const role of ROLES) {
      const shuffled = fisherYates(byRole[role], rng);
      for (let i = 0; i < teamCount; i += 1) {
        teams[i].members.push({ ...shuffled[i] });
      }
      for (let i = teamCount; i < shuffled.length; i += 1) {
        bench.push({ ...shuffled[i] });
      }
    }

    const score = countPairCollisions(teams, pairSet);
    if (score < bestScore) {
      bestScore = score;
      bestTeams = teams;
      bestBench = bench;
      if (score === 0) break;
    }
  }

  for (const team of bestTeams) {
    team.strength = calculateTeamStrength(team.members);
  }

  return {
    ok: true,
    mode: 'balanced',
    teams: bestTeams,
    bench: bestBench,
    teamCount,
    repeatPairsAvoided: pairSet.size > 0 ? bestScore === 0 : null,
  };
}

/**
 * Flexible random shuffle supporting any active player count.
 * - sizing: 'teams' (split evenly across N squads)
 * - sizing: 'size'  (fill squads of K players; bench leftovers or distribute)
 */
export function shuffleQuickRandom(players, options = {}) {
  const {
    sizing = 'teams',
    teamCount: requestedTeams = 2,
    teamSize: requestedSize = 5,
    benchRemainder = true,
    useCallsigns = false,
    avoidRepeats = true,
    previousTeams = null,
    rng = randomInt,
  } = options;

  const active = players.filter((p) => p.active !== false);
  if (active.length < 2) {
    return {
      ok: false,
      error: 'Need at least 2 active players to shuffle.',
      mode: 'random',
      teams: [],
      bench: active,
    };
  }

  let count;
  let perTeamCap = null;

  if (sizing === 'size') {
    const size = Math.max(1, Math.min(active.length, Math.floor(Number(requestedSize) || 5)));
    count = Math.floor(active.length / size);
    if (count < 1) {
      return {
        ok: false,
        error: `Not enough active players (${active.length}) for team size ${size}.`,
        mode: 'random',
        teams: [],
        bench: active,
      };
    }
    if (benchRemainder) {
      perTeamCap = size;
    }
  } else {
    count = Math.max(2, Math.min(active.length, Math.floor(Number(requestedTeams) || 2)));
  }

  const pairSet = avoidRepeats ? buildPairSet(previousTeams) : new Set();
  const attempts = pairSet.size > 0 && count >= 2 ? 12 : 1;

  let bestTeams = null;
  let bestBench = [];
  let bestScore = Infinity;

  for (let a = 0; a < attempts; a += 1) {
    const shuffled = fisherYates(active, rng);
    const teams = Array.from({ length: count }, (_, i) => ({
      id: `team_${i + 1}`,
      name: getTeamLabel(i, useCallsigns),
      members: [],
      strength: 0,
    }));
    const bench = [];

    if (perTeamCap !== null) {
      const assignedCount = count * perTeamCap;
      for (let i = 0; i < assignedCount; i += 1) {
        teams[i % count].members.push({ ...shuffled[i] });
      }
      for (let i = assignedCount; i < shuffled.length; i += 1) {
        bench.push({ ...shuffled[i] });
      }
    } else {
      for (let i = 0; i < shuffled.length; i += 1) {
        teams[i % count].members.push({ ...shuffled[i] });
      }
    }

    const score = countPairCollisions(teams, pairSet);
    if (score < bestScore) {
      bestScore = score;
      bestTeams = teams;
      bestBench = bench;
      if (score === 0) break;
    }
  }

  for (const team of bestTeams) {
    team.strength = calculateTeamStrength(team.members);
  }

  return {
    ok: true,
    mode: 'random',
    sizing,
    teams: bestTeams,
    bench: bestBench,
    teamCount: count,
    repeatPairsAvoided: pairSet.size > 0 ? bestScore === 0 : null,
  };
}
