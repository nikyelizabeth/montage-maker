# UIREVIEW-MIX-v3-stereo-focus

Agent: claude-opus
Result: done
Verdict: **PASS** (no high, no medium; 7 lows for the manager)

Journey status: Music mix journey — no regression seen in code. The change is view-only (no project, route, level or sound change).

## Inputs
- Boards read (images): `planning/designs/concept/MixerV3.png`, `planning/designs/concept/MixerV3-live.png`.
- App shots: **none** — harness paused (`planning/NO-APP-HARNESS`); the builder's report lists no shots. Judged from code (commit 113fd3f4b: `mixerStereoFocus.tsx`, `stereoFocusModel.ts`, `MonitorBar.tsx`, `mixerConsole.tsx`, `Mixer.tsx`, `mixer.css`, `src/shared/commands.ts`) against the boards.
- No side-by-side composed (no app image to compose).

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Bass mono on mon-bar | MixerV3.png / -live: "Bass mono" between Mono and Mute, looks enabled | Same place (after Mono, before Mute), shared `Button`, **disabled**; reason on wrapper `title` | Disabled because no engine DSP — truthful (owner rule: never fake a feature). | low |
| 2 | Bass mono reason reachability | — | Reason only in `title` of a `<span>` around a disabled button | A disabled button is not focusable, so keyboard / screen-reader users never get the reason. Suggest `aria-describedby` or a focusable "?" / keep focusable with `aria-disabled`. | low |
| 3 | Mon-bar right-end readout | "● −14.6 LUFS · TP −1.2" (record dot + loudness) | "Field +0.92 · C" chip (master correlation + balance from `loudness.scopes`; "Field —" without reading), opens Tools | Different content in the same slot. Loudness still visible in the VCA row "Mix loudness" (board has it there too), so no info is lost; stereo field is the Top-30 item. Flexible-tier placement. | low |
| 4 | Field chip label | — | "Field +0.92 · C" | "Field" is terse; meaning only in tooltip. Consider "Stereo +0.92 · C" or a small correlation icon. | low |
| 5 | Mix focus banner text | "Unrelated chrome hidden · Esc exits · audio unchanged" | "Add row hidden · Esc exits · audio unchanged" (fullscreen: "Studio bars hidden …") | Wording names what really hides — truthful deviation, accepted. | low |
| 6 | Fullscreen mixer button | MixerV3-live.png: "Fullscreen mixer" at banner right end | `FullscreenMixerButton` at banner right end; "Exit fullscreen" when on (selected) | Matches. | — |
| 7 | Entry to fullscreen outside Live | not drawn | Only Ctrl K (`music.mixerFullscreen`, Tools, held = not in automation, still in Ctrl K); banner then appears with a way out | Discoverable only via Ctrl K outside Live; a View-menu entry would help. Not a board deviation. | low |
| 8 | Menu row in fullscreen | menu row on every screen (owner rule) | `.mx-fill` is `position: fixed` with top = bottom of `.header-row1` (clamped, re-measured on resize) | Kept. Menu popups are portaled `.menu` z-index 200 > mixer 30, so dropdowns draw over the fullscreen mixer. | — |
| 9 | Work-area / taskbar safety | rule | Never OS fullscreen; fills the renderer viewport only | Compliant. | — |
| 10 | Esc order | "Esc exits" | Capture-phase listener exits fullscreen and `preventDefault`s; focus Esc handler (bubble) skips `defaultPrevented` → one Esc per layer; ignored inside inputs/menus/dialogs | Correct. | — |
| 11 | 1366×768 | — | `.mx-monbar` is `flex-wrap: wrap`; two more items (Bass mono, Field chip) | At 1366 the mon-bar likely wraps to a second row, costing ~28 px of fader height. Unverified (harness paused). | low |
| 12 | Fullscreen visual | not on boards | Not verified in any theme (harness paused); `position: fixed` would misplace if an ancestor gets `transform`/`contain` | Needs one harness shot when the harness resumes. | low |

Clip-content rule: not applicable (mixer strips; no clips touched). Shared components: only `Button` from `../../ui`; tokens only (`--bg`, `--muted`, `--danger`, `--warn`). Command registry: one command, registered through `registerCommands`, defined in `src/shared/commands.ts`. No duplicate controls (Fullscreen button appears only in the banner).

## MISSING
- None against the boards. LUFS/TP readout at the mon-bar right end is replaced by the Field chip (item 3) — reason: loudness already shown in the VCA-row "Mix loudness"; Flexible tier.

## Lows for the manager (not queued — no high/medium, so no FIX task)
1. Bass mono reason not reachable by keyboard / screen reader (item 2).
2. Field chip label terse (item 4).
3. Fullscreen mixer has no View-menu entry outside Live (item 7).
4. Mon-bar wrap at 1366×768 unverified (item 11).
5. Fullscreen mixer needs one harness shot (Mirage + one light theme) when NO-APP-HARNESS is lifted (item 12).
6. Mon-bar right-end readout differs from board (item 3) — accept as Flexible.
7. Banner wording differs from board (item 5) — accept as truthful.

## Checks
No commands needed for a review (no product code changed). Harness paused.

Manager: SIGNOFF requested.
