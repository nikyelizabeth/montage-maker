# MX5c1a2-strip-slots-harness-selfreview

Agent: claude-opus
Result: done

## Journey status
The Music Studio "Effects on <track>" dialog now works at 1366x768 (100/125/150 %) in every theme with no regression. Plugins… and Close stay reachable. The dialog opens focused on what the user clicked. A refused send's reason is visible even when the body is scrolled down to Sends.

An earlier run of this task was blocked because electron.exe was missing. It has been restored, so this run did all checkpoints.

## Commits
- 3f1e2a63f cp1: fixes to the harness check `planning/app/checks/uireview-mx5c.mjs`:
  - Dialog geometry is compared against `innerWidth/innerHeight`. Rects of a zoomed root are already in viewport px: the dialog width grows 529 → 655 → 782 at 100/125/150 %. The old `/zoom` math reported `inside:false` and `visible:false` while the 150 % shot shows the footer on screen.
  - A second return is added. With one return, "Add send" disappears after the first send, so the refusal could not be injected (`"no send-add"`).
- 11deff5e1 cp3: `InsertStrip.tsx` StripSlotsDialog scrolls the refusal line into view (`scrollIntoView({ block: 'nearest' })` when `why` changes). Also a render test in `test/stripSlots.test.tsx`, and the check now scrolls the body to the bottom before injecting.
- The final commit holds this report, the shots and the CODEX-REPORT/LOG entries.

## Checkpoint 1: harness (`hw.ps1 check planning/app/checks/uireview-mx5c.mjs`, after `npm run build`)
Final run output (excerpt):
- `dialog100`: inside true; close {y 695, bottom 727, visible true}; plugins visible true; body scroller 737/591.
- `dialog125`: inside true; close {bottom 737, visible true}; plugins visible true.
- `dialog150`: inside true; close {bottom 731, visible true}; plugins visible true.
- `focusOnOpen`: `insert-add`. `chipFocusOnOpen`: `insert-open:compressor`.
- `chipRing-mirage/light/hc`: `{ focusVisible: true, outline: "solid 2px", offset: "-2px" }`.
- `refusal`: `{ text: "a send goes to an aux return", scrolledTo: 146, scrollTopAfter: 0, onScreen: true }`.
- `escape`/`chipEscape`: closed, focus back to `mixer-chip-open`. `sendEscape`: focus back to `mixer-sendbar`. `ctrlK`: opened "Effects on Audio 1".

## Checkpoint 3: refusal while scrolled
Before the fix, the same scrolled run reported `{ scrolledTo: 146, scrollTopAfter: 167, onScreen: false }`: the line at the top of the body was out of view. After the fix it reports `scrollTopAfter: 0, onScreen: true`. Render test: the refusal calls `scrollIntoView({ block: 'nearest' })` exactly once.

## Checkpoint 2: self-review (fidelity table)
Shots read: dialog-refusal-mirage, dialog-light, dialog-hc, dialog-mirage-150, chipring-mirage, chipring-light. The hc ring was checked by the harness values above. Shots are in `planning/app/shots/uireview-mx5c-*-1366x768.png`.

| Element | Before (MX5c1 UIREVIEW) | After (these shots) | Fixed |
|---|---|---|---|
| Footer Plugins…/Close | off screen with the compressor editor open (dialog scrolled as a whole) | pinned under the scrolling body at 100/125/150 % in mirage, light and hc | yes |
| Refusal line | at the end of the body, off screen | first line of the body, and scrolled into view when the body was scrolled down | yes |
| Focus on open | Inserts section toggle | "+ Insert" from the "+" chip; the compressor name from its chip | yes |
| Chip focus ring | clipped by the chip row | full inset 2px ring around "Comp" in mirage and light (hc by values) | yes |
| Themes | n/a | light: panel and editor readable, accent ring visible; hc: borders and grid strong | ok |
| Refusal text style | n/a | small and starts lowercase ("a send goes to…"); the message comes from the shared model | minor, not fixed (src/shared is Must-not-touch) |
| "+ Insert" focus ring | n/a | in the refusal shot (body at the top) the focused select's ring is cut by the body's bottom edge | minor, cosmetic; polish backlog |

## Tests
- `node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx`: tests 7, pass 7, fail 0.
- `npm run typecheck`: ok (no output).
- `npm run build`: ok.
- Full `npm test`: tests 4866, pass 4859, fail 0, cancelled 0 (7 skipped).
- `npm run docs:map:check`: reports "docs/MAP.md is stale". I regenerated it to look: the only differences come from files outside this task (native/audio-service `build-as/` +2, test foundations/web counts). My change adds no files. The map was put back to the committed content by hand; `git restore` and `git checkout --` were refused in dontAsk. The runner's MAP regeneration will pick it up.

## Deviations
- Pre-existing dirty planning/* paths from entry (runner-managed CODEX-*, check scripts with line-ending changes) were not committed.

## Re-run 2026-11-18 (claude-opus, re-promoted after completion)
The runner promoted this task again (queue/3499v03a) after it was done in 250e92cf5. Nothing was redone or changed in source. The harness check was re-run as evidence:
- `hw.ps1 check planning/app/checks/uireview-mx5c.mjs`: `dialog100/125/150` inside true, close and plugins visible true (bottoms 727/737/731 at vh 768); `focusOnOpen` `insert-add`; `chipFocusOnOpen` `insert-open:compressor`; `chipRing-mirage/light/hc` `{ focusVisible: true, outline: "solid 2px", offset: "-2px" }`; `refusal` `{ text: "a send goes to an aux return", scrolledTo: 345, scrollTopAfter: 0, onScreen: true }`; escape/chipEscape/sendEscape restore focus; ctrlK opened "Effects on Audio 1".
- Refusal shot read again (`uireview-mx5c-dialog-refusal-mirage-1366x768.png`): the refusal line is the first line of the body and on screen; Plugins…/Close pinned in the footer. Refreshed `uireview-mx5c-*` shots committed.
- No tests run (no code change).

## Follow-ups
None queued (size small, self-review; minor polish only). Polish backlog candidates: refusal sentence case in the shared model message; the "+ Insert" focus ring being cut at the body's bottom edge.
