# UIREVIEW-UX-export-estimate-why-this-strategy — independent UI review

Agent: claude-opus
Result: done
Verdict: **PASS** (no high or medium differences; 4 low notes, no fix task queued)

## Journey status
Video / Music Video export after a sound-only change: the Export window's Estimate details show "How it’s made: Reused picture" with the reason behind the "i"; the first export shows "Rendered". No regression seen in any shot.

## What was reviewed
- Board: planning/designs/concept/ExportV2.png (read).
- App shots (all read, builder's harness, isolated data): planning/app/shots/ux-export-strategy-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, -hc-1440x900.png, -full-mirage-1366x768.png, -popover-mirage-1366x768.png, -popover-mirage-1440x900.png. Every theme was read at 1366x768; hc and the popover also at 1440x900. No new shots were needed.
- Code read only for UX facts: src/renderer/src/components/ExportEstimate.tsx:28-58 (`STRATEGY_LABELS`, `strategyItems`, `EstimateStrategy`), InfoTip.tsx (a real `<button>` with Escape/outside dismiss returning focus).

## Board vs app
| element | board | app | difference | severity |
|---|---|---|---|---|
| Strategy line | not on the board (board only has the footer "Estimated size 1.2 GB · about 3 min on this PC") | "How it’s made  Reused picture (i)" as one row of the Estimate details list, after Export time | Flexible-tier addition, as the task allows; same label/value typography as the rows around it | none |
| Footer estimate | "Estimated size … · about 3 min on this PC" bottom-left | "≈ 94.3 KB · up to 2 s · 29.3 GB free · Estimate details" bottom-left | unchanged by this task (3511c1a); no duplicate strategy text in the footer | none |
| Reason text | — | only in the "i" popover ("The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded.") | matches the owner "help text out of the way" rule | none |
| Popover placement | — | opens under the "i", inside the window at both sizes, covers the File size / Temporary / Peak values while open | normal popover overlap, dismissable | none |
| Rest of the window | 3-column export page with render queue | Normal/Advanced export window | pre-existing, outside this task (3514l) | n/a |
| Menu row | — | File Edit View Media AI Tools Window Help present above the dialog | owner rule met | none |

## UX check
| check | result | note / severity |
|---|---|---|
| Short line, right tier (Secondary) | yes | one short label inside the collapsed "Estimate details" disclosure; not in the always-visible summary — Secondary tier |
| Explanation only in the "?"/"i" popover | yes | no paragraph added; reason sentence only in the InfoTip |
| Truthful label per strategy | yes for remux ("Reused picture", reason says nothing re-encoded; Stages say "Adding the sound to the cached picture without re-encoding") and full ("Rendered", Stages show Preparing/Joining/Composing and encoding) | low: no shot shows copy ("Joined from rendered scenes") or the several-outputs form "a.mp4: … · b.webm: …"; covered by test/exportEstimateStrategy.test.tsx only |
| Readable in every theme | yes | mirage, studio, hardware, light, gray, pink, hc all legible, "i" visible (hc has outlined "i"). low: studio/hardware shots look almost identical to mirage — their skins only remap near-black surface tokens (styles.css:92-106), so this is expected, not a missed theme switch |
| Keyboard-reachable popover | yes by component (InfoTip is a `<button>`, Escape returns focus) | low: no harness shot of keyboard focus on this particular "i" |
| No duplicate of the estimate chip | yes | strategy appears only in the details list, not in the footer/studio-bar chip |
| Long text in working UI | pre-existing | low, pre-existing and outside this task: the "Stages run one after another…" and "Disk space by drive" paragraphs inside Estimate details are long; candidates for a later "i" move (visual polish v5), not caused by this change |

## Low notes (no fix task; for the manager / polish backlog)
1. Add a harness shot of the copy strategy and of a two-output export to the builder's check when a later task touches it.
2. Add a keyboard-focus shot (Tab to the "i", Enter opens) in a later harness pass.
3. Studio/Hardware near-identical to Mirage in this dialog: expected from the skin definitions.
4. Pre-existing long paragraphs in Estimate details (Stages note, Disk space note) — polish backlog.

## Commits
- this commit: report only (no product code changed).

## Follow-ups
None queued (PASS). Manager writes the SIGNOFF line.
