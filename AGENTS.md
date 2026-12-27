# Project Constitution — Crowzero Shuffle

## Stack
- Language: Vanilla JavaScript (ES modules), HTML, CSS
- Framework: None (zero runtime dependencies)
- Database: Browser `localStorage` (`cz_roster`, `cz_arena`, `cz_history`, `cz_wheel`, `cz_matchups`, `cz_settings`, `cz_mappool`)
- Hosting/Deployment: Static / GitHub Pages
- AI Tools: OpenCode

## Conventions
- Naming: views in `src/views/*.js` (`render<Name>View`), core logic in `src/core/*.js`, shared UI in `src/components/*.js`
- File structure: styles in `styles/` (`tokens.css`, `base.css`, `components.css`); assets in `assets/`; tests in `tests/`
- Testing framework: Node built-in test runner (`npm test`)
- Error handling: validate input in views/core; surface failures with `showToast(message, 'error')`
- State management: single `store` with `update(key, value)` and `localStorage` persistence

## Rules (AI must obey)
- Do not add new dependencies without asking
- Do not change colors, fonts, or spacing outside `design-anchor.md` tokens
- Do not generate placeholder/fake data in production paths
- All generated code must include error handling

## Out of Scope
- Backend accounts, cloud sync, or server-side storage
- Push notifications or real-time multiplayer

## Process
This project follows the Spec -> Plan -> Tasks -> Implement loop defined in the workspace AGENTS.md. Visual direction is locked by `design-anchor.md`.
