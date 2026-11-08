Task: AI-GUIDED-total · Result: done

Changes:
- `src/shared/assistant/guided.ts`: `lengthIntent` (total / append / shorter / longer); `parseLength` now reads "1-minute" and "a minute"; `isGuidedRequest` also accepts "add a 1-minute montage" and whole-montage "N shorter/longer" (requests naming a scene/clip/intro/outro/etc. are not whole-length and go the old model route). `planGuided` gets a `rebuild` kind (removes the scenes the planner made = inserted scenes that contain clips, keeps title cards and non-inserted scenes, plans target minus what stays, new scenes go before a kept Outro, no second Intro/Outro if cards already exist). `planGuidedOptions` returns [rebuild-or-extend (default), "Add N more at the end"]; one option only on an empty project or for "add N more". `planShorten`: scales the made scenes in proportion (>= 1 s each) with `scene.setLength`, says so, says when it can only take out less than asked. `describeGuided` text depends on kind.
- `src/shared/assistant/montagePlan.ts`: `existing.insertAt` (scene.add `before`), `chunk` exported.
- `src/renderer/src/store/assistant.ts`: builds the options/shorten card, `chooseOption`, `ProposalView.options/option`; "shorter" skips the model call.
- `src/renderer/src/components/AssistantPanel.tsx`: radio options on the change card (default first). Length line was already before -> after, now the true total.
- `test/montagePlan.test.ts`: 3 new tests.

Commits: acf5a27 AI: guided target length means total; rebuild vs append

Checks: `npm run typecheck` clean. `test/montagePlan.test.ts` 10/10. Full `npm test`: 1194 tests, 1193 pass, 0 fail (1 skipped). `npm run build` ok.

Deviations / open questions:
- "Longer" = rebuild to current + N (or add N at the end), not stretching scenes (that would leave empty tails). "Shorter" trims the made scenes in proportion (states which); it does not drop clips.
- "Rebuild" can only remove inserted scenes that contain clips (the ops layer only allows removing inserted scenes). Scenes from the user's own footage stay and count toward the total; if they already exceed the target, a 10 s minimum is added and the card says so. With nothing removable the option is labelled "Extend the montage to about N".
- Rebuild card is marked Review (scene.remove is destructive); the undo is one step.
- Model path "N shorter/longer" for whole montage now handled by the app, not the model.

In-app checks (isolated data `fresh-20261103-124644`, real local model/runtime, 12 test videos imported to the Library):
- Project of 6 s (two empty title cards) + "make a 53 second montage": card offers "Extend to about 53 s" (default) / "Add 53 s more"; applied -> 53.0 s. PASS `planning/app/shots/ai-gtotal-02-ask53.png`, `-03-applied53.png`
- "make it about 1 minute" on the 53 s project: card offers "Rebuild the montage to about 60 seconds" (selected) / "Add 60 seconds more at the end"; length line 53.0 s -> 60.0 s; apply -> 60.03 s; Undo -> 53.03 s in one step. PASS `ai-gtotal-04-ask-1min.png`, `-05-applied60.png`, `-06-undone.png`
- "make it 30 seconds shorter": card states proportional trim of 4 scenes (36%), 53.0 -> 23.1 s; apply 23.1 s; undo 53.0 s. PASS `ai-gtotal-07-shorter.png`, `-08-shorter-applied.png`, `-09-shorter-undone.png`
- The setup dialog visible in the screenshots is the first-run dialog of the fresh data folder, unrelated.
- Not checked in-app: choosing the second radio option by mouse (check script clicks option 0 only; covered by unit test), a project with kept Intro/Outro cards (covered by unit test only).

Manual checks needed: eyeball the rebuilt result's preview once (clips cut cleanly at scene ends after a "shorter"), and pick the "Add N more" radio on a real project.
