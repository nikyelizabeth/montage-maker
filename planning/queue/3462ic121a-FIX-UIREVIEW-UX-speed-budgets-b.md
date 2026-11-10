# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-UX-speed-budgets-b
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-UX-speed-budgets-b
Owns: src/renderer/src/ui/ui.css, src/renderer/src/components/lazyViews.tsx (padding token only), test/hubSkeleton.test.ts, planning/app/checks/ux-skeleton-shots.mjs (new, optional), planning/app/shots/ux-skeleton-*, planning/reports/FIX-UIREVIEW-UX-speed-budgets-b.md, planning/queue (the review file 3462ic121b already exists; add none unless partial)
Must-not-touch: src/main/, native/, scripts/perf, baselines, planning/reports/fidelity/SIGNOFF.md, protected/encryption code, appearance.ts semantics (other prefs)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/hubSkeleton.test.ts; full npm test before the commit (CSS change, manager rule 2026-11-10 00:50)

## Goal
Fix the medium finding from planning/reports/UIREVIEW-UX-speed-budgets-b.md. Settings › Accessibility "Reduce motion: On" sets `:root[data-reduce-motion='true']`, but the skeleton pulse (`ui-pulse` on `.ui-skeleton-line` and `.hub-recent-loading`, ui.css:493-512) is switched off only by the `prefers-reduced-motion` media query. With Windows animations on and the app pref On, the Recent cover skeleton and the shared Skeleton keep pulsing.

## Platform fit
Reuses: shared Skeleton, existing reduce-motion attributes (`data-reduce-motion`, `data-motion`).
Registers: nothing new.
Specialised: none.
Tests: CSS assertion in hubSkeleton.test.ts; transient skeleton screenshots.
New shared pattern?: no.

## Checkpoints
1. In ui.css, stop the pulse for `.ui-skeleton-line` and `.hub-recent-loading` under `:root[data-reduce-motion='true']`. Keep the media-query rule, but have it not apply under `:root[data-reduce-motion='false']`, the same way tokens.css handles explicit true/false overriding Windows. Done when hubSkeleton.test.ts asserts both selectors (`data-reduce-motion='true'` → animation none; media query scoped by `:not([data-reduce-motion='false'])`) and passes, and typecheck is clean.
2. Low, optional, same commit if trivial: replace the inline `style={{ padding: 16 }}` in lazyViews.tsx with a spacing token (class using `var(--space-*)`). Done when no raw px remains in lazyViews.tsx.
3. Evidence: capture the transient skeleton. Delay the cover read or chunk load in an isolated TEMP profile (test hook / CDP, never product behaviour), then shoot the Recent skeleton in Mirage, Studio, Hardware, Light, Gray, Pink and High contrast at 1440x900, and once at 1366x768. Also shoot a project WITHOUT a cover after loading, to show the blank gradient tile (the reviewer saw a near-black frame in ux-speed-home-1 and could not tell which it was). Read every shot. Done when the shots exist under planning/app/shots/ux-skeleton-* and the report lists them. If a capture can't be done, say so (`partial` for this checkpoint), never claim it.
4. Full npm test, then commit (subject ends with agent name). Update STATE, report, log. The review 3462ic121b follows.

## Manager decisions (inherited)
- Review findings: medium = Reduce motion pref not honoured by `ui-pulse`; lows = inline padding px, no transient/theme evidence, possible pulse-forever if `projectCover` never settles (do NOT add a timeout in this task; note only), re-pulse after each open (accepted, no change).
- No change to `appearance.ts`, the Accessibility setting UI or the `data-motion` setup pref.
- No baseline refresh unless a qa:ui diff is caused by this CSS change and explained.
- A new independent review planning/queue/3462ic121b-UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b.md must follow (already queued).
