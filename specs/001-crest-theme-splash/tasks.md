# Tasks: Crest Refresh, Splash Screen, Label Cleanup, Background Crest

Tasks are ordered by dependency. Implement one at a time and verify before moving on.

## Task 1: Design anchor, icons, and logo references
- **Inputs:** `assets/CROWZERO-LOGO.png`, `design-anchor.md`
- **Outputs:** `assets/favicon.png`, `assets/icon-180.png`, `index.html`, `src/views/arena.js`, `src/views/matchup.js`, `src/components/countdown.js`, `src/core/share.js`
- **Verification:** grep shows no `crowzero-logo.jpg` references; icons render the new crest.

## Task 2: Theme tokens and component colors
- **Inputs:** `design-anchor.md`, `styles/tokens.css`, `styles/base.css`, `styles/components.css`
- **Outputs:** refreshed tokens, surfaces, buttons, badges, inputs, overlays; renamed utility classes across JS.
- **Verification:** grep for legacy cyan/bone hex values returns no UI matches; all 5 views screenshot cleanly.

## Task 3: Canvas and inline colors
- **Inputs:** `src/core/constants.js`, `src/views/wheel.js`, `src/core/share.js`, `src/views/arena.js`
- **Outputs:** recolored wheel slices, role tones, PNG export card.
- **Verification:** wheel renders with violet/gold slices; `npm test` passes.

## Task 4: Splash screen
- **Inputs:** `index.html`, `styles/base.css`, `src/app.js`
- **Outputs:** `#splash-screen` markup, `.splash-*` styles, `initSplash()`.
- **Verification:** screenshot at ~0.8 s shows splash; screenshot at 3.5 s shows app with splash removed.

## Task 5: Label cleanup
- **Inputs:** `src/views/roster.js`, `arena.js`, `wheel.js`, `matchup.js`, `settings.js`
- **Outputs:** `Crowzero Clan` eyebrow on all views; `(STR 30)` removed from Arena helper.
- **Verification:** grep for `Module` and `STR 30` labels in eyebrow/helper returns none.

## Task 6: Background crest watermark
- **Inputs:** `index.html`, `styles/base.css`
- **Outputs:** `.app-bg-logo` layer with fixed centered crest.
- **Verification:** visible at low opacity in the viewport center on 1440×900 and 375×812; clicks still work; header/nav unobstructed.
