# NOTES-lyrics-follow — Lyrics playhead follow + Insert current time

Agent: claude-opus
Result: done
Journey: a songwriter can keep a Lyrics document open beside Music / Video / Music Video, see which line the playhead is on while the song plays, and stamp lines with the playhead time while typing (no studio switch, no focus loss).

## What / why
- **cp1 Follow** — A Lyrics document (name contains "lyric", as NOTES-panel tags it) shows its timed LRC lines (`[mm:ss.xx] text`) in a list above the editor. The line the playhead is on is marked (`aria-current="true"`, class `is-current`: Mirage-pink left edge + tint, bold), computed with the **shared** `cueAt`/`parseLyricCues` from `src/shared/documents/timing.ts` (same timing as the Documents studio; no second copy). Playhead source: Music Studio transport (`store/musicTransport` samples ÷ project sample rate) in Music; preview clock (`usePreviewState().time`) in Video / Music Video. Only the small `LyricsFollow` list re-renders on playhead ticks; it scrolls itself (`scrollTop`, never `scrollIntoView`/focus), so the editor keeps focus and caret while typing. A "follows playhead" tag sits next to the Lyrics badge (board).
- **cp2 Insert current time** — Button (and command) stamps the caret's line with the playhead time, rounded down to hundredths so the line is current at once; an existing leading stamp is replaced (re-timing), never doubled. One undo step labelled **"Insert current time"** via new `setDocumentTextStep` (same `documents.setText` op, no typing coalescing), so undo removes only the stamp and keeps prior typing. Caret returns to the same place in the line. LRC caps at 59:59.99 (shared `parseTimecode` rejects minutes > 59).
- **cp3 Commands / shared UI** — `notes.insertCurrentTime` ("Lyrics: Insert current time", Tools, needs unlocked + montage + project-writable), **held** (not in exposed-commands.json), no shortcut, no arguments, no text in descriptor. Bound in App (`APP_COMMAND_IDS`), shortcut snapshot + UI inventory + command map updated. Shared `Button`/`Badge`/`TextArea` only; list rows are non-interactive `<li>` (no raw buttons). "Sync to arrangement" (board) is drawn **disabled** with tooltip "Sync to arrangement is not built in the Notes panel yet" (honest UI). Styles in `components/notes/lyricsFollow.css` with design tokens only.
- Notes text never in logs, errors, commands or localStorage (unchanged; follow/insert only return values).

Touched modules: ui (`src/renderer`: NotesPanel, new lyricsFollow.ts/.css, store/documentsEdits `setDocumentTextStep`, store/menuItems, App), core (`src/shared/commands.ts` one def). Contracts respected: project edits only through documentsEdits → project history; shared timing helpers reused.

## Commits
- 50b7a16e6 NOTES-lyrics-follow cp1-cp3
- (final) report, STATE, log, MAP

## Tests (actual output)
- `test/notesLyricsFollow.test.tsx` 6/6 pass (pure helpers; Music follow + one current line; focus/caret unchanged while playhead moves; preview clock in Video; Insert = own undo step "Insert current time", undo keeps typing; command held/no shortcut/no text; Sync disabled).
- UI gate `notesPanel + notesLyricsFollow + qaUi + shortcutSnapshot + automation* + uiSecurity* + menuItems + commands`: 161/161 pass (after adding the snapshot entry and APP_COMMAND_IDS binding; first run failed only on the held-command snapshot list).
- `uiReachability` 8/8. `npm run ui:inventory`: complete (575 commands).
- `npm test`: tests 7611, pass 7599, fail 0, skipped 12.
- `npm run typecheck` ok. `npm run build` ok. `npm run docs:map` regenerated (was stale).

## In-app checks
Harness paused (planning/NO-APP-HARNESS). No app screenshots; verified with JSDOM component tests above.

## Fidelity (ProjectNotes.png / ProjectNotes-light.png, from code — no app shot while harness paused)
| element | board | app | status |
|---|---|---|---|
| Lyrics badge + "follows playhead" | pink Lyrics pill + muted tag | accent Badge + muted `--font-xs` tag | fixed |
| Timed line rows | mono stamp + serif text | counter-font stamp + UI text | fixed (font family flexible) |
| Current line | pink left edge, tinted row | `--mirage-pink` 2px edge + 16% tint, bold, aria-current | fixed |
| Section headings "VERSE 1 · LINKED TO ARRANGEMENT" | shown | not shown (headings stay as plain text in editor) | MISSING — section ↔ arrangement links are a later slice |
| "↳ arrangement Chorus · bars 17–24" | shown | not shown | MISSING — same later slice |
| Insert current time | bottom button | secondary Button under editor | fixed |
| Sync to arrangement | bottom button | disabled Button + truthful tooltip | deliberate (not built) |
| Editor | board shows read view only | list above + editable TextArea below | deviation: editing must stay in the panel (NOTES-panel) |
| Light theme | light board | tokens only (`--muted`, `--border`, `--mirage-pink`), no raw colours | expected ok, unverified by shot |

## Decisions (Codex decision)
- D1 Lyrics follow list sits above the editor instead of replacing it: keeps typing in place (owner ask "while working"); safest.
- D2 Insert current time stamps the caret LINE (LRC), not an inline `[[tc:]]` link: cues are LRC lines (`parseLyricCues`), so the stamp makes the line follow at once.
- D3 Lyrics documents only for follow/insert (Notes documents unchanged); command is a no-op returning false otherwise.
- D4 Stamp rounds down to 10 ms so the stamped line is already current; clamp 59:59.99 (shared parser limit).

## Follow-ups
- UIREVIEW 2170a03a-UIREVIEW-NOTES-lyrics-follow already queued in hold (manager decision).
- Section/marker link headings + Sync to arrangement: later NOTES slice (not created here; board item noted above).
- App shots in all themes once the harness is unpaused (reviewer step).
