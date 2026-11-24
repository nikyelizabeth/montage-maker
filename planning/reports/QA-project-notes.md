# QA-project-notes

Agent: Claude
Result: done

## Verdict
No critical or high issues open. One medium process finding: `health:check` fails (see below). It is mostly not caused by project notes.

## Results (actual output)
| Check | Result |
|---|---|
| `npm run typecheck` | exit 0, no errors (run again after my small refactor, also clean) |
| `npm test` (full) | tests 7732, pass 7720, fail 0, skipped 12, duration ~170 s |
| `npm run build` | `built in 1.54s`; only the known INEFFECTIVE_DYNAMIC_IMPORT warning for LiveWorkspace |
| `test/documentsWritingMode.test.tsx` (after refactor) | 4/4 pass |
| `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts` | 18/18 pass, 0 fail |
| `npm run health:check` | FAILED: 8 serious regressions (below) |
| Harness notes checks (`planning/hw.ps1`) | not run: harness paused (`planning/NO-APP-HARNESS`) |
| `qa:ui` PR matrix | not run: it drives the live app, which the pause forbids. The UI gate unit tests above passed. |

## health:check regressions (baseline not refreshed since earlier releases)
| Item | Cause | Project notes? |
|---|---|---|
| New dependency cycle across `src/shared/*` (about 39 files incl. `project.ts`, `library.ts`, `types.ts`) | many shared modules import each other; cycle count is 10 vs baseline 11, so this is a cycle changing shape | not shown to come from notes |
| `library.ts::applyOp` 64 -> 70 | later POST-SFX ops (`setSfx`) in `10abde518` | no |
| `App.tsx::App` 48 -> 51 | POST work | no |
| `audioPlayback.ts::sectionToGraph` 46 -> 50 | POST work | no |
| `PianoRoll.tsx::PianoRoll` = 42 | music work | no |
| `Arrangement.tsx::Arrangement` 40 -> 41 | music work | no |
| `music/model.ts::runTransportOps` = 41 | music work | no |
| `DocumentsWorkspace.tsx::DocumentsWorkspace` = 45 | **NOTES-suite-docs** (`531754abd`) added writing mode, inspector, page width | yes |

I tried a bounded fix for the one notes-caused item: moved the writing-mode / inspector / page-width state and its three effects into `src/renderer/src/components/documents/useDocumentsChrome.ts`. Behaviour is unchanged (typecheck clean, documentsWritingMode 4/4) but the measured complexity stayed at 45, because the rest comes from the JSX header and branch conditions in the same component. I kept the hook (it is a clear separation) and did not touch the baseline. I did not run `health:check --update`, since that would weaken the gate.

## Decoy check (requested by REVIEW-project-notes)
Notes are ordinary project data inside the project body. No notes source or test mentions decoy handling, and `src/main` has no notes code, so there is no separate path that could bypass the decoy/sealed project route. There is no notes-specific decoy test. I judge the risk low and did not add one; a decoy profile test needs the app harness, which is paused.

## Findings
- Critical: 0. High: 0.
- Medium (1): `health:check` gate red (8 regressions, 1 from notes). Follow-up queued: `planning/queue/2170z2b-FIX-health-complexity-project-notes.md`.
- Low: decoy not exercised by a notes-specific test; harness checks and qa:ui PR matrix not run (paused).

## Files changed
- `src/renderer/src/components/documents/useDocumentsChrome.ts` (new)
- `src/renderer/src/components/documents/DocumentsWorkspace.tsx` (uses the hook)
- Uncommitted tree was already dirty on entry (planning shots/checks); I did not commit those.

## Follow-ups
Queued the FIX file above.

Manager: delete: none.
