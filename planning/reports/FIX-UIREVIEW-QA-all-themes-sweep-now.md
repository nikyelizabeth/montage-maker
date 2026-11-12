# FIX-UIREVIEW-QA-all-themes-sweep-now — report

Agent: claude-opus
Result: done
Release: 1.6.9 (lane A)

## Journey status
No journey stage changed. Video "Add media" and Music transport stay usable in every theme; this is a token/theme fix only.

## What and why
Fixes from UIREVIEW-QA-all-themes-sweep-now (planning/reports/UIREVIEW-QA-all-themes-sweep-now.md):
1. **MEDIUM, fixed.** Video media-tile badges on the dark picture scrim inherited the theme text colour (`--text`, `--muted`), so on Light / HC-light they were dark-on-dark. New token `--on-scrim: #ffffff` (styles.css `:root`, mirrored as `ON_SCRIM` in src/shared/appearance.ts) used by `.index`, `.dur-badge`, `.hover-actions button`, `.chip-mini.shared`, `.layout-box-no` (preview panel number on the same scrim) and the left-region Library card `.badge` (was `--text` on a 0.65 scrim). Their `rgba(0, 0, 0, 0.6)` literals now use the design system's existing `--scrim` (ui/tokens.css, 0.65) instead of a new token.
2. **LOW, deferred (layout).** The doubled "shared" label in dark themes is the length badge (`.dur-badge`, "2.0s", `bottom:6px; right:6px`) painting under the panel chips (`.panel-chips`, same anchor). Both are visible elements, not a hidden one still painting, so it is a layout overlap, not a token issue. See "Not done".
3. **LOW, fixed.** Light idle meter segments (`.transport-meter-bar` at opacity 0.22) measured **1.22–1.36:1** against the transport surfaces (below the 1.5:1 bar the task set). New token `--meter-off` (0.22 in dark themes, unchanged; **0.5 on Light / HC-light**), mirrored as `METER_OFF_OPACITY`. Now **1.60–2.12:1**. Lit segments stay at opacity 1, so lit vs idle remains clearly different.

Codex decision (claude-opus): the first attempt added a new `--scrim` in styles.css. It collided with the design system's `--scrim` (ui/tokens.css, used by modal backdrops) and changed every dialog/settings/profile backdrop (qa:ui: 24 high visual fails, e.g. `profile-light 89.35%`). Fixed by reusing the shared `--scrim` (0.65, slightly darker than 0.6, so contrast only improves) and adding a test that styles.css never redefines `--scrim`. The re-run had 0 blocking.

Touched modules: renderer styles (tokens + media-tile overlay rules + meter segment opacity), src/shared/appearance.ts (values only), test/themeContrast.test.ts. No layout, no main/native/export code.

## Difference table
| Element | Before | After | Status |
|---|---|---|---|
| Tile index "1"/"2", Light + HC-light | dark text on dark scrim, unreadable | white on scrim, readable (video-light / video-hc-light shots Read) | fixed |
| Tile "shared" chip, Light + HC-light | `--muted` dark grey on scrim, unreadable | white on scrim, readable | fixed |
| Tile length badge "2.0s", Light | dark on dark | white on scrim (still partly under the chip, see item 2) | fixed (ink) |
| Tile hover ⋯/✕ buttons, Light | inherited button text on scrim | white on scrim | fixed |
| Preview panel number `.layout-box-no`, Light | inherited `--text` on scrim | white on scrim | fixed (not shot: Layout step) |
| Library side-panel card badge, Light | `--text` on 0.65 scrim | white | fixed (not shot) |
| "shared" chip overstruck (all themes) | "shared" over "2.0s" | unchanged: two badges share bottom-right | MISSING: layout work, deferred (Not done) |
| Light idle meter segments | 1.22–1.36:1, very pale | 1.60–2.12:1, clearly visible (music-light / music-hc-light baselines Read, audio "ready, 48 kHz") | fixed |
| Dark-theme tiles | `--text` near-white | `--on-scrim` white | unchanged look (tiny pixel change) |

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts test/appearance.test.ts` → `tests 31, pass 31, fail 0`. New: "badge ink on the picture scrim reads over any picture, in every theme (4.5:1 over white, grey and black)" and "every theme: idle ("off") level-meter segments stay visible on the transport surfaces". Logged: `light low on panel-2: 1.72 (at 0.22: 1.27); light mid on panel-2: 2.01 (at 0.22: 1.33); light high on panel-2: 1.60 (at 0.22: 1.22)` (bg/panel 1.64–2.12).
- `npm run build` → built (renderer, main, preload).
- `npm run qa:ui -- --matrix=nightly --only=1366x768@100` (after the --scrim fix): `qa:ui: PASS (pass 523, fail 9, untested 5, blocking 0)`. The 9 medium visual fails: video-mirage/studio/gray (tile ink + run-dependent header estimate "~1–4 s" vs "~up to 3 s"), music-* (audio engine state differs per run, known harness issue), jobs-studio 0.24% (pre-existing in the run before this change).
- Baselines: `npm run qa:ui -- --matrix=nightly --only=1366x768@100 --update-baselines` → `qa:ui: PASS (pass 532, fail 0, untested 5, blocking 0)`. Committed only the rows this change touched: `video-*-1366x768@100.png` (8 themes) + `music-light` / `music-hc-light-1366x768@100.png` (idle meter). The other rewritten rows (combined-*, jobs-*, music-pink: run-dependent state, not this change) were restored with `node planning/app/restore-baselines.mjs`.

## In-app checks (shots Read)
planning/app/shots/qa-ui/video-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png (all 8 Read; badge ink readable in every theme), music-light / music-hc-light (one run had audio "unavailable", no meter row; the baseline run had audio ready and the new idle segments are visible: test/ui/baselines/music-light-1366x768@100.png, music-hc-light-1366x768@100.png Read).
Before images Read: test/ui/baselines/video-light-1366x768@100.png and video-mirage-1366x768@100.png at HEAD a0e8a9fa.

## Not done / follow-ups
- Tile badge overlap (item 2): `.panel-chips` and `.dur-badge` are both anchored bottom-right of the media tile (styles.css `.panel-chips`, `.dur-badge`). Proposed fix: lift `.panel-chips` above the length badge (e.g. `bottom: 22px`) or put both in one flex row. Layout work, out of this task's scope; the review (3462h1b) decides whether to queue it.
- Harness evidence issues (from the review, not fixed here): Settings select shows "Mirage" because qa-ui-harness sets data-skin directly; Music baseline audio state differs per run/theme; the header export estimate text ("~up to 3 s") is not frozen by STABILIZE. Belong to a harness task.
- Out of scope (record only): Settings search placeholder clipping (layout); Studio/Hardware look close to Mirage (theme design, 3435h).
- Cosmetic: the `/* design-check-allow: legacy literal… */` comments are left on the five `background: var(--scrim)` lines (the edit tool could not match those comment bytes); `.chip-mini.shared`'s old `color: var(--muted)` is overridden by the later on-scrim rule.

## Commits
- 9ad725a3 cp1+2: on-scrim ink, Light meter-off, contrast tests
- (cp3) baselines video-*-1366x768@100, report, review queue file, STATE, Status done

## Queue
- planning/queue/3462h1b-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md (Opus review).
