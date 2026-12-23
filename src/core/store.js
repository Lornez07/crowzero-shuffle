import { DEFAULT_FORMATS, DEFAULT_MAPS, MAX_HISTORY, STORAGE_KEYS } from './constants.js';
import { normalizeRosterList, readKey, removeKey, writeKey } from './storage.js';

function defaultSettings() {
  return {
    countdownSec: 3,
    useCallsigns: false,
    avoidRepeats: true,
    formats: { ...DEFAULT_FORMATS },
  };
}

function defaultArena() {
  return {
    mode: 'balanced', // 'balanced' | 'random'
    randomSizing: 'teams', // 'teams' | 'size'
    randomTeamCount: 2,
    randomTeamSize: 5,
    benchRemainder: true,
    teams: [],
    bench: [],
    lastShuffleAt: null,
    lastRepeatAvoided: null,
    bracket: null,
    schedule: [],
  };
}

function defaultMapPool() {
  return {
    maps: [...DEFAULT_MAPS],
    used: [],
    excluded: [],
  };
}

function defaultWheel() {
  return {
    names: [],
    removeWinner: false,
    highlightWinner: true,
    history: [],
    lastWinner: null,
  };
}

export function loadInitialState() {
  const savedSettings = readKey(STORAGE_KEYS.settings, null);
  const savedMapPool = readKey(STORAGE_KEYS.mappool, null);
  const savedArena = readKey(STORAGE_KEYS.arena, null);
  const savedWheel = readKey(STORAGE_KEYS.wheel, null);

  return {
    roster: normalizeRosterList(readKey(STORAGE_KEYS.roster, [])),
    settings: {
      ...defaultSettings(),
      ...(savedSettings || {}),
      formats: {
        ...DEFAULT_FORMATS,
        ...(savedSettings?.formats || {}),
      },
    },
    mappool: {
      ...defaultMapPool(),
      ...(savedMapPool || {}),
      maps:
        Array.isArray(savedMapPool?.maps) && savedMapPool.maps.length > 0
          ? savedMapPool.maps
          : [...DEFAULT_MAPS],
    },
    arena: {
      ...defaultArena(),
      ...(savedArena || {}),
    },
    history: Array.isArray(readKey(STORAGE_KEYS.history, []))
      ? readKey(STORAGE_KEYS.history, []).slice(0, MAX_HISTORY)
      : [],
    matchups: Array.isArray(readKey(STORAGE_KEYS.matchups, []))
      ? readKey(STORAGE_KEYS.matchups, [])
      : [],
    wheel: {
      ...defaultWheel(),
      ...(savedWheel || {}),
    },
  };
}

class AppStore {
  constructor() {
    this.state = loadInitialState();
    this.listeners = new Set();
    this.saveStatusListeners = new Set();
    this.saveTimer = null;
  }

  getState() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onSaveStatus(fn) {
    this.saveStatusListeners.add(fn);
    return () => this.saveStatusListeners.delete(fn);
  }

  emitSaveStatus(status) {
    for (const fn of this.saveStatusListeners) fn(status);
  }

  notify(keys) {
    for (const fn of this.listeners) fn(this.state, keys);
  }

  persist(keys) {
    this.emitSaveStatus('saving');
    for (const k of keys) {
      if (STORAGE_KEYS[k]) {
        writeKey(STORAGE_KEYS[k], this.state[k]);
      }
    }
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.emitSaveStatus('saved'), 220);
  }

  update(slice, value, { persist = true } = {}) {
    this.state = {
      ...this.state,
      [slice]: value,
    };
    if (persist) this.persist([slice]);
    this.notify([slice]);
  }

  patch(slice, partial) {
    const next = {
      ...this.state[slice],
      ...partial,
    };
    this.update(slice, next);
  }

  pushHistory(entry) {
    const next = [entry, ...this.state.history].slice(0, MAX_HISTORY);
    this.update('history', next);
  }

  resetArena() {
    this.update('arena', {
      ...defaultArena(),
      mode: this.state.arena.mode,
      randomSizing: this.state.arena.randomSizing,
      randomTeamCount: this.state.arena.randomTeamCount,
      randomTeamSize: this.state.arena.randomTeamSize,
      benchRemainder: this.state.arena.benchRemainder,
    });
  }

  resetMapPool() {
    this.update('mappool', defaultMapPool());
  }

  resetAll() {
    for (const key of Object.values(STORAGE_KEYS)) {
      removeKey(key);
    }
    this.state = {
      roster: [],
      settings: defaultSettings(),
      mappool: defaultMapPool(),
      arena: defaultArena(),
      history: [],
      matchups: [],
      wheel: defaultWheel(),
    };
    this.emitSaveStatus('saved');
    this.notify(Object.keys(STORAGE_KEYS));
  }

  applyBackup(data, mode = 'replace') {
    const touched = [];
    const next = { ...this.state };

    if (Array.isArray(data.roster)) {
      if (mode === 'merge') {
        next.roster = normalizeRosterList([...next.roster, ...data.roster]);
      } else {
        next.roster = normalizeRosterList(data.roster);
      }
      touched.push('roster');
    }

    for (const k of ['settings', 'mappool', 'arena', 'history', 'matchups', 'wheel']) {
      if (data[k] !== undefined) {
        if (k === 'matchups' && mode === 'merge') {
          const existingIds = new Set((next.matchups || []).map((c) => c.id));
          const merged = [...next.matchups];
          for (const cup of data.matchups) {
            if (!existingIds.has(cup.id)) merged.push(cup);
          }
          next.matchups = merged;
        } else {
          next[k] = data[k];
        }
        touched.push(k);
      }
    }

    this.state = next;
    this.persist(touched);
    this.notify(touched);
  }
}

export const store = new AppStore();
