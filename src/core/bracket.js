import { BO_WIN_TARGETS, DEFAULT_FORMATS } from './constants.js';

export function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p *= 2;
  return Math.max(2, p);
}

/**
 * Standard tournament seed ordering so seed 1 meets seed 2 only in the Finals.
 * e.g. 2 -> [1,2], 4 -> [1,4,2,3], 8 -> [1,8,4,5,2,7,3,6]
 */
export function buildSeedOrder(size) {
  let seeds = [1, 2];
  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const expanded = [];
    for (const s of seeds) {
      expanded.push(s);
      expanded.push(nextSize + 1 - s);
    }
    seeds = expanded;
  }
  return seeds;
}

export function getStageLabel(roundIndex, totalRounds) {
  const fromEnd = totalRounds - roundIndex;
  if (fromEnd === 1) return 'Finals';
  if (fromEnd === 2) return 'Semifinals';
  if (fromEnd === 3) return 'Quarterfinals';
  return `Round ${roundIndex + 1}`;
}

export function getStageFormatKey(roundIndex, totalRounds) {
  const fromEnd = totalRounds - roundIndex;
  if (fromEnd === 1) return 'finals';
  if (fromEnd === 2) return 'sf';
  if (fromEnd === 3) return 'r2';
  return 'r1';
}

export function buildBracketPreview(teamCount, formats = DEFAULT_FORMATS) {
  if (teamCount < 2) {
    return {
      teams: teamCount,
      slots: 0,
      byes: 0,
      totalRounds: 0,
      stages: [],
    };
  }
  const slots = nextPowerOfTwo(teamCount);
  const byes = slots - teamCount;
  const totalRounds = Math.log2(slots);
  const stages = Array.from({ length: totalRounds }, (_, r) => {
    const formatKey = getStageFormatKey(r, totalRounds);
    const format = formats[formatKey] || DEFAULT_FORMATS[formatKey] || 'BO1';
    return {
      roundIndex: r,
      label: getStageLabel(r, totalRounds),
      formatKey,
      format,
      winTarget: BO_WIN_TARGETS[format] || 1,
      matchCount: slots / Math.pow(2, r + 1),
    };
  });

  return {
    teams: teamCount,
    slots,
    byes,
    totalRounds,
    stages,
  };
}

/**
 * Generates an elimination bracket with standard seeding and BYE auto-advancement.
 * `teams`: array of `{ id, name, members?, strength? }`
 */
export function generateBracket(teams, formats = DEFAULT_FORMATS) {
  if (!Array.isArray(teams) || teams.length < 2) {
    return null;
  }

  const slots = nextPowerOfTwo(teams.length);
  const byes = slots - teams.length;
  const totalRounds = Math.log2(slots);
  const seedOrder = buildSeedOrder(slots);

  const rounds = [];
  for (let r = 0; r < totalRounds; r += 1) {
    const matchCount = slots / Math.pow(2, r + 1);
    const formatKey = getStageFormatKey(r, totalRounds);
    const format = formats[formatKey] || DEFAULT_FORMATS[formatKey] || 'BO1';
    const label = getStageLabel(r, totalRounds);

    const matches = [];
    for (let m = 0; m < matchCount; m += 1) {
      const teamA = r === 0 ? teams[seedOrder[m * 2] - 1] || null : null;
      const teamB = r === 0 ? teams[seedOrder[m * 2 + 1] - 1] || null : null;

      matches.push({
        id: `r${r}_m${m}`,
        roundIndex: r,
        matchIndex: m,
        slotA: teamA ? { id: teamA.id, name: teamA.name } : null,
        slotB: teamB ? { id: teamB.id, name: teamB.name } : null,
        isBye: r === 0 && ((teamA && !teamB) || (!teamA && teamB)),
        scoreA: null,
        scoreB: null,
        winnerId: null,
        nextMatchId: r < totalRounds - 1 ? `r${r + 1}_m${Math.floor(m / 2)}` : null,
        nextSlot: m % 2 === 0 ? 'slotA' : 'slotB',
      });
    }

    rounds.push({
      roundIndex: r,
      label,
      formatKey,
      format,
      winTarget: BO_WIN_TARGETS[format] || 1,
      matches,
    });
  }

  const bracket = {
    slots,
    byes,
    totalRounds,
    teamCount: teams.length,
    rounds,
    championId: null,
    createdAt: new Date().toISOString(),
  };

  // Auto-advance Round 1 BYEs
  for (const match of bracket.rounds[0].matches) {
    if (match.isBye) {
      const winner = match.slotA || match.slotB;
      if (winner) {
        match.winnerId = winner.id;
        propagateWinner(bracket, 0, match.matchIndex, winner);
      }
    }
  }

  return bracket;
}

function findMatch(bracket, roundIndex, matchIndex) {
  return bracket?.rounds?.[roundIndex]?.matches?.[matchIndex] || null;
}

