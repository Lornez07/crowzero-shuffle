# Crowzero Shuffle

Custom SF Legends team shuffler, tournament bracket manager, map pool rotation, spinning wheel, and Match Up cup tracker built for the **Crowzero** clan.

## Features

- **Clan Roster (`Roster`)**
  - Bulk add (comma- or newline-separated), duplicate protection, search & role filters
  - SF Legends role tags (`Sniper`, `TIER 1`, `TIER 2`, `TIER 3`, `TIER 4`)
  - One-tap **Active / AFK** toggle so offline members stay saved without entering shuffles
  - Inline **name + role** editing & one-tap sample squad loader
- **Arena (`Arena`: Shuffle → Bracket → Maps)**
  - **Role-Balanced 5v5** (1 player per role, equal `STR 30` squads + optional avoid-repeat-teammates pass)
  - **Quick Random** (any player count, split by number of squads *or* players per squad, optional Bench/Subs)
  - Toggleable reveal countdown (`Instant`, `3s`, or `10s`)
  - Optional Crowzero callsign team names (`Talon`, `Shadow`, `Frost`, `Iron`, …) + inline squad rename
  - Interactive elimination bracket with automatic BYE seeding, cascade reset, and Champion banner
  - No-repeat rotating **SF Legends map pool** (`Venezia`, `Nerve`, `Sate`, `KF`, `Train`, `Bunker`, `Plasma`, `Dessert`, `Xroad`, `Shang`) across `BO1`–`BO7` stages
  - Shuffle history drawer (last 20 runs with restore & copy)
- **Spinning Wheel (`Wheel`)**
  - High-DPI metallic Crowzero canvas wheel with easing spin animation
  - Import directly from Active Roster or current Arena squads
  - Remove winner after spin, highlight winner, persistent spin history
- **Match Up (`Match Up`)**
  - Save multiple independent tournaments/cups with custom team names or pull directly from Arena squads
  - Seeded bracket view, score editor (`Matches`), ranked `Standings` (`3 pts` per win, map diff tie-break), and stage map schedule
- **Share & Backup (`Settings`)**
  - One-tap **Copy Text** formatted for Messenger GC, WhatsApp, or Discord
  - **Download PNG Card** featuring the Crowzero emblem, squads, bench, and maps (uses Web Share API on supported mobile browsers)
  - Editable SF Legends map pool, JSON full/roster backup export & import, and per-key `localStorage` inspector

## Local Development

Zero runtime dependencies required. Serve statically from the project root:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Running Tests

Requires Node.js 18+:

```bash
npm test
```

## GitHub Pages

Push to `main` to deploy automatically via `.github/workflows/deploy.yml`. Make sure **Settings → Pages → Source** is set to **GitHub Actions**.
