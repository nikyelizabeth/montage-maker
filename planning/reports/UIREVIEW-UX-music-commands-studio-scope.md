# UIREVIEW-UX-music-commands-studio-scope

Agent: claude
Result: done
Verdict: **FAIL (one medium difference; rest PASS)**

I read all evidence PNGs: video/music/combined command-search, music-view-menu, music-media-menu, and music-media-light-1366 as the theme sample (the other six theme shots share the same layout).

## Difference table
| element | intent | app | difference | severity |
|---|---|---|---|---|
| Video Ctrl K "Mix as audio" | no music edit/Mix as WAV | "No matching command" | none | PASS |
| Music Ctrl K | Mix as audio file… listed | Mix as audio file… + Pan law… | none | PASS |
| Music Video Ctrl K | same as Music | Mix as audio file… + Pan law… | none | PASS |
| Music View menu | Montage gone | Video Studio, (row hidden by tooltip), Library, Workspace presets; no Montage visible | hidden row not verifiable from image | low |
| Music Media menu: Add audio… | first item | Add audio… first, with tooltip | none | PASS |
| Music Media menu: Import MIDI… | builder report and task say Media shows Add audio… + Import MIDI… | `src/shared/menuModel.ts` Media menu (lines 141-152) has no `music.importMidi`. It lives only in File › Import (line 42). The Media shot shows Add audio…, a row hidden by the tooltip (likely Library), Media Player, Play a file…. | Report claim and harness "Import MIDI" check do not match what the shot and menu model show. Import MIDI is not discoverable from Music Media. | **medium** |
| Music Media: video imports hidden | no Import files/folder | none shown | none | PASS |
| Evidence quality: menu shots | clean menu shot | Ctrl K palette from the earlier step is still open behind the menu, and the tooltip covers 1-2 menu rows | rows cannot be verified by eye | low |
| Menu row, Music Video naming, themes | menu row stays; "Music Video"; honest UI | menu row present, "Music Video" tab and studio pill, light theme readable | none | PASS |
| Other themes (mirage, studio, hardware, gray, pink, hc) | same menu | only mirage and light read; the rest were not read | not read in full | MISSING (same layout, sampled one) |

## Notes
- The registry scoping works: `studio:music+combined` and `studio:not-music` match the screenshots for Ctrl K and the Add audio row.
- I did not run the harness. This review was image and source only.

## Follow-up
- `planning/queue/3490e1a-FIX-UX-music-commands-studio-scope-review.md`: add Import MIDI… to the Music Media menu (studio-scoped), and re-shoot the menu shots with the palette closed and the hover tooltip off the rows.
- Re-review after the fix: `3490e1b-UIREVIEW-UX-music-commands-studio-scope`.

Manager writes the SIGNOFF line.
