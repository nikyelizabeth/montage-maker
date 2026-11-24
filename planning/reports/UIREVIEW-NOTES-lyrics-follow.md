# UIREVIEW-NOTES-lyrics-follow — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL (one medium)** → fix task `planning/queue-hold/2170a03a-FIX-NOTES-lyrics-follow-review.md` (+ re-review 2170a03b named in it).

Journey: songwriter keeps a Lyrics document open beside Music / Video / Music Video, sees the playhead's line, and stamps lines while typing. Logic is proven by tests in the parent report (notesLyricsFollow 6/6, npm test 7599 pass / 0 fail). This review covers how it looks and how usable it is.

## Evidence read
- Boards (opened and read as images): `planning/designs/concept/ProjectNotes.png` (Mirage), `planning/designs/concept/ProjectNotes-light.png` (Light).
- App shots: **none exist.** Harness paused (`planning/NO-APP-HARNESS`); the parent report lists no shots, and `planning/app/shots/` has no lyrics-follow shot. The review is therefore **from code**: `components/notes/NotesPanel.tsx` (LyricsFollow, lines 96–183), `components/notes/lyricsFollow.css`, `styles.css` `.notes-panel*` / `.notes-body` / `.notes-editor` (9562–9643), `ui/tokens.css`. Harness paused: findings marked "est." are CSS arithmetic and get confirmed on a real shot once the harness is unpaused.

## Difference table
| # | element | board | app (from code) | difference | severity |
|---|---|---|---|---|---|
| 1 | Insert current time / Sync to arrangement placement | pinned footer at the bottom of the Notes panel, always visible | `.notes-lyrics-actions` sits after the list (max 40vh) and the editor (textarea min-height 240px) inside the scrolling `.notes-body` | **At 1366x768 (est.)**: panel body ≈ 520 px tall. Title 30 + list (≈200 px for 5 lines, up to ≈295 px) + editor label/textarea ≈ 260 + actions ≈ 40 ≈ 530–630 px. With 5 or more timed lines, the feature's main action is below the fold. Users have to scroll the panel to find it, and scrolling also moves the follow list out of view. | **medium** |
| 2 | Lyrics text shown twice | board shows only the read/follow view | follow list above **and** an editable TextArea with the same text below (parent decision D1, editing stays in the panel) | Shows the same content twice and takes vertical space (it causes #1). D1 is accepted (typing in place is the owner's ask), so no change is requested here beyond #1. | low (accepted deviation) |
| 3 | Section headings "VERSE 1 · LINKED TO ARRANGEMENT § VERSE 1", "CHORUS · LINKED TO MARKER …" | shown | not shown | MISSING: section ↔ arrangement/marker links are a later NOTES slice (parent report). Not a protected-tier element. | low (MISSING, tracked) |
| 4 | "↳ arrangement Chorus · bars 17–24" link row | shown | not shown | MISSING, same later slice | low (MISSING, tracked) |
| 5 | Sync to arrangement | enabled button | `disabled` Button + title "Sync to arrangement is not built in the Notes panel yet" | Shown honestly as not yet built (owner rule: never fake a feature). OK. | none |
| 6 | Current line | pink left edge + pink tint, **regular** weight | `--mirage-pink` 2px edge + 16% tint (works in Light too) **+ font-weight 600** | Bold shifts the line's text width as the playhead moves on, so wrapped lines can reflow. Board is not bold. | low |
| 7 | Lyrics badge | pink pill ("Lyrics") | `Badge tone="accent"` → `--accent-2` colour | Pill colour may differ from the board's pink, depending on the theme accent. | low |
| 8 | Timed stamp font | mono, muted | `--font-family-counter` (Share Tech Mono; UI font when the user picks plain counters), `--font-xs`, muted | Matches; the plain-counter preference is respected. | none |
| 9 | Line text font | serif | UI font | Font family is flexible (design philosophy); accepted. | none |
| 10 | "follows playhead" tag | muted small text after the badge | `.notes-doc-follow` muted `--font-xs` | Matches | none |
| 11 | Light theme | light board, pink tint row | tokens only (`--muted`, `--border`, `--mirage-pink`, color-mix), no raw colours | Expected OK; **unverified by shot** (harness paused) | — |
| 12 | Keyboard / focus | — | List rows are non-interactive `<li>`; the list scrolls itself without moving focus; the caret is restored after Insert; Esc closes the panel | Insert has no shortcut while typing (it is a held command, so Tab to the button is the only keyboard path). Acceptable for a held command, and the fix task should not add a key. | low |
| 13 | Command registry | — | `notes.insertCurrentTime` registered, held, no args/text | OK; button and command share one implementation | none |
| 14 | Duplicate controls / clutter | — | one Insert, one Sync, no extra hint lines | OK | none |

Protected tier (brand, menu row, studio pill, Notes panel identity): unchanged by this slice, so there is no high finding.

## Fix requested (medium #1, plus low #6 because it costs almost nothing)
- Make the lyrics actions a footer that stays visible at the bottom of the Notes panel (outside or sticky at the bottom of `.notes-body`). Board: "Insert current time" and "Sync to arrangement" sit bottom-left.
- Optional low #6: drop `font-weight: 600` from `.notes-lyrics-follow li.is-current` (edge + tint are enough, as on the board).
- Lows #3/#4 stay in the later NOTES slice. #2 and #7 are left to the builder's judgement.

## Not done / notes
- No app screenshots: harness paused. Re-review 2170a03b reads real shots once the harness is unpaused, otherwise a code + test review.
- Working tree had unrelated dirty paths on entry (planning/reports/*, test/ui/baselines/*, src/renderer/src/styles.css, nodeEdit.ts, etc.). I did not touch or commit them.
- Manager SIGNOFF: not requested (FAIL).
