Task: T13-D2-spec-23-shared-behaviour · Result: done

## Changes
- `src/renderer/src/store/editorMode.ts` (new): global Advanced/Quick flag (`useAdvancedMode`), set from `App.tsx`; UI setting only, never in the project.
- `PreviewPanels.tsx`: framing (card button + double-click) and "Edit layout here" only in Advanced. `LayoutPanel.tsx`: "Edit in preview" only in Advanced.
- `TextPanel.tsx`: Quick now shows Add script…, a simple Repeat and automatic Fit; overflow cache cleared on lock.
- `TextRepeat.tsx`: `simple` mode (Off / every N scenes / every N seconds, Every, Lasts). Rules with Advanced-only settings are shown read-only in Quick with "changed in Advanced Mode".
- `TextFit.tsx`: `simple` hides range, share and "Keep this timing".
- `shared/montage/text.ts`: `advancedSchedule()`, and `textWork()` (estimator text term: images, MPF with scrolling texts counted ×2, overlay steps).
- `main/render.ts`: `describeBatch` uses `textWork` (adds the scrolling-text cost; other terms are not recalibrated).
- `ScriptDialog.tsx`: split and timing run on a `useDeferredValue` of the pasted text, so typing doesn't wait; Add is disabled until the shown split matches the current text.
- `store/texts.ts`: `onForgetText` / `forgetProtectedText`. `App.lockWorkspace` calls it first. `LayerHandles.tsx`: the in-place editor closes on lock without saving.
- `main/textRender.ts` + `main/index.ts`: `forgetTextWorker()` in `lockProjects` closes the hidden text window, now or when the jobs drawing in it finish.
- `test/textShared.test.ts` (new, 8 tests). `docs/HANDOFF.md` (§23 Completed entry, Verification log + QA, Unresolved issues, Exact next step = in-app updater §31 → 1.3.0 release → D3). `docs/CHECKLIST.md` (§23 and D2 ticked).

Verified with no fix needed:
- **One timing model:** preview, timeline band and export all use `placeTexts`/`scriptCues`.
- **Parts and ranges:** export lays texts over the whole timeline, then `withCut` trims, so parts never restart scripts, fades or repeat rules. There is no "restart per part" option.
- **Title cards:** their duration is already in the montage frames.

## Commits
- `07cef24` Phase D: D2 §23 shared text and preview editing behaviour; D2 complete (spec 23)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 468/468 pass.
- `npm run build`: OK.
- 10,000-block split, cues, fit, report and placement take about 50 ms (test bound is 1.5 s).

## Agent findings
`qa-engineer` (one review of §23 plus D2 overall): verdict ready to commit, no blockers.
- Accepted: extra tests for a boundary exactly on a block start and for hidden texts' cost (added).
- The menu-lock blur commit is recorded as intended behaviour.
- Mode switch during framing: checked and not a problem. Each session has its own coalesce key, so later edits can't merge into it.
- Nothing in Unresolved issues blocks closing D2.
- Deferred items are in HANDOFF Unresolved issues.

## Deviations / open questions
- "Add script…" is now in Quick. Without it, the spec's "automatic script fitting" in Quick would only apply to scripts made in Advanced. Subtitle import stays Advanced.
- Locking from the Project menu keeps half-typed in-place words: clicking the menu blurs the editor, and blur commits, as any click elsewhere does. The words go into the protected project's sealed autosave. Only locks that arrive while the editor has focus (automatic, from main) drop them. Say if menu locks should drop them too; that needs a pre-lock hook.
- The estimator counts a part or range export's text work over the text's whole span, as before. I didn't change it.
- Harness note: running a standalone node frame script was not permitted, so part frames were read inside the app with a `<video>` element (`t13-03-frames.js`). An earlier draft of `t13-04` passed `plain: true` to `saveProject`, which opened a native Save dialog. The app was restarted and the check fixed.
- Free-form (inserted) scenes were not exercised in the Quick/Advanced check. Backgrounds were (a colour background in the part export).

## In-app checks
- t13-01 mode switch keeps data (Advanced-only rule + numeric position; Quick shows it read-only; no framing/layout buttons in Quick): **pass**. `planning/app/shots/t13-01-mode.png`
- t13-02 2-part export through the job queue (bg project + colour background + script crossing the boundary + repeating title): **pass** (2 files, done). `planning/app/shots/t13-02-export.png`
- t13-03 boundary frames: part 2 opens on block 3 mid-fade (plate luma 95 → 94 → 90 → 86), with the repeat title still up: **pass**. `planning/app/shots/t13-03-frames.png` (frame strip at the top)
- t13-04 protect a copy, then lock from the Project menu while editing: lock clears the editor, preview and text from the page, **but the words are kept** because the menu click blurs and commits (see Deviations). Recorded as intended, not a fail of the lock path. `planning/app/shots/t13-04-lock.png`
- t13-05 lock from main while the editor has focus: editor gone, words nowhere in the page, title words unchanged after unlock: **pass**. `planning/app/shots/t13-05-lock-direct.png`

## Manual checks needed (D2 sign-off, most valuable first)
1. Export a montage with a script and a repeating title in 2 or 3 equal parts and play them back to back. Text must continue across each cut with no restart or jump (§17/§18/§23).
2. In the preview: Add text here, type in place, drag with snapping, nudge with the arrows, Reset position, To front/back, Delete. Then export and compare text placement with the preview (§21).
3. Framing a clip (double-click; drag, wheel, Enter / Esc) and "Edit layout here" on a scene. Then export and compare the edited layout with the preview (§22, still open).
4. Switch Quick ↔ Advanced with repeat rules, a fitted script, framing and a custom layout in the project. Nothing changes, and Quick shows only the simple controls (§23).
5. Paste a ~10,000-line script into Add script…. Typing stays smooth and Add enables a moment later; fit it and drag it in the text band (§18/§19).
6. Protected project: lock (Ctrl+L / idle) while the in-place editor is open and while an export with text is running. No text remains anywhere, and the export resumes after unlock (§23).
7. Click panels in the preview during clip and scene transitions (outgoing/incoming in the card), and with a locked protected item (the Replace list shows "locked") (§20).
8. Text band at other interface scales, and with dozens of texts and a 10,000-block script (§19).
9. Backgrounds: a video background across scenes with show-through and dissolves; preview vs export by eye, background sound by ear (backgrounds part).
10. Inserted/free-form scenes (intro, outro, an empty scene with panels) in Quick and Advanced, exported (B7).
