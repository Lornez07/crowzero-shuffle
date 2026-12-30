# Spec: Sticky Header Navigation

## Problem Statement
The header contains the primary navigation (#roster, #arena, #wheel, #matchup, #settings) and appearance switches, but scrolling down a long view hides it, forcing users to scroll back up to change sections.

## Target User
Crowzero clan members working through long Roster, Arena, Matchup, or Settings pages on desktop and tablet.

## Core User Journey (one sentence)
A user scrolls down a long page and can still switch sections from the pinned header nav at any time.

## Success Metrics
- Header (brand, primary nav, appearance switches) stays at viewport top while scrolling on desktop/tablet.
- Mobile (≤768px) keeps the fixed bottom navigation visible while scrolling.
- Header still does not overlap toasts, modals, or splash; no horizontal overflow introduced.
- Focused/anchored targets scroll clear of the sticky header.

## Features: Must-Have (v1)
- [x] Sticky top header — Acceptance: Given a scrollable view at 1440×900, When scrolled 800px, Then `.app-header` top is 0 and all `.nav-btn` remain clickable and visible.
- [x] Mobile fixed bottom nav — Acceptance: Given 375×812 after scrolling, Then `.bottom-nav` remains pinned to the bottom and routes switch sections.
- [x] No sticky-breaking overflow — Acceptance: Horizontal overflow is clipped with `overflow-x: clip` on `html, body` (not `hidden`), so the sticky header actually sticks.
- [x] Scroll padding — Acceptance: `html { scroll-padding-top: calc(var(--header-h) + 12px); }` keeps targets from hiding under the header.

## Features: Out of Scope (NOT v1)
- Auto-hide/condensing header on scroll.
- Hiding header on scroll down and revealing on scroll up.
- Changing the navigation information architecture.

## Edge Cases & Error States
- Legacy browsers without `overflow-x: clip`: harmless — layout still works, header falls back to non-sticky if unsupported; no content hidden.
- Rainbow header stripe is an `::after` on the sticky header, so it scrolls with the header.
- Mobile bottom nav already fixed: no behavior change.
- Reduced motion: sticky positioning is static and unaffected.
