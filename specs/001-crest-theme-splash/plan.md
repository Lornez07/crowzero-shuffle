# Plan: Crest Refresh, Splash Screen, Label Cleanup, Background Crest

## Architecture
- **Visual anchor**: `design-anchor.md` defines the crest-derived palette and rules.
- **Theme layer**: rename semantic tokens in `styles/tokens.css` (`--accent-frost` → `--accent-violet`, `--accent-bone` → `--accent-gold`, `--border-frost` → `--border-glow`) and update values; update `base.css`, `components.css`, and inline JS references.
- **Assets**: regenerate `assets/favicon.png` (64×64) and `assets/icon-180.png` (180×180) from `assets/CROWZERO-LOGO.png` with Lanczos resampling; point all `<img>`/canvas references at the new PNG.
- **Splash**: static markup at the top of `<body>` in `index.html` (paints before modules load) + CSS in `styles/base.css` + `initSplash()` in `src/app.js` (2500 ms timer → `.is-leaving` → remove node).
- **Watermark**: a fixed, `aria-hidden` `.app-bg-logo` layer using the crest as background with `mix-blend-mode: screen`, low opacity, `z-index` above main content but below header/nav/overlays; `pointer-events: none`.
- **Canvas consumers**: recolor `WHEEL_PALETTE` in `src/views/wheel.js` and the PNG card palette in `src/core/share.js`; update `ROLE_COLORS` in `src/core/constants.js`.

## Data Model
No schema changes. Splash state is DOM-only; no localStorage/sessionStorage keys added.

## API / Interface Design
- `initSplash()` in `src/app.js` — no parameters, no return; idempotent guard if `#splash-screen` missing.
- CSS classes: `.splash-screen`, `.splash-inner`, `.splash-logo`, `.splash-title`, `.splash-subtitle`, `.splash-bar`, `.is-leaving`, `.app-bg-logo`, `body.splash-active`.
- Class renames: `.badge-frost` → `.badge-violet`, `.badge-bone` → `.badge-gold`, `.btn-bone` → `.btn-gold`.

## Dependencies
None added. Icon generation uses Pillow (local build-time only).

## Risks
- Splash blocks Playwright screenshots for 2.5 s → verification waits 3 s after load.
- Watermark could reduce text contrast → keep opacity low (≈0.08), screen blend, verify contrast/readability on all 5 views.
- Class renames could miss a reference → grep for old names after edits.
- Old `favicon.png` cached → add `?v=2` cache-busting query in `index.html`.

## Stack Justification
Static HTML/CSS/vanilla JS is already the project stack; reusing it keeps zero runtime dependencies. CSS tokens keep the theme consistent across views and canvases.
