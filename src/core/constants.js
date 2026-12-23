export const ROLES = ['Sniper', 'TIER 1', 'TIER 2', 'TIER 3', 'TIER 4'];

export const ROLE_WEIGHTS = {
  Sniper: 10,
  'TIER 1': 8,
  'TIER 2': 6,
  'TIER 3': 4,
  'TIER 4': 2,
};

export const ROLE_COLORS = {
  Sniper: '#8cecff',
  'TIER 1': '#e0c98d',
  'TIER 2': '#c6d0dc',
  'TIER 3': '#7fa6b8',
  'TIER 4': '#9298a4',
};

export const ROLE_SHORT = {
  Sniper: 'SNP',
  'TIER 1': 'T1',
  'TIER 2': 'T2',
  'TIER 3': 'T3',
  'TIER 4': 'T4',
};

export const DEFAULT_MAPS = [
  'Venezia',
  'Nerve',
  'Sate',
  'KF',
  'Train',
  'Bunker',
  'Plasma',
  'Dessert',
  'Xroad',
  'Shang',
];

export const BO_OPTIONS = ['BO1', 'BO3', 'BO5', 'BO7'];

export const BO_WIN_TARGETS = {
  BO1: 1,
  BO3: 2,
  BO5: 3,
  BO7: 4,
};

export const DEFAULT_FORMATS = {
  r1: 'BO1',
  r2: 'BO3',
  sf: 'BO3',
  finals: 'BO5',
};

export const CROW_CALLSIGNS = [
  'Talon',
  'Shadow',
  'Frost',
  'Iron',
  'Wraith',
  'Obsidian',
  'Ash',
  'Rift',
  'Valkyrie',
  'Nocturne',
  'Specter',
  'Glacier',
  'Dusk',
  'Blight',
  'Eclipse',
  'Raven',
];

export const SAMPLE_PLAYERS = [
  { name: 'Kuro', role: 'Sniper' },
  { name: 'Zed', role: 'Sniper' },
  { name: 'Frosty', role: 'TIER 1' },
  { name: 'Vex', role: 'TIER 1' },
  { name: 'Ryu', role: 'TIER 2' },
  { name: 'Nyx', role: 'TIER 2' },
  { name: 'Sable', role: 'TIER 3' },
  { name: 'Kage', role: 'TIER 3' },
  { name: 'Mako', role: 'TIER 4' },
  { name: 'Zero', role: 'TIER 4' },
];

export const STORAGE_KEYS = {
  roster: 'cz_roster',
  settings: 'cz_settings',
  arena: 'cz_arena',
  history: 'cz_history',
  matchups: 'cz_matchups',
  wheel: 'cz_wheel',
  mappool: 'cz_mappool',
};

export const COUNTDOWN_OPTIONS = [0, 3, 10];
export const MAX_HISTORY = 20;
export const NAME_MIN_LEN = 2;
export const NAME_MAX_LEN = 30;
export const BACKUP_VERSION = 1;

export function makeId(prefix = 'id') {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function sanitizeName(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function parseBulkNames(text) {
  return String(text ?? '')
    .split(/[\n,;]+/)
    .map(sanitizeName)
    .filter(Boolean);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
