# Plan: Copy Lineup & Map Cards as Images

## Architecture
- `src/core/share.js`
  - Extracted shared drawing helpers: `canvasToPngBlob`, `downloadBlob`, `cardFileName`, `drawCardHeader`, `drawCardFooter`.
  - `renderTeamCardBlob({ teams, bench, mode, schedule, createdAt, logoSrc })` → PNG `Blob` (existing card). `exportTeamCardPNG` now wraps it with native share/download.
  - `renderMapCardBlob({ schedule, createdAt, logoSrc })` → PNG `Blob`: 1200 px card, `MATCH MAPS` title, one card per stage (label, format badge, wrapped `G1 Map` pills), same obsidian/violet/gold styling.
  - `copyImageToClipboard(blob)` → tries `navigator.clipboard.write([new ClipboardItem({ 'image/png': ... })])` (promise value first for Safari, blob retry), returns `false` when unsupported/blocked.
- `src/views/arena.js`
  - `copyCardImage(btn, { buildBlob, fileName, okMessage })` handles disabled/`Rendering…` state, clipboard write, download fallback, and toasts.
  - `#btn-copy-teams` label → `Copy Image for GC`; handler copies the lineup PNG.
  - `#btn-copy-maps` (`Copy Maps Image`) rendered in the Map Pool header when `arena.schedule.length > 0`; handler copies the maps PNG.

## API / Interface Design
- `copyImageToClipboard(blob: Blob): Promise<boolean>`
- `renderTeamCardBlob(opts): Promise<Blob>`
- `renderMapCardBlob({ schedule, createdAt?, logoSrc? }): Promise<Blob>`
- `downloadBlob(blob, fileName): void`
- `cardFileName('teams' | 'maps'): string`

## Dependencies
None added; uses Canvas 2D and async Clipboard API.

## Risks
- Clipboard image writes need a secure context (HTTPS/localhost) and a user gesture → covered by download fallback + toast.
- Headless verification of `navigator.clipboard.write` may be blocked → grant clipboard permissions in CDP; also test fallback by stubbing `navigator.clipboard`.
- Safari requires `Promise<Blob>` values in `ClipboardItem` → tried first, with plain `Blob` retry.
