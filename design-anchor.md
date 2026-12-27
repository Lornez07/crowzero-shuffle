# Design Anchor — Crowzero Shuffle (Crest Refresh)

> Derived from the new clan crest `assets/CROWZERO-LOGO.png` (obsidian, violet flame, crown gold). Every screen uses these tokens; nothing hardcodes old cyan/bone values.

## Logo & Brand

- **Primary mark**: `assets/CROWZERO-LOGO.png` (512×512 crest). Used in splash screen, header, countdown overlay, champion banners, and PNG export card.
- **Icons**: `assets/favicon.png` (64×64) and `assets/icon-180.png` (180×180) are generated from the new crest.
- **Wordmark**: `CROW` + violet `Z` + `ERO` in Cinzel, subtitle `SF LEGENDS SHUFFLE` in gold Rajdhani.
- **Background watermark**: the crest sits fixed in the center of the viewport at low opacity (screen blend), never above the header, nav, overlays, or toasts.

## Palette (CSS custom properties, `styles/tokens.css`)

| Role | Token | Value | Usage |
|------|-------|-------|-------|
| Background primary | `--bg-obsidian` | `#07050b` | Page background, theme-color |
| Background deep | `--bg-deep` | `#0b0713` | Gradient base |
| Surface feather | `--surface-feather` | `#120c1c` | Panels, rows, list cards |
| Surface iron | `--surface-iron` | `#1a1226` | Inputs, chips, badges |
| Surface elevated | `--surface-elevated` | `#221731` | Modals, overlays |
| Surface hover | `--surface-hover` | `#2c2040` | Hover states |
| Border steel | `--border-steel` | `rgba(203,184,235,.14)` | Cards, inputs, dividers |
| Border strong | `--border-strong` | `rgba(214,192,246,.28)` | Hover, emphasis |
| Border glow | `--border-glow` | `rgba(182,120,255,.48)` | Focus, active step, violet wins |
| Text silver | `--text-silver` | `#f1ebf8` | Headings, values |
| Text soft | `--text-soft` | `#cabfd9` | Body copy |
| Text muted | `--text-muted` | `#9a8eb0` | Labels, descriptions, footer, placeholders |
| Text dim | `--text-dim` | `#7c718f` | Decorative only |
| Accent violet | `--accent-violet` | `#b678ff` | Active nav, badges, focus, step active |
| Accent violet deep | `--accent-violet-deep` | `#7a2fb8` | Gradient ends |
| Accent violet soft | `--accent-violet-soft` | `rgba(160,92,255,.15)` | Active surfaces |
| Accent gold | `--accent-gold` | `#e6bd7a` | Eyebrows, primary CTA, crown accents |
| Accent gold bright | `--accent-gold-bright` | `#f7e0ae` | Primary button highlight |
| Accent gold deep | `--accent-gold-deep` | `#c8964a` | Primary button shadow end |
| Accent gold soft | `--accent-gold-soft` | `rgba(219,179,114,.14)` | Secondary gold button/badge |
| Accent emerald | `--accent-emerald` | `#5fd1a5` | Success, done, active/AFK=active |
| Accent crimson | `--accent-crimson` | `#e0636e` | Danger, errors, AFK |

**Role tones**: Sniper `#c084fc`, TIER 1 `#e6bd7a`, TIER 2 `#d6cbe6`, TIER 3 `#a58cc4`, TIER 4 `#968ca8`.

## Typography

Unchanged from the original build: `Cinzel` (display), `Rajdhani` (UI), `JetBrains Mono` (mono/labels), `Inter` (body).

## Splash Screen

- Full-viewport overlay shown on every load for **2.5 s**, then fades out (~420 ms).
- Deep obsidian-violet radial backdrop, centered crest (max 260 px) with violet/gold glow, `CROWZERO` wordmark, `SF LEGENDS · SHUFFLE ARENA` tagline in gold, and a 2.5 s violet→gold progress bar.
- `role="status"`; body scroll locked while visible; respects `prefers-reduced-motion`.

## Banned List

- No cyan/frost (`#8cecff`, `#4fb3c8`, `#48a7bd`) or bone (`#d8d0bd`) accents left in UI, canvas wheel, or export card.
- No module labels (`Module A–E`, `Modules A, B & E`).
- No `(STR 30)` helper text.
- No new fonts, no emoji icons, no purple-to-blue gradients; primary CTA stays gold, violet is the interactive/active accent.
- No placeholder copy or lorem ipsum.

## Responsive & Motion

- Desktop ≥ 1024 px, tablet 768–1023 px, mobile ≤ 767 px (bottom nav replaces top nav).
- Roster member rows stack (identity on top, actions below) at ≤ 520 px.
- Footer pinned to the viewport bottom on short pages.
- All screens verified at 1440×900 and 375×812.
