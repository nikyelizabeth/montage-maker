# Design refinements (owner-shared review, 2026-11-07 04:46 PT)

Verdict: keep the Mirage identity (charcoal, pink→violet, geometric M, clean layouts). No more glow, gradients or decoration. Remaining work = precision, consistency, responsiveness, real usability. Designs are ~90% there.

Priority order: 1 Homepage refinement · 2 Unified component library · 3 Responsive layouts · 4 Microinteractions + accessibility · 5 Logo optical refinements.

## 1. Homepage (3435h)
- Continue banner: larger real project preview (thumbnail/filmstrip or waveform), clear Resume; restores exact view.
- Create cards: one consistent icon family (same stroke/size/grid), subtle hover/press feedback.
- Recent projects: real thumbnails, sort (recent/name/type), favourites (star), quick actions on hover (open, duplicate, reveal, export, delete with confirm).
- Right sidebar: resizable and collapsible sections; fewer competing details (max 3 cards open by default).
- Search: one unified search for projects, media, tools, settings and commands (Ctrl K), with result groups.
- Jobs: clicking a job opens details (progress, log, pause/cancel/retry, open output).
- Templates: visual previews and real starting configurations.
- Adaptive layout for 0, few or many projects (empty state with demo/import; grid reflows).
- Customizable homepage (optional): show/hide/reorder sections, presets ("Music producer", "Filmmaker", "Everything"), saved per profile; not fully free-drag at first.

## 2. Login (3435h / 3435h2)
- Background mark always deliberately framed (responsive position so the reflection is never cut by UI or edges).
- Profile switch: selection border animates smoothly; unlock card updates without layout shift.
- Unlock: autofocus the field, Enter unlocks, clear PIN vs password modes, subtle accessible error states (aria-live, no shaking-only cues), rate limiting unchanged; nothing bypasses protection.
- First run: polished profile creation matching this screen, with progress and sensible defaults (3435h2).

## 3. Design system / component library (3435h, 3435g2)
Specify and implement once, used by every studio: typography scale, spacing scale, radii, shadows/elevation, colour semantics (surface/text/accent/success/warning/danger/info), icon sizes and one icon family, buttons, inputs, selects, toggles, sliders/knobs, panels, menus, dialogs, tooltips, toasts, tabs, lists/tables, motion tokens, focus rings, accessibility rules. Living catalogue page; lint check flags raw values outside tokens.

## 4. Microinteractions (3435h)
- Restrained hover/selection states; transitions 120–200 ms only where they help; never delay input.
- Clear feedback for save, import, render and task completion (toast + inline state).
- Keyboard navigation and visible focus everywhere.
- Resizable/detachable panels behave predictably (snap, min sizes, restore).
- Loading skeletons instead of blank regions.
- Reduced-motion and high-contrast modes honoured.
- Performance budget: no interaction may get slower (interaction latency bench before/after).

## 5. Responsive (all design tasks)
Required layouts, each with harness screenshots:
| Display | Requirement |
| --- | --- |
| 1366×768 | compact, fully usable |
| 1920×1080 | standard |
| 2560×1440 | spacious |
| 3440×1440 | effective ultrawide arrangement |
| 125–150% scaling | readable text, no clipped controls |
| multiple monitors | predictable detached windows (+ taskbar-safe, 3435g3) |
Example: the six Create cards wrap to 3×2 or 2×3 on narrow windows instead of squeezing.

## 6. Logo (3435h)
- Reflection bands precisely aligned and evenly spaced (engineered rhythm, consistent band heights and gaps).
- Optical size variants: full reflection ≥48 px; simplified (1–2 bands) at 24–32 px; mark-only or tile at 16 px; hand-tuned pixel grid for 16/24/32.
- Wordmark tuning: custom letter-spacing and relative weights for MONTAGE vs MIRAGE (and small tweaks to letterforms if needed) so it is distinctive, not just a stock font; keep the font licence (OFL) respected for any modified outlines.
- One gradient definition (exact pink and violet tokens) used in logo, UI and marketing.
- Goal: the M is recognisable without reading the name.

## 7. Validation
- Task-based checks: each studio's top jobs completed in the harness (click counts from 3435g2); report before/after.
- Real user testing later (owner + testers) is the final judge: a 10/10 screenshot is not a 10/10 interface.
