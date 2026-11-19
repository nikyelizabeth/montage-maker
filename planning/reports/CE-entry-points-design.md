# CE-entry-points-design — Editor entry points: Quick / Story / Timeline (design only)

Agent: claude-opus
Lane: A
Release: 1.6.17
Result: done (design + boards + held build task); owner sign-off = **needs owner** (the release does not wait for it)

## Journey status
No journey stage changes: design only, no `src/` change. All passing journeys untouched.

## Entry status
`git status` was dirty on entry (planning/CODEX-LOG.md, planning/CODEX-TASK.md, planning/app/checks/ux-export-versions.mjs, many planning/app/shots/*.png, a deleted planning/ALERT-A-stray-renderer-music-folder.md). None of those are committed by this task except CODEX-TASK.md (runner promotion + this STATE/Status) and CODEX-LOG.md (this task's line plus the previous session's uncommitted line for UIREVIEW-CE-waveform-meters, which refers to the already-committed 4fb6d9d82).

## Checkpoint 1 — What each entry point reuses (audit)
One project format: every path below writes `Project.arrangement` (`src/shared/types.ts:741`, `Arrangement` at `src/shared/montage/model.ts:288`). No second editor, no second format.

| Entry point | Reuses (existing code) | Same `Project.arrangement`? | New in the build |
|---|---|---|---|
| Home "What are you making?" | `HubView` create cards `CREATE_CARD`/`CREATE_ACCENT` (`components/HubView.tsx:200-205`, tile 1087); `newProject` (`App.tsx:1605`, `file.new` 2129) -> `store.emptyProject` -> `generateArrangement`; `startMusicProject` (`App.tsx:2057`) | Yes: all go through `emptyProject` (`store/project.ts:81`) | "How do you want to start?" row + "Start this way next time" (= existing `settings.ui.startMode`, `types.ts:524`) |
| Quick | `EditorMode 'quick'` (`types.ts:497`, `settings.ui.mode` 513, default 630); `QuickView` (`components/QuickView.tsx:27`) with read-only `TimelineView editable={false}` (`App.tsx:2807`); montage recipe `generateArrangement` / `needsRegenerate` (`montage/generate.ts:54,318`); scene templates `SCENE_TEMPLATES` / `insertTemplate` (`montage/sceneTemplates.ts:18,47`) | Yes: recipe output is the arrangement; `edited: true` stops regeneration (`model.ts:297`) | Hand-off buttons on the strip; Back-to-Quick dialog |
| Story (Cards) | `Storyboard` (`components/Storyboard.tsx:65`, today only inside `TimelineView.tsx:3836`), `StoryboardOutline.tsx`, `src/shared/storyboard.ts` (`sceneIndexAt`, `dropIndex`, `searchScenes`, …) | Yes: works on `arrangement.scenes` | Full-height Story view composing those parts |
| Story (Text) | Nothing yet: no transcript editing in `src/` ("transcript" only in mediaIndex/mediaTools/logRedact/indexer). Cuts would be the existing `rippleRemove` (`montage/ripple.ts:23`) | Yes (design): text edits = ripple cuts on the same arrangement | Needs the Speech pack (Whisper, owner 2026-11-10 23:08); hidden until a transcript exists |
| Timeline | `EditorMode 'advanced'` -> `AdvancedView` (`AdvancedView.tsx:91`) + `TimelineView` (`TimelineView.tsx:576`); mode switch today in `HeaderStudioBars.tsx:170-201`, `Header.tsx:327`, `headerOverflow.ts:20`, `view.modeQuick` (`App.tsx:2364`); per-mode layouts `layoutPrefs.ts:29` | Yes | User-facing name "Timeline"; stored value stays `'advanced'` |

Not found: a montage *wizard* component (the `SetupWizard*`/`HardwareSetupWizard` are app/audio setup) and a "Modes" sheet. Quick's guided steps are the wizard.

## Checkpoint 2 — Boards
Source: `planning/designs/concept/entry-points/EntryPoints.html` (states `home, quick, story, storytext, timeline, handoff`), shot with the existing `npm run mockup:shoot` in all 7 themes (mirage, studio, hardware, light, gray, pink, hc) at 1366x768 and 1920x1080:
```
> electron scripts/shoot-mockup.cjs planning/designs/concept/entry-points/EntryPoints.html home,quick,story,storytext,timeline,handoff mirage,studio,hardware,light,gray,pink,hc 1366x768,1920x1080
mockup shots written: 84
```
Concept boards (each `.dc.html` loads the source for one state; PNG = Mirage 1440x900, shot through the `.dc.html` itself with the new `--out=` option, each run printed `mockup shots written: 1`):

| Board | Shows |
|---|---|
| EntryHomeV1 | "What are you making?" (Video / Music / Music Video) + "How do you want to start?" (Quick / Story / Timeline), Start this way next time, Create Video · Quick, Recent with last-mode badge |
| EntryQuickV1 | Media ✓ / Music ✓ / Style (pace, length, intro/break/outro) -> Build first cut; view-only timeline strip; Edit as Story / Open in Timeline |
| EntryStoryV1 | Cards / Text tabs, + Scene, Template, outline, 6 scene cards, preview, scene inspector, view-only strip |
| EntryStoryTextV1 | Transcript lines per scene, struck-through lines = cuts, Remove / Keep only selection; tag "Transcript from the Speech pack" |
| EntryTimelineV1 | Existing full editor + View menu open on "Edit as: Quick / Story / ✓ Timeline" |
| EntryHandoffV1 | "Back to Quick?" dialog: Keep my edits (default) / Rebuild a new cut (Version 2; Version 1 kept); toast "Opened in Timeline · first cut kept as Version 1 · Undo" |

Count check (Glob + Grep): 111 `*.dc.html` = 111 `*.png` in planning/designs/concept/ = 111 board entries in canvas.json (`^  "<name>.dc.html": {` count 111). INDEX.md: header count, screen table row, Round 11 table, file list updated (105 before + 6 new = 111).

Self-check (images read): home/quick/story/storytext/timeline mirage 1366x768, handoff mirage 1920x1080, home light 1366x768, story hc 1366x768, and EntryHomeV1.png. Fixed during the check: blank render (`const top` clashed with `window.top`), serif fallback on buttons/headers, over-tall start cards, "Build first cut" clipped at 1366x768, scene list vs strip mismatch (Night missing, 1:54 vs 1:40), Story inspector 0:27 -> 0:24, two explanation lines removed (help-text rule). Not every one of the 84 shots was opened; the remaining theme shots use the same layout with only palette variables changed.

## Checkpoint 3 — Recommendation and owner questions
**Recommendation (one):** keep the studio pill as the only page selector and add **"Edit as: Quick | Story | Timeline"** as a view switch inside the Video and Music Video studios, with Home asking "What are you making?" then "How do you want to start?" once and remembering it per profile (`startMode`). Quick and Story always show the real timeline underneath (view-only strip) and hand off with one click; returning to Quick after timeline edits defaults to keeping the edits. This is the smallest change that delivers the owner's "one project, one timeline, three ways in" — it extends the existing Quick/Advanced mode instead of adding a navigation system, and nothing is converted or hidden.

Open owner questions (batched; defaults in brackets are what the build task will do if the owner just says "approved"):
1. Approve the boards EntryHomeV1 / Quick / Story / Timeline / Handoff as the build target? [yes]
2. Name of the third way in: "Timeline" (boards) vs keep "Advanced"? [Timeline; stored value stays `advanced`]
3. Music studio: entry points only for Video and Music Video, Music keeps its own pages? [yes]
4. Back to Quick after edits: default "Keep my edits"; "Rebuild" saves a new version and keeps the old cut. OK? [yes]
5. Story > Text (transcript editing): designed now, built only after the Speech pack lands, hidden until a transcript exists. OK? [yes]
6. Home: should "How do you want to start?" show every time, or only until "Start this way next time" is ticked? [until ticked; changeable in Preferences]

## Codex decisions
1. Boards live in planning/designs/concept (Owns); the shared source + 84 theme/size shots are in the `entry-points/` subfolder so the top-level board count stays 1:1. The six `.dc.html` are thin wrappers onto the source (one state each) to avoid six copies of the same markup.
2. **Deviation (outside Owns, tooling only):** `scripts/shoot-mockup.cjs` gained an optional `--out=<file.png>` (only with exactly one state/theme/size; default behaviour unchanged). Reason: agents cannot copy binaries into planning/designs (`help:shot` only writes docs/help) and the board PNG must be named `<Name>.png`. No src/ change.
3. No default shortcut for Edit as: `Mod+1`/`Mod+2` are Properties (commands.ts:390-391).
4. The concept canvas artifact on claude.ai cannot be updated from an agent session; canvas.json in the repo is refreshed (6 boards at y 27900, appended to `order`). Manager: publish the six boards to the canvas if wanted.

## Tests / checks
- Board count check: 111 = 111 = 111 (above).
- No typecheck/npm test needed: no src/ or test change (design-only task; the scripts/ change is a CLI flag in an Electron helper, exercised by the 6 `--out` runs above).

## Commits
- `1b819256d` — boards, shots, INDEX/canvas, DESIGN-DECISIONS, report, held build task, shoot-mockup `--out`

## Follow-ups
- planning/queue-hold/3799a21b-CE-entry-points-build.md — `Status: held (owner sign-off)`.
- Story > Text build task after the Speech pack (not queued; listed in the build task's Manager decisions).

## Owner decision
(pending — needs owner)
