# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-tile-sizes-hc-polish-v5
Release: visual polish v5 (3465b) — HOLD (manager 2026-11-10 01:00: last review round of the theme sweep; move into planning/queue only with 3465b)
Lane: A
Size: small
Depends: UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Owns: src/renderer/src/styles.css (media tile overlay rules only: .tile-br, .panel-chips, .dur-badge, .index, compact overrides), src/renderer/src/components/MediaLibrary.tsx (Card only), planning/app/checks/ (one new tile-sizes shot script), planning/reports/FIX-tile-sizes-hc-polish-v5.md, test/ui/baselines/video-* rows this change touches
Must-not-touch: token values --scrim/--on-scrim, src/shared/designTokens.ts, native/, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts; full npm test before the last commit (CSS change, manager rule 2026-11-10 00:50); npm run qa:ui -- --matrix=nightly --only=1366x768@100

# Goal
Close the untested/low items from planning/reports/UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md. All are low severity; no review task follows this one (manager: last review round).

## Checkpoints
1. Add a check script (planning/app/checks/tile-sizes-shot.mjs, run via planning/hw.ps1 check) that, in the Video studio Add media grid, shoots: Compact, Comfortable and Large tile sizes; a tile assigned to P1 + P2 and shared (3 chips) with a 2-digit clip number; keyboard focus on a tile (Tab to its ⋯); in Mirage, Light and hc-light.
   Done when: the shots exist under planning/app/shots/ and you Read every one.
2. If any shot shows the chip group clipped or overflowing the tile, or the wrapped row reaching the PHOTO badge / status dot / ⋯✕ / focus ring: let `.panel-chips` wrap inside itself (flex-wrap) or shorten chips at Compact, using tokens only. Keep the manager decision (one bottom row, wrap upward, never over each other).
   Done when: re-shot, Read both before/after images, no overlap or clipping at any size.
3. Light meter lit state: one shot of the Music transport meter with signal (or the meter test page) in Light and hc-light, Read it; lit vs idle visibly distinct.
   Done when: shot Read and described in the report.
4. Harness truthfulness (low): settings-hc-light baseline shows Theme "Mirage" and High contrast unchecked while rendering hc-light. If the harness can set the real prefs cheaply, do it; else record as known harness limitation in the report.
5. Report planning/reports/FIX-tile-sizes-hc-polish-v5.md with a difference table (element | before | after | fixed), images Read, test output. Commit (git add -f for planning files), subject ending with the agent name.

## Manager decisions
- (builder, FIX-tile-badge-overlap) One bottom row: clip number left, panel chips, length badge rightmost; items that do not fit wrap onto a line ABOVE (row-reverse + wrap-reverse), never over each other.
- --on-scrim / --scrim token values stay unchanged.
- (reviewer) No new UI review after this task; manager signs off from the report.
- The "High contrast (dark themes)" label is handled by planning/queue-hold/3462h1cb-FIX-hc-label-light.md, not here.
