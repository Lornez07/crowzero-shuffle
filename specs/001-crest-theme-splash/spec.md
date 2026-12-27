# Spec: Crest Refresh, Splash Screen, Label Cleanup, Background Crest

## Problem Statement
The app still uses the old cyan/bone logo and theme. The clan has a new crest (`assets/CROWZERO-LOGO.png`: obsidian, violet flame, crown gold) that should drive the brand, icons, and palette. The app also needs a branded intro splash and has internal module labels that leak into the UI.

## Target User
Crowzero clan members opening Crowzero Shuffle on desktop or mobile before a scrim.

## Core User Journey (one sentence)
A clan member opens the app, sees the new Crowzero crest splash for 2.5 seconds, then lands on a refreshed violet-and-gold interface with the crest watermarked in the background.

## Success Metrics
- No reference to the old logo or cyan/bone palette remains in UI code.
- Splash displays the crest on every load and clears after 2.5 s without blocking interaction afterwards.
- No `Module A–E` or `(STR 30)` text appears in the UI.
- Layout passes at 1440×900 and 375×812 with no horizontal overflow and no console errors.

## Features: Must-Have (v1)
- [x] New crest used in header, splash, countdown, champion banners, export card — Acceptance: Given any page loads, When it renders, Then every crest image points to `assets/CROWZERO-LOGO.png`.
- [x] Favicon and apple-touch icon regenerated from the new crest — Acceptance: Given the browser loads the page, Then `favicon.png` and `icon-180.png` visually match the new crest.
- [x] Theme tokens, panels, buttons, badges, inputs, wheel canvas, and PNG export recolored to violet/gold/obsidian from the crest — Acceptance: Given any of the 5 views, Then no legacy cyan/bone accent is visible.
- [x] Splash screen for 2.5 s showcasing the crest — Acceptance: Given a fresh load, When 0–2.5 s elapse, Then the splash covers the viewport, and after 2.5 s it fades out and is removed.
- [x] `Module A–E` eyebrow labels removed — Acceptance: Given each view, Then the eyebrow reads only `Crowzero Clan`.
- [x] `(STR 30)` helper text removed — Acceptance: Given Arena balanced mode, Then the helper ends at `per squad.`
- [x] Fixed crest watermark centered behind the UI — Acceptance: Given any view, Then the crest is visible at low opacity in the viewport center without blocking clicks or the header/nav.

## Features: Out of Scope (NOT v1)
- Pushing, committing, or deploying (user reviews locally first)
- New fonts, backend, or PWA manifest
- Playing the splash on every in-app tab switch

## Edge Cases & Error States
- Splash timer: if `#splash-screen` is absent, app boot continues normally.
- Reduced motion: logo/progress animations collapse, splash still auto-dismisses at 2.5 s.
- Short pages: footer remains pinned to the viewport bottom.
- Watermark: `pointer-events: none` so it never blocks clicks; kept below header, nav, overlays, toasts.
