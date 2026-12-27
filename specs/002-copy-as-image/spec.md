# Spec: Copy Lineup & Map Cards as Images

## Problem Statement
Sharing Arena squads and picked maps in GC/Discord currently needs text copy (plain "Copy for GC") plus manual screenshots for visuals, which clutters devices with screenshots. Clan members want to paste ready-made Crowzero cards straight from the clipboard.

## Target User
Crowzero clan members sharing shuffle results and stage maps after a scrim.

## Core User Journey (one sentence)
An Arena user clicks "Copy Image for GC" or "Copy Maps Image" and pastes a branded PNG directly into GC/Discord.

## Success Metrics
- "Copy Image for GC" places an `image/png` on the clipboard (same lineup card as "Download PNG") instead of plain text.
- Map Pool shows "Copy Maps Image" whenever stage maps are assigned, placing a `image/png` card of the picked maps per stage on the clipboard.
- When image clipboard writes are unavailable, the PNG is downloaded and a clear toast explains the fallback.
- No horizontal overflow or console errors at 1440×900 and 375×812.

## Features: Must-Have (v1)
- [x] `Copy Image for GC` button (Arena squads toolbar) — Acceptance: Given squads exist, When clicked, Then the clipboard contains a PNG lineup card and a success toast appears.
- [x] `Copy Maps Image` button (Map Pool header) — Acceptance: Given a bracket/schedule exists, When clicked, Then the clipboard contains a PNG card listing each stage, its format, and its assigned maps.
- [x] Clipboard fallback — Acceptance: Given clipboard image writes are blocked/unsupported, When either copy button is clicked, Then the PNG downloads with the same filename scheme (`crowzero-teams-YYYY-MM-DD.png` / `crowzero-maps-YYYY-MM-DD.png`) and an info toast explains the fallback.
- [x] Button in-flight state — Acceptance: Given a copy is rendering, Then the button is disabled and reads `Rendering…`, then restores its label.

## Features: Out of Scope (NOT v1)
- Changing history "Copy" (still copies text summary).
- Copying Match Up cup cards as images.
- Server-side image rendering.

## Edge Cases & Error States
- No assigned maps: `Copy Maps Image` is hidden until stage maps exist; `renderMapCardBlob` throws a clear error if called without a schedule.
- Canvas/image failure: toast `Image copy failed: <reason>`.
- Stage with zero maps renders "No maps assigned to this stage."
- Long map lists wrap into additional pill rows and grow the card height.
