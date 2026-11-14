# FIX-DAW-E8b-learn-dialog-review — Controller mapping dialog review fixes

Agent: claude-opus
Result: done

Journey status: Music Studio controller-mapping journey (open → learn → unbind → clear) unchanged in behaviour and data; no regression of any passing stage. Mapping data model, storage, IPC and dispatch untouched.

## What / why
Fixes the high/medium findings of planning/reports/UIREVIEW-DAW-E8b.md. Touched modules: renderer music components (`MidiLearnDialog.tsx`, `Mixer.tsx`), renderer styles (`.mixer-tools-body > .mixer-midi-map`, new `.midi-learn-*` block), shared command registry (`src/shared/commands.ts`, one command).

| # | Finding | Fix | Evidence (check output) |
|---|---|---|---|
| 1 high | Opener stretched to ~155x300 tile | `align-self: flex-start` on the opener | `opener: {w:155, h:32}`; shot `uireview-daw-e8b-tools-mirage-1366x768.png` |
| 2 | Ragged columns | Rows are a CSS grid: label 1fr, status 200 px, actions 144 px (space tokens); Dialog fixed width min(560, viewport) | `rowCols` = `[426,588,796]` on all 13 rows, `colsAligned: true`, `widthStable: 560` |
| 3 | Weak status hierarchy | Status `--muted` small text; bound source `--text` weight 600 | `statusColors: bound rgb(230,232,238), unbound rgb(156,162,178)` |
| 4 | "Other projects" heading for Record | Two headings: "Not available yet" (Record) and "Tracks not in this project" (orphans) | `geom.rows` |
| 5 | Armed state | Row `is-armed` (`--state-selected` + accent edge), `aria-current`; focus to Cancel when armed and back to that row's Learn after; persistent `role=status aria-live=polite` region | `armed: {focus: midi-learn-cancel, armedRow: Stop, live: "Learning Stop. Move a control or press a key…"}`, `afterCancel: {focus: midi-learn-start, label: "Learn Stop"}` |
| 6 | Clear all without confirm | "Clear all…" opens a confirm Dialog (Cancel autofocused, Clear all `danger`), focus goes to Done after clearing | `clear.focus: midi-learn-clear-cancel`; after Cancel `bindings: 3`, dialog still open; shot `uireview-daw-e8b-clear-confirm-mirage-1366x768.png` |
| 7 low | Done not primary | `kind="primary"` + `data-primary` | shots |
| 8 low | No help | "?" Popover in the header → help page reference | `help` text printed |
| 9 low | Width jumps | fixed width (see #2) | `widthStable: 560` |
| 11 | No registry command | `music.controllerMapping` "Controller mapping…" (Tools, `studio:music+combined`), registered by the Mixer (editor window) | `ctrlK: {items[0]: "Controller mapping…Tools", opened: true}`; unit test "inventory: every entry is reachable from Ctrl K by its label" passes with the new entry |

Also: at 1366x768 the dialog with 4 tracks + extra rows was taller than the window (the whole dialog scrolled and the footer was cut off in the first run); the dialog body now scrolls and head/footer stay fixed (`h: 653`, footer visible in every shot).

## Commits
- (this commit) 1.6.11 control: FIX-DAW-E8b controller mapping dialog review fixes

## Tests (real output)
- `npm run typecheck`: clean.
- Targeted: `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/menuItems.test.ts test/uiReachability.test.ts test/shortcutSnapshot.test.ts test/studioNav.test.ts test/musicStarter.test.ts test/emptyStates.test.ts` → first run 3 failures (command map doc lacked the id; shortcut snapshot fixture; studioNav DAW command allow-list), fixed by adding the id to docs/spec/2026-11-03-ui-command-map.md, the fixture entry, and the allow-list → `tests 61, pass 61, fail 0`.
- Full `npm test` (CSS changed, manager rule 2026-11-10): `tests 4371, pass 4368, fail 0, cancelled 0, skipped 3`.
- `npm run build`: ok. `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts". `npm run docs:map` regenerated (check was stale).

## In-app check + shots (MM_TEST_WINDOW_MODE default = desktop)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e8b.mjs` (extended: Tools-panel shot, column/colour/focus/live/confirm/help/Ctrl K assertions). Shots (all Read by me): `planning/app/shots/uireview-daw-e8b-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `-tools-mirage-`, `-armed-mirage-`, `-clear-confirm-mirage-1366x768.png`. Help image: `docs/help/music/images/controller-mapping.png`.

Self-check (no board for this dialog; compared against the review's expectations):
| element | expectation | app | status |
|---|---|---|---|
| Opener | normal-height button | 155x32 | fixed |
| Columns | aligned | identical x on every row | fixed |
| Status | muted vs bound | muted grey / bold text colour | fixed |
| Headings | honest | "Not available yet", "Tracks not in this project" | fixed |
| Armed | highlight + focus + announce | pink row tint + accent edge, focus on Cancel, live text | fixed |
| Clear all | confirm | confirm dialog, Cancel default | fixed |
| Footer | visible at 1366x768 | visible, Done primary | fixed |
| Themes | all readable | 7/7 readable; hardware/studio/gray differ only subtly from mirage (theme switch via dataset in the check) | ok |

## Codex decisions / deviations
- Command handler lives in `Mixer.tsx` (the dialog's owner; "its renderer registration site"). While the Mixer panel is hidden the command is listed in Ctrl K but has no handler (runCommand returns false). Hosting the dialog at workspace level would touch `MusicWorkspace.tsx` (outside Owns). Low; left for the re-review to judge (stated in 3575c1b).
- Confirm uses the shared `Dialog` (non-danger variant, warn icon) so Escape closes only the confirm; the `danger` variant is not Escape-dismissible and its Escape would bubble to the outer dialog.
- Touched outside the literal Owns because the tests require it: `test/studioNav.test.ts` (DAW command allow-list), `test/fixtures/shortcut-snapshot.json`, `docs/spec/2026-11-03-ui-command-map.md`, and the `ui:inventory` outputs (`test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md`, `planning/design/UX-ORGANISATION-MAP.md`), `docs/MAP.md`.
- Dirty paths on entry (not mine, not committed): many planning/app/shots/*, planning/queue deletions, planning/replan/proposed-tasks/*, planning/CURRENT-RULES.md, Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.

## Follow-ups
- `planning/queue/3575c1b-UIREVIEW-DAW-E8b.md` (final review round; leftovers → queue-hold per review-loop cap).
- Untested: refusal / "Bound." notices (need a real MIDI device).
