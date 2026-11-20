# FIX-R12b-strip-sidechain-review — Key source picker readable when the key does not play

Agent: claude-opus
Result: done

## Journey status
Music Studio mix journey "duck music under a voice" unchanged and still passing (picker pick, one undo step, K mark, export ducking untouched); this fixes the readability of the not-playing state found by UIREVIEW-R12b-strip-sidechain-finish.

## What / why
Touched modules: Music Studio insert editor (`src/renderer/src/components/music/fx/InsertEditor.tsx` `KeySourceControl`), its stylesheet (`insertStrip.css`), the jsdom test and the review harness. No shared/engine change.

- The Key source cell is now two grid columns wide (`data-wide`), three while a stored key does not play (`[data-problem]`), so the closed select shows the whole label.
- The closed label of a stored key that does not play reads `<track> — not playing` (`Missing track — not playing` when the track is gone).
- Warning state uses the shared `Select`'s own `error` prop (no new colours): `is-error` border (`--state-error`), `aria-invalid="true"`, and the reason as the field note, which is also its accessible description (`aria-describedby`). The tooltip `Not playing: <reason>` stays. The stored key is kept.
- Key source cell gets `padding-inline-end: var(--space-2)` so the select (and its focus ring) sits a full 8 px from the next parameter's label.

Codex decision: used the shared field's error state rather than a custom warning colour — it is the existing component pattern with tested contrast in all themes, and a key the engine ignores is a configuration problem the user must fix.

## Before / after
| Element | Before (UIREVIEW shots) | After |
|---|---|---|
| Closed select, missing key, 1366x768 | "Missing t" clipped (93 px cell) | "Missing track — not playing" whole (text 171 px, room 231 px) |
| Closed select, missing key, 1440x900 | clipped | whole (171 / 231 px) |
| Warning styling | none, reason only in tooltip | red field border, aria-invalid, reason note "The key source track does not exist" under the field, tooltip kept |
| Gap select → "Key high-pass" | 4 px, focus ring nearly touching | 8 px (measured, same row) |
| Picker with no problem | 1 column | 2 columns, no error state |

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stripKeySource.test.tsx`: tests 3, pass 3, fail 0 (new assertions: exact closed text `Missing track — not playing`, `data-wide`, `is-error`, `aria-invalid="true"`, note text via aria-describedby; no error state when no problem).
- `npm run typecheck`: clean.
- `npm run build`: ok.
- Full `npm test`: tests 5322, pass 5314, fail 0, skipped 8.
- Harness `planning/hw.ps1 check planning/app/checks/uireview-strip-sidechain-key.mjs 1366x768`: passAll true, 41 shots. New checks: "compressor: >= 8 px from the select to Key high-pass (or next row)" PASS; "gate: closed select shows its whole label, warning (error) state, >= 8 px to Key high-pass" PASS (`textW 171, availW 231, invalid true, gap 8`). First 1366 run (two columns only) FAILED this check (171 > 148) → three columns while a problem is shown.
- Same at 1440x900: passAll true, 41 shots (first attempt hit "DevTools call did not finish in 30 s" after the 4th check; rerun clean).

## Shots read
planning/app/shots/strip-sidechain-review-gate-missing-{mirage,light,hc}-{1366x768,1440x900}.png: "Missing track — not playing" fully visible, red border and reason note readable in all six; Key high-pass label clear of the select.

## Deviations / follow-ups
- No second UIREVIEW (review-loop cap, manager decision). None queued.
- A very long track name can still exceed three columns; the tooltip and the note carry the full reason.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was done. Fix 677b91298 is on HEAD (`git merge-base --is-ancestor 677b91298 HEAD` exit 0); `node --import ./test/ts-hooks.mjs --test test/stripKeySource.test.tsx` re-run: tests 3, pass 3, fail 0. No code change; review-loop cap, so no new task. Result: done.
