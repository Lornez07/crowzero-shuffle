import {
  BACKUP_VERSION,
  BO_OPTIONS,
  COUNTDOWN_OPTIONS,
  DEFAULT_FORMATS,
  DEFAULT_MAPS,
  NAME_MAX_LEN,
  NAME_MIN_LEN,
  ROLES,
  STORAGE_KEYS,
  makeId,
  sanitizeName,
} from './constants.js';

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Storage may be blocked in restricted contexts
  }
  return null;
}

export function readKey(key, fallback) {
  const store = getStorage();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeKey(key, value) {
  const store = getStorage();
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key) {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // Ignore
  }
}

export function getStorageStats() {
  const store = getStorage();
  return Object.entries(STORAGE_KEYS).map(([label, key]) => {
    let raw = null;
    try {
      raw = store ? store.getItem(key) : null;
    } catch {
      raw = null;
    }
    const bytes = raw ? new TextEncoder().encode(raw).length : 0;
    return {
      label,
      key,
      exists: raw !== null,
      bytes,
    };
  });
}

export function normalizePlayer(item) {
  if (!item || typeof item !== 'object') return null;
  const name = sanitizeName(item.name);
  if (name.length < NAME_MIN_LEN || name.length > NAME_MAX_LEN) return null;
  const role = ROLES.includes(item.role) ? item.role : 'TIER 4';
  return {
    id: typeof item.id === 'string' && item.id.trim() ? item.id : makeId('pl'),
    name,
    role,
    active: item.active !== false,
  };
}

export function normalizeRosterList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const raw of list) {
    const p = normalizePlayer(raw);
    if (!p) continue;
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(p);
  }
  return result;
}

export function createBackupPayload(state, scope = 'all') {
  const base = {
    app: 'crowzero-shuffle',
    version: BACKUP_VERSION,
    scope,
    exportedAt: new Date().toISOString(),
  };

  if (scope === 'roster') {
    return {
      ...base,
      data: {
        roster: state.roster,
      },
    };
  }

  return {
    ...base,
    data: {
      roster: state.roster,
      settings: state.settings,
      mappool: state.mappool,
      arena: state.arena,
      history: state.history,
      matchups: state.matchups,
      wheel: state.wheel,
    },
  };
}

export function validateBackupPayload(input) {
  let parsed = input;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Invalid JSON file. Please pick a valid Crowzero backup.' };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }

  if (!parsed.data || typeof parsed.data !== 'object') {
    return { ok: false, error: 'Backup is missing a "data" object.' };
  }

  if (parsed.app && parsed.app !== 'crowzero-shuffle') {
    return { ok: false, error: 'This JSON file is not a Crowzero Shuffle backup.' };
  }

  const d = parsed.data;
  const cleaned = {};
  const counts = {};

  if (Array.isArray(d.roster)) {
    cleaned.roster = normalizeRosterList(d.roster);
    counts.roster = cleaned.roster.length;
  }

  if (d.settings && typeof d.settings === 'object') {
    const fmts = { ...DEFAULT_FORMATS };
    if (d.settings.formats && typeof d.settings.formats === 'object') {
      for (const k of Object.keys(DEFAULT_FORMATS)) {
        if (BO_OPTIONS.includes(d.settings.formats[k])) {
          fmts[k] = d.settings.formats[k];
        }
      }
    }
    const countdownSec = COUNTDOWN_OPTIONS.includes(Number(d.settings.countdownSec))
      ? Number(d.settings.countdownSec)
      : 3;
    cleaned.settings = {
      countdownSec,
      useCallsigns: Boolean(d.settings.useCallsigns),
      avoidRepeats: d.settings.avoidRepeats !== false,
      formats: fmts,
    };
  }

  if (d.mappool && typeof d.mappool === 'object' && Array.isArray(d.mappool.maps)) {
    const seen = new Set();
    const maps = [];
    for (const m of d.mappool.maps) {
      const name = sanitizeName(m);
      if (!name || name.length > 32) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      maps.push(name);
    }
    if (maps.length > 0) {
      const used = Array.isArray(d.mappool.used)
        ? d.mappool.used.filter((m) => maps.includes(m))
        : [];
      const excluded = Array.isArray(d.mappool.excluded)
        ? d.mappool.excluded.filter((m) => maps.includes(m))
        : [];
      cleaned.mappool = { maps, used, excluded };
      counts.maps = maps.length;
    }
  } else if (d.mappool === undefined && parsed.scope === 'all') {
    cleaned.mappool = { maps: [...DEFAULT_MAPS], used: [], excluded: [] };
  }

  if (d.arena && typeof d.arena === 'object') {
    cleaned.arena = d.arena;
  }

  if (Array.isArray(d.history)) {
    cleaned.history = d.history.slice(0, 20);
    counts.history = cleaned.history.length;
  }

  if (Array.isArray(d.matchups)) {
    cleaned.matchups = d.matchups.filter((c) => c && typeof c === 'object' && typeof c.name === 'string');
    counts.matchups = cleaned.matchups.length;
  }

  if (d.wheel && typeof d.wheel === 'object' && Array.isArray(d.wheel.names)) {
    cleaned.wheel = {
      names: d.wheel.names.map(sanitizeName).filter(Boolean),
      removeWinner: Boolean(d.wheel.removeWinner),
      highlightWinner: d.wheel.highlightWinner !== false,
      history: Array.isArray(d.wheel.history) ? d.wheel.history.slice(0, 100) : [],
    };
    counts.wheel = cleaned.wheel.names.length;
  }

  if (Object.keys(cleaned).length === 0) {
    return { ok: false, error: 'Backup contains no recognized Crowzero data.' };
  }

  return {
    ok: true,
    scope: parsed.scope || 'all',
    data: cleaned,
    counts,
  };
}