function clearDownstream(bracket, roundIndex, matchIndex) {
  const match = findMatch(bracket, roundIndex, matchIndex);
  if (!match) return;
  if (!match.nextMatchId) {
    bracket.championId = null;
    return;
  }
  const nextRound = roundIndex + 1;
  const nextIndex = Math.floor(matchIndex / 2);
  const nextMatch = findMatch(bracket, nextRound, nextIndex);
  if (!nextMatch) return;

  const targetSlot = match.nextSlot;
  const prevOccupant = nextMatch[targetSlot];
  nextMatch[targetSlot] = null;

  if (nextMatch.winnerId && prevOccupant && nextMatch.winnerId === prevOccupant.id) {
    nextMatch.winnerId = null;
    nextMatch.scoreA = null;
    nextMatch.scoreB = null;
    clearDownstream(bracket, nextRound, nextIndex);
  }
}

function propagateWinner(bracket, roundIndex, matchIndex, winner) {
  const match = findMatch(bracket, roundIndex, matchIndex);
  if (!match) return;
  if (!match.nextMatchId) {
    bracket.championId = winner ? winner.id : null;
    return;
  }
  const nextRound = roundIndex + 1;
  const nextIndex = Math.floor(matchIndex / 2);
  const nextMatch = findMatch(bracket, nextRound, nextIndex);
  if (!nextMatch) return;

  const prev = nextMatch[match.nextSlot];
  if (prev && prev.id !== winner?.id) {
    if (nextMatch.winnerId === prev.id) {
      nextMatch.winnerId = null;
      nextMatch.scoreA = null;
      nextMatch.scoreB = null;
      clearDownstream(bracket, nextRound, nextIndex);
    }
  }
  nextMatch[match.nextSlot] = winner ? { id: winner.id, name: winner.name } : null;
}

/**
 * Sets or toggles the winner of a match, propagating or cascading cleanly.
 * Returns a new cloned bracket object (pure function).
 */
export function setMatchResult(bracket, roundIndex, matchIndex, { winnerId, scoreA = null, scoreB = null }) {
  const next = JSON.parse(JSON.stringify(bracket));
  const match = findMatch(next, roundIndex, matchIndex);
  if (!match || match.isBye) return next;

  const round = next.rounds[roundIndex];
  const validWinner =
    winnerId && match.slotA?.id === winnerId
      ? match.slotA
      : winnerId && match.slotB?.id === winnerId
        ? match.slotB
        : null;

  if (!validWinner) {
    match.winnerId = null;
    match.scoreA = null;
    match.scoreB = null;
    clearDownstream(next, roundIndex, matchIndex);
    return next;
  }

  const target = round.winTarget || 1;
  match.winnerId = validWinner.id;
  if (scoreA !== null && scoreB !== null) {
    match.scoreA = Math.max(0, Number(scoreA) || 0);
    match.scoreB = Math.max(0, Number(scoreB) || 0);
  } else {
    match.scoreA = validWinner.id === match.slotA?.id ? target : 0;
    match.scoreB = validWinner.id === match.slotB?.id ? target : 0;
  }

  propagateWinner(next, roundIndex, matchIndex, validWinner);
  return next;
}

export function ordinalRank(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/**
 * Computes Match Up standings from teams + bracket results.
 * 3 points per non-BYE win; tie-break by map differential, then maps won, then name.
 */
export function computeStandings(teams, bracket) {
  const stats = new Map();
  for (const t of teams) {
    stats.set(t.id, {
      id: t.id,
      name: t.name,
      wins: 0,
      losses: 0,
      mapsWon: 0,
      mapsLost: 0,
      points: 0,
      isChampion: bracket?.championId === t.id,
    });
  }

  for (const round of bracket?.rounds || []) {
    for (const match of round.matches) {
      if (match.isBye || !match.winnerId || !match.slotA || !match.slotB) continue;
      const a = stats.get(match.slotA.id);
      const b = stats.get(match.slotB.id);
      if (!a || !b) continue;

      const sA = Number(match.scoreA ?? 0);
      const sB = Number(match.scoreB ?? 0);
      a.mapsWon += sA;
      a.mapsLost += sB;
      b.mapsWon += sB;
      b.mapsLost += sA;

      if (match.winnerId === a.id) {
        a.wins += 1;
        a.points += 3;
        b.losses += 1;
      } else if (match.winnerId === b.id) {
        b.wins += 1;
        b.points += 3;
        a.losses += 1;
      }
    }
  }

  return Array.from(stats.values())
    .sort((x, y) => {
      if (x.isChampion !== y.isChampion) return x.isChampion ? -1 : 1;
      if (y.points !== x.points) return y.points - x.points;
      const diffX = x.mapsWon - x.mapsLost;
      const diffY = y.mapsWon - y.mapsLost;
      if (diffY !== diffX) return diffY - diffX;
      if (y.mapsWon !== x.mapsWon) return y.mapsWon - x.mapsWon;
      return x.name.localeCompare(y.name);
    })
    .map((row, idx) => ({
      ...row,
      rank: idx + 1,
      rankLabel: ordinalRank(idx + 1),
      mapDiff: row.mapsWon - row.mapsLost,
    }));
}
