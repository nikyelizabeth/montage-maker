# Workspace lifecycle: one project, many workspaces (SH-1b, 2026-11-04)

Source: owner addendum 03:50 PT (`docs/roadmap/ADDENDUM-WORKSPACES-2026-11-04.txt`). Code: `src/shared/workspaceMode.ts`, `src/shared/projectKind.ts`, `src/shared/montage/migrate.ts`. Tests: `test/workspaceMode.test.ts`, `test/startup.test.ts`.

## Model

- **One project** with optional **video data** (the montage fields: media, audio, layer media, panels, arrangement) and optional **music data** (`Project.music`, an opaque section owned by the DAW releases 1.6.5–1.6.9). There are no project types.
- **Workspace mode** (`video` | `music` | `combined`, shown as Video / Music / Combined Studio) is a *view*: saved per profile (`ui.workspaceMode`, unset = video) and held per window. It is never stored in the project file.
- `Project.kinds` (if present) is a **derived description** of the content: `['music']` (music data, no video data), `['video','music']`, otherwise absent (= video). It is recomputed from content on every load (`normalizeProject`) and every save (`writeProjectTo`), is never read to allow or block a workflow, and a stale or hand-edited value is replaced by what the content says. Files from before it existed, and files written by SH-1, load unchanged.
- The **music section is preserved byte-for-byte**: load deep-copies the parsed JSON, nothing in Montage Maker reads or edits it, and every save/autosave/recovery/undo path carries it. Video Studio edits never touch it.

## Switching

- A switch changes the window's mode value only. It never creates, converts, duplicates, closes or reopens a project, and never changes either side's data (test: a Video→Music→Combined→Video round trip leaves the project JSON identical, with and without a music section).
- Music and Combined are available only when the `musicStudio` flag is on (off until the DAW engine, 1.6.5); with it off the switcher offers Video Studio only and a requested Music/Combined view shows a plain notice ("arrives in 1.6.5") with no controls.
- Per-workspace layouts (docking, detached windows, monitors, panel sizes, Inspector state) are saved per mode by the SH2/UI13 tasks; layouts are view state, not project content.

## Empty states

A mode whose content is missing shows an honest empty state with "Add…" actions that add content **to this project**; nothing is created behind the user's back.
- Video Studio, no video: "Add photos, GIFs and videos…" (`media.importFiles`), "Add a folder…" (`media.importFolder`).
- Music Studio, no music (flag on): the DAW's add-audio / add-MIDI commands; an action appears only if its command is registered.
- Combined Studio: whichever side is missing is offered.
- Flag off: a notice only.

## Home

"New" tiles all create the same empty project; only the starting workspace differs (`HubTile.startIn`: New Video → Video Studio; New Music → Music Studio; New Combined → Combined Studio; the last two exist only behind the flag).

## Save, autosave, recovery, migrations

One save system. Autosave sessions and recovery go through `normalizeProject`, so both sections are covered; the project version stays 4 (the new fields are optional and ignored by older builds, like `requires`). Old files (v1–v4 shapes) load as video content with no `kinds`/`music`.

## Undo / redo

One project history (the existing ops/undo). Rules, to be applied as the DAW adds ops:
1. Every edit, in any workspace, is one step in the single project history; undo order is the order of edits.
2. A workspace switch is not an edit and is not undoable (it is a view change). Undo never changes the workspace.
3. Undo of an edit made in another workspace applies to the project data as before, and the window then shows (without switching) that the change happened via the usual status feedback. The DAW adds per-section scoping: music edits carry a `scope: 'music'` and the Music Studio's Undo skips to its own last step only when the toolbar says "Undo (Music)"; the global Edit menu always undoes the latest step of any section.
4. Video-only operations never reorder or rewrite music steps (and vice versa).

## Lifecycle: switching while work runs

- **Export, download, extraction, queued jobs** run in the main process and are not tied to a window's mode. A switch never cancels, pauses, restarts or retargets them (`switchEffects` has an always-empty `stops`). Progress stays visible in Jobs.
- **Recording** (implemented by the DAW releases, 1.6.6/1.6.9; written now as a requirement): switching never stops or discards a recording; the recording keeps its target track and destination; its state (armed, level, elapsed) stays visible from every workspace (a compact indicator in the header). Closing the project or locking the profile while recording follows the DAW release's protected-save rule (finish and write to the protected destination first).
- **Plugin state:** a switch never unloads or reinitialises a plugin; plugin editor windows stay open.
- **Preview / player playback** is local to the view that hosts it and may pause on a switch, as when changing tabs today; that is a view change, not data loss.
- **Closing the app / locking** are unchanged from today.
