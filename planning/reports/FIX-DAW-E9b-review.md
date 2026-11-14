# FIX-DAW-E9b-review
Agent: claude-opus
Result: done
Journey status: unchanged/complete — Music Studio clip stretch + warp marker journey passes end to end in the in-app check (2 s -> 4 s -> marker at original 0.5 s plays at 1.5 s, 2.5x -> 5 s; two undos back to 2 s). No regression of the UIREVIEW-DAW-E9 / -fix items.

## What / why
UI-only fix of the UIREVIEW-DAW-E9b findings in the Music Studio Clip tab "Stretch & pitch" warp-marker rows. Touched module: `src/renderer/src/components/music/ClipStretchControls.tsx` (renderer UI, shared `TextField`/`Button`/`ui-inspector-row` only; no new control, no CSS, `src/shared/music/clipStretch.ts` behaviour unchanged). Check script `planning/app/checks/daw-e9-stretch.mjs`, help page `docs/help/music/time-stretch.md` + 2 images.

- `WarpRow`: the marker text is now the field's own label line ("Marker N · Original X s · Plays at (s)"), so a marker row is label-over-input + button, exactly like the main Stretch row (same `ui-inspector-row`, centred). Button renamed "Remove marker" with `aria-label="Remove marker N"`.
- Accessible names: the field's name is its (unique) visible label; buttons unique via aria-label. Codex decision: no separate short aria-label on the field, because an aria-label that differs from the visible label breaks "label in name" (WCAG 2.5.3).
- Add marker remembers the new marker's base sample; that row `scrollIntoView({ block: 'nearest' })` and focuses its field once.
- Precision: one formatter `secs()` for Original and Plays at — at most 3 decimals, trailing zeros trimmed ("0.5", "1.5"). Codex decision: trimmed instead of fixed 3 decimals, because "1.500" is clipped by the narrow inspector number field (seen in the first re-shoot: "1.50C"). Typed text is normalised on blur when valid, and after Apply/undo (edit dropped) the field shows the stored value again.

## Commits
- see Output line in CODEX-TASK / CODEX-LOG (single commit for this fix).

## Tests (real output)
- `npm run typecheck`: `> tsc --noEmit` (no errors).
- `node --import ./test/ts-hooks.mjs --test test/clipStretch.test.ts`: `ℹ tests 7 ℹ pass 7 ℹ fail 0`.
- `npm run build`: client built in 1.40s, no errors.
- In-app `planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs`: `"pass": true`, with new assertions: `"afterAdd": { "inside": true, "focused": "insp-clip-warp-target-0" }`, `"namesUnique": true` (names: Stretch (× length), Pitch (semitones), Quality, Apply stretch, Remove stretch, Add marker, "Marker 1 · Original 0.5 s · Plays at (s)", "Remove marker 1"), `"wordingOk": true`, typed "1.50" -> `"targetAfterBlur": "1.5"`, after Apply `"target": "1.5"`, summary 240000 samples, Length 5 s; kept: `"inView": true`, `"labelsOk": true`, `"focusOk": true`, `"bigOk": true`, 7 themes, undo 5 s -> 4 s -> 2 s.
- Check note: the check dispatches `focusout` directly to test the blur normalisation (the harness window may not own OS focus, so `blur()` fires no event).

## Screenshots (read)
planning/app/shots/daw-e9-stretch-edited-1366x768.png (NEW: edited-but-not-applied, Apply stretch enabled, marker row fully visible), daw-e9-stretch-mirage-1440x900.png, daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e9-stretch-focus-mirage-1366x768.png. Read: edited, 1440x900, light, hc.
Help images: docs/help/music/images/clip-stretch.png <- 1440x900 shot; clip-stretch-warp.png <- edited shot.

## Review table
| # | Element | Review | Now | Fixed? |
|---|---|---|---|---|
| 1 | Marker row alignment (medium) | text, field, Remove on three baselines | marker text is the field's label line; label-over-input + button, same as the Stretch row (1440x900 + edited shots) | fixed |
| 2 | Remove vs Remove stretch (medium) | look-alike "Remove" | "Remove marker" | fixed |
| 3 | Accessible names (medium) | repeated "Plays at (s)" / "Remove" | "Marker 1 · Original 0.5 s · Plays at (s)", "Remove marker 1"; check namesUnique true | fixed |
| 4 | New row cut at 1366x768 (low) | half cut after Add marker | row scrolled into view + field focused (check inside:true; edited shot shows full row) | fixed — the 7 theme shots still show the field cut at the panel bottom because the check deliberately scrolls the heading to the top for the main-row inView assertion; not the Add-marker flow |
| 5 | Precision (low) | "0.500" vs "1.5" | both via one formatter: "0.5" / "1.5"; typed "1.50" -> "1.5" on blur | fixed (trimmed, see decision) |
| 6 | Wording (low) | "source X s" | "Original X s"; help page in sync | fixed |
| 7 | Help images (low) | re-take + edited-not-applied shot | both re-taken; new edited shot | fixed |
| — | Must not regress | heading, Remove stretch, inView, focus ring | all asserted true in the check | kept |

## Follow-ups
- planning/queue/3580b1b-UIREVIEW-DAW-E9b-fix.md (independent review; review-loop cap: last round, further polish -> queue-hold).

## Deviations
- none outside Owns. Dirty planning files present on entry (CODEX-LOG/REPORT/TASK, CURRENT-RULES, shots, design map, queue deletions by the runner) were not committed except the files this task owns plus CODEX-TASK/CODEX-REPORT/CODEX-LOG bookkeeping.
