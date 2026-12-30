# Tasks: Sticky Header Navigation

Tasks are ordered by dependency. Implement one at a time and verify before moving on.

## Task 1: Replace overflow clipping and add scroll padding
- **Inputs:** `styles/base.css` (`html, body` rule; `.app-header`; `.bottom-nav`)
- **Outputs:** `overflow-x: clip` on `html, body`; `scroll-padding-top` on `html`.
- **Verification:** At least one long view (Arena after sample+bracket, or Settings) scrolled 800px: `.app-header` `getBoundingClientRect().top === 0`, nav buttons visible and clickable, no horizontal overflow.

## Task 2: QA at desktop, tablet, and mobile
- **Inputs:** `http://127.0.0.1:4173/` preview, headless Chrome probe
- **Outputs:** Screenshots before/after scroll for desktop and mobile; automated measurements for header top, bottom-nav position, overflow.
- **Verification:** Desktop 1440×900 header stays pinned while scrolled; tablet 820×800 same; mobile 375×812 bottom nav stays at viewport bottom and header remains at top; zero console errors.
