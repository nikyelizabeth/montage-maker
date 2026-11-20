# UIREVIEW-R12b-strip-sidechain-finish — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL (one medium)** — the picker works, sits in the right place, is one undo step, keyboard-reachable with a visible focus ring and clean under axe; but a stored key that does not play is shown as "Missing t" in the closed list (the "(not playing)" part is cut off at both sizes, every theme), so the most important state is invisible unless the user hovers/focuses or opens the list. One fix task queued: `planning/queue/3712aab1a-FIX-R12b-strip-sidechain-review.md`.

Journey status: Music Studio mix journey "duck music under a voice" unchanged (review only; no product code touched).

## Scope and evidence
No board exists for this control (builder compared against the existing insert-editor grid); reviewed against that grid, the other insert editors (Look-ahead select, Key input segmented), docs/spec/ux-guidelines.md and the owner rules (all themes, help text out of the way, honest UI).

Builder shots Read: `strip-sidechain-key-picker-mirage-1366x768.png`, `-pink-1440x900.png`.

Own re-shoot: new review check `planning/app/checks/uireview-strip-sidechain-key.mjs` (desktop mode, fresh isolated profile, no export). Music track: compressor (no key) + gate whose stored key names a missing track; Voice track as the source. 41 shots per size, `planning/app/shots/strip-sidechain-review-<state>-<theme>-<size>.png`, states `comp-none`, `comp-voice`, `gate-missing`, `gate-voice`, `gate-none` (7 themes each) plus `focus` and `bypassed` (mirage/light/hc).

Run output (real):
- 1366x768: `passAll: true`, 11/11 PASS (incl. `axe: no critical violations in the effects dialog []`).
- 1440x900: 10/11 PASS; the one FAIL was my own axe root selector (`"no root"`), fixed and re-run at 1366 (above). All functional checks passed at 1440.

Measured facts (both sizes): picker immediately after Key input (`afterKeyInput: true`); options `None, Voice` (the keyed track itself not offered); pick → Key input External + K mark + thumb label "Compressor curve, key from Voice"; **one** Ctrl Z → None + Self + no mark; bypass → mark stays, colour `rgb(156,162,178)` vs active `rgb(255,79,154)`; dangling gate key → shown `Missing track (not playing)`, tooltip/aria-description `Not playing: the key source track does not exist`, no mark; gate None removes the "(not playing)" item; Tab order `Self → Key source → Key high-pass`, `:focus-visible` with `solid 2px` accent outline; keyboard focus opens the tooltip (tooltips.ts focusin). Select box 93x28 px; gap to the "Key high-pass" label 4 px.

Shots Read by me: comp-none mirage 1366, comp-voice light 1366, gate-missing hc 1366, gate-missing hardware 1440, gate-voice gray 1440, bypassed hc 1366, focus mirage 1366.

## Difference table
| element | expected | app | severity |
|---|---|---|---|
| Stored key that does not play (closed select) | state readable at a glance: "(not playing)" or a warning mark on the control | "Missing t" — label clipped by the 93 px select at 1366 and 1440, all themes; no warning styling; reason only in tooltip | **medium** |
| Picker placement | next to Key input | directly after Key input, same row, Tab order Self → Key source → Key high-pass | ok |
| Undo | one step | one Ctrl Z restores None + Self + no mark | ok |
| Keyboard / focus | Tab reachable, visible ring, native arrows/Enter | reachable, 2 px accent ring, native select (arrows/typeahead/Enter) | ok |
| Reason for a non-playing key | readable | tooltip on hover AND keyboard focus; aria-description for screen readers | ok (but see medium above: hidden until hover) |
| a11y | no critical violations | axe on the insert strip: [] (no violations at all) | ok |
| K mark | visible, grey when bypassed | accent K top-left of the thumb; muted grey when bypassed (computed colour) | ok |
| Spacing to "Key high-pass" | grid gap like neighbours | 4 px; the focus ring nearly touches the label (light/mirage focus shots) | low (builder already listed it as polish) |
| Label style | same as neighbouring controls | "Key source" uses the field label (like Look-ahead); "Key input" above uses the small centred segmented label — mixed in one row | low (existing pattern) |
| None keeps Key input External (gate-none shots) | understandable | External with no source reads oddly; by design (no key connected = self) and documented in help | low |
| Themes (7) | readable everywhere | label, value, select and K mark readable in mirage/studio/hardware/light/gray/pink/hc shots read | ok |
| Mixer EFFECTS chips | — | no key/warning hint on the docked mixer's "Comp"/"Gate" chips; only the dialog thumb shows K | low (not in scope of the task) |

## MISSING
- none (no board; nothing the builder declared missing).

## Usability (owner philosophy)
- No duplicate controls, no look-alike buttons; the picker is Secondary tier (inside the insert editor), correct.
- Ctrl K: insert parameters are not registered there (consistent with the other insert parameters) — not a finding.
- No explanation text added to the UI; help lives in the tooltip and the help page — follows the help-text rule.

## Follow-ups
- `planning/queue/3712aab1a-FIX-R12b-strip-sidechain-review.md` (opus): fix the clipped not-playing state (medium) and the 4 px spacing (low, same cell). Not a blocking/major defect, so no second UIREVIEW is queued (review-loop cap); the fix task self-reviews with shots.
- Low items (label style mix, External after None, mixer chip hint) left for the polish backlog; not queued.

## Deviations
- Owns lists only the report and `strip-sidechain-*.png`; I also added the review-only check `planning/app/checks/uireview-strip-sidechain-key.mjs` (planning/, no product code) because the existing check shoots only the picked compressor state, and the queue fix file (template step 3). Review shots are named `strip-sidechain-review-*` (inside the Owns glob).
- Working tree was dirty on entry (docs/MAP.md and many planning/app/checks + shots of other tasks): left untouched and not committed.

## Manager: delete
- none

## Re-promotion note (2026-11-20, claude-opus)
Task was promoted again after it was finished. Review commit 57e881948 and fix 677b91298 are on HEAD (`git merge-base --is-ancestor 677b91298 HEAD` exit 0); fix confirmed in source (`InsertEditor.tsx:76` "— not playing" label, `:83` `data-wide`/`data-problem`). Re-run `node --import ./test/ts-hooks.mjs --test test/stripKeySource.test.tsx`: tests 3, pass 3, fail 0. No re-shoot (the fix task already shot and read the post-fix gate-missing images at both sizes), no code change, no new fix task (review-loop cap reached). Result: done. Entry tree was dirty (planning/app shots/checks, docs/HEALTH.md, journeys results, planning/CODEX-TASK.md of other tasks): not committed.
