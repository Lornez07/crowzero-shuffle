# Plan: Sticky Header Navigation

## Architecture
- `.app-header` already declares `position: sticky; top: 0; z-index: 40`, with the inner brand, `.top-nav`, and `.header-actions` in a flex row.
- Root cause of the nav disappearing: `html, body { overflow-x: hidden; }` turns the body into a scroll container, so the sticky header scrolls away with its container.
- Fix: replace `overflow-x: hidden` with `overflow-x: clip` on `html, body` (clips horizontal overflow without creating a scroll container), and add `scroll-padding-top` on `html`.
- Mobile `.bottom-nav` remains `position: fixed; bottom: 0`, so no change needed there.

## Data Model
- No state/data changes; CSS-only behavior.

## API / Interface Design
- CSS: `html, body { overflow-x: clip; }`, `html { scroll-padding-top: calc(var(--header-h) + 12px); }`.
- `--header-h` responsive value: 68px desktop, 60px ≤768px; scroll padding follows it automatically.

## Dependencies
- None.

## Risks
- `overflow-x: clip` support: Chrome 90+, Firefox 81+, Safari 16+; older browsers simply won't clip stray horizontal overflow, which is not a regression for sticky nav on modern targets.
- Any element intentionally overflowing for horizontal scroll? None in this app; modals/splash are fixed overlays.
- Sticky + backdrop blur performance: existing blur is retained; header is a single thin bar.

## Stack Justification
- Platform CSS only; no JS scroll listeners or layout shifts, preserving the zero-dependency vanilla stack.
