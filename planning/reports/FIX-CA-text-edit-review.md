# FIX-CA-text-edit-review — Edit by transcript: review fixes (H1, M1–M5)

Agent: claude-opus
Result: done

## Journey status
Video creator journey "cut a talking clip by its words" (Titles & text › Edit by transcript, Advanced): select → cut → undo, fillers/pauses review, Ctrl K — all exercised in the harness, no regression to other stages (full npm test green).

## What / why
| Finding | Fix |
|---|---|
| M2 key leak | `TranscriptPanel.onKey` now uses `transcriptKeyAction()` (exported, pure): Left/Right/Delete/Backspace (no Ctrl/Alt/Meta) are handled by the list with `preventDefault` + `stopPropagation`, so the window shortcut listener (`useShortcuts`) never sees them (e.g. `music.locateBack/Forward` in Music Video). Ctrl/Alt/Meta chords still go to global shortcuts. |
| M1 tab stops | Roving tabindex: only the selection end (else current word, else first) has `tabIndex 0`; arrows move focus. |
| M3 + L2 styling | New CSS (styles.css, `transcript-*` rules only): `.transcript-word.selected` = solid `--accent` fill + `--accent-fg` text; `.current` bold; `.hit` underline; focus ring `--state-focus`; inline styles on words/segments/filler list moved to classes. |
| M5 registry | `text.cutTranscriptSelection` "Cut selected words" (Edit, shortcut Delete, `local: true`, needs unlocked/project-writable/workspace:montage) registered by the panel through `registerCommands` → its `cutSelection`. Held from automation (`HELD_ID` in commandMeta.ts). Shortcut snapshot, ui-feature inventory and command map doc updated. |
| H1 help | New page `docs/help/video/edit-by-transcript.md` (3 real harness shots in `docs/help/video/images/ca-text-edit-*.png` via `npm run help:shot`), linked from `docs/help/video/README.md`, captions page and COVERAGE.md. Tutorial: new section "Edit by transcript (Advanced)" in topic `overlays-titles` (src/shared/helpTopics.ts) + keywords. |
| M4 evidence | `planning/app/checks/ca-text-edit.mjs` rewritten: 1280x800, Quick (panel absent), Advanced 3-word selection in Mirage/Light/Gray/HC with computed-style check, trusted-key (CDP) arrow test with a window keydown spy, Tab walk, filler+pause list (transcript patched in the isolated Library index: "um" + 1 s gap), tick → Cut ticked → undo, Delete-key cut → undo, Ctrl K cut. |

## Commits
See CODEX-LOG line (single commit "FIX-CA-text-edit-review: …").

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/transcriptTextCut.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts test/automationControl.test.ts test/ui/qaUi.test.ts test/uiSecurity.test.ts`: **tests 59, pass 59, fail 0**.
- Full suite (`npm test` glob, dot reporter): first run 1 failure — `the command map document lists every command id: text.cutTranscriptSelection missing from the command map` → added the row to `docs/spec/2026-11-03-ui-command-map.md`; re-run of the full suite: **exit 0, no failures** (~7,357 tests).
- `npm run build`: OK. `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (commands 509, keyConflictsSameScope 14→15: Delete is now local on both `timeline.delete` and `text.cutTranscriptSelection`; both are focus-local, no global binding).
- `npm run docs:map:check` was stale → `npm run docs:map` regenerated.

## In-app check (hw.ps1 check planning/app/checks/ca-text-edit.mjs) — ALL PASS 20
Key lines: `Quick hides Edit by transcript {"details":false,"panel":false}`; `word list is one tab stop … "tabStops":1`; `selection distinct in mirage/light/gray/hc` (e.g. light selBg rgb(219,39,119) fg white vs transparent); `arrow keys stay in the word list (window listener got none) {"reached":[]…}`; `Tab: Cut selection -> one word stop -> next control ["word","INPUT","Go to"]`; `filler and pause listed ["“um” at 0.4 s…","pause 1.0 s at 1.2 s…"]`; `Cut ticked shortens 3 → 2.6`, undo → 3; `Delete on the word list cuts 3 → 2.467`, undo → 3; `Ctrl K lists Cut selected words with Delete ["Cut selected wordsEditDel"]`, runs → 2.467.

Shots (all read): `planning/app/shots/ca-text-edit-quick.png`, `-panel.png`, `-sel-mirage.png`, `-sel-light.png`, `-sel-gray.png`, `-sel-hc.png`, `-fillers.png`, `-cut.png`, `-ctrlk.png` (1280x800).

## Self-check (no board exists for this panel; judged against the review table)
| Element | Expected | App | Status |
|---|---|---|---|
| Selection | clearly visible, every theme | solid accent run, dark/white label, visible in all 4 shots | fixed |
| Current / hit | bold / underline, distinct | bold "everyone" visible next to selection | fixed |
| Tab walk | one stop | 1 stop, then next control | fixed |
| Key leak | none | window spy received 0 keys | fixed |
| Ctrl K | lists with Delete | "Cut selected words · Edit · Del" | fixed |
| Quick | panel absent | guided steps, no Titles & text inspector | ok |
| Help + tutorial | page + step | page with 3 shots; Tutorial section; Help search also finds it | fixed |

## Deviations
- Owns did not list `src/shared/automation/commandMeta.ts`, `src/shared/helpTopics.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md`, `docs/spec/2026-11-03-ui-command-map.md`, `docs/MAP.md`. Each edit is the minimum the checkpoints require: holding the command from automation (one regex alternative), the "truthful tutorial step", the snapshot/inventory updates the task asks for, the command-map test, and the MAP regen rule.
- M2 "done when" is shown by a unit test of `transcriptKeyAction` plus a harness step in Video Studio with a window keydown spy (stronger than checking the music playhead; the same window listener serves Music Video).
- Filler/pause harness data: the stub engine (src/main, must-not-touch) has no fillers, so the check rewrites the transcript in the isolated test Library's `index-plain.json` (under %TEMP%) between runs.
- Light-theme shot: timeline lane area stays dark because the check sets the theme via `data-*` attributes only (pre-existing timeline behaviour, not in scope).

## Follow-ups
- Re-review already queued: `planning/queue/2000a11d-UIREVIEW-CA-text-edit-fix.md`.
- Lows stay in `planning/queue-hold/2000a11-HOLD-CA-text-edit-polish.md` (L1, L3, L4, L5).

## Manager: delete
none
