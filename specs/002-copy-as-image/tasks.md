# Tasks: Copy Lineup & Map Cards as Images

Tasks are ordered by dependency. Implement one at a time and verify before moving on.

## Task 1: Image clipboard + card helpers
- **Inputs:** `src/core/share.js`, `design-anchor.md`
- **Outputs:** `canvasToPngBlob`, `downloadBlob`, `cardFileName`, `copyImageToClipboard`, shared header/footer drawing, `renderTeamCardBlob`, `exportTeamCardPNG` refactor.
- **Verification:** `node --check src/core/share.js`; `npm test` passes; "Download PNG" still produces the same card.

## Task 2: Map card renderer
- **Inputs:** `src/core/share.js`
- **Outputs:** `renderMapCardBlob({ schedule, createdAt, logoSrc })`.
- **Verification:** Rendered card lists every stage with format badge and `G1..Gn` map pills; long lists wrap.

## Task 3: Arena buttons + handlers
- **Inputs:** `src/views/arena.js`
- **Outputs:** `Copy Image for GC` replaces text copy; `Copy Maps Image` button in Map Pool header when maps are assigned; fallback download + toasts.
- **Verification:** CDP run reads an `image/png` back from the clipboard for both buttons; fallback stub downloads PNG; desktop 1440×900 and mobile 375×812 screenshots clean.
