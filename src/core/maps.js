import { BO_WIN_TARGETS } from './constants.js';
import { fisherYates } from './shuffler.js';

export function getMapGameCount(format) {
  const target = BO_WIN_TARGETS[format];
  if (!target) return 1;
  return target * 2 - 1;
}

export function getActivePool(mappool) {
  const excluded = new Set(mappool.excluded || []);
  return (mappool.maps || []).filter((m) => !excluded.has(m));
}

export function getAvailableMaps(mappool) {
  const used = new Set(mappool.used || []);
  return getActivePool(mappool).filter((m) => !used.has(m));
}

/**
 * Draws `count` maps from the rotating pool without repeats.
 * Automatically resets the rotation when exhausted while avoiding an immediate boundary repeat.
 */
export function drawMaps(mappool, count, rng) {
  const active = getActivePool(mappool);
  if (active.length === 0 || count <= 0) {
    return {
      drawn: [],
      mappool: { ...mappool },
    };
  }

  let used = [...(mappool.used || [])].filter((m) => active.includes(m));
  const drawn = [];
  let lastMap = used.length ? used[used.length - 1] : null;

  for (let i = 0; i < count; i += 1) {
    let available = active.filter((m) => !used.includes(m));
    if (available.length === 0) {
      used = [];
      available = [...active];
    }
    let candidates = available;
    if (lastMap && available.length > 1) {
      candidates = available.filter((m) => m !== lastMap);
    }
    const shuffled = fisherYates(candidates, rng);
    const pick = shuffled[0];
    drawn.push(pick);
    used.push(pick);
    lastMap = pick;
  }

  return {
    drawn,
    mappool: {
      maps: [...(mappool.maps || [])],
      used,
      excluded: [...(mappool.excluded || [])],
    },
  };
}

/**
 * Draws stage-by-stage maps for every round in a bracket.
 */
export function assignStageMaps(bracket, mappool, rng) {
  if (!bracket?.rounds?.length) {
    return { schedule: [], mappool: { ...mappool } };
  }
  let poolState = {
    maps: [...(mappool.maps || [])],
    used: [...(mappool.used || [])],
    excluded: [...(mappool.excluded || [])],
  };

  const schedule = [];
  for (const round of bracket.rounds) {
    const games = getMapGameCount(round.format);
    const result = drawMaps(poolState, games, rng);
    poolState = result.mappool;
    schedule.push({
      roundIndex: round.roundIndex,
      label: round.label,
      format: round.format,
      winTarget: round.winTarget,
      maps: result.drawn,
    });
  }

  return { schedule, mappool: poolState };
}
