# UIREVIEW-UX-music-commands-studio-scope-2

Agent: claude-opus
Result: done
Verdict: **PASS** (F8 fixed; one low evidence gap, no fix round needed)

Re-review of the F8 fix (FIX-UX-music-commands-studio-scope-review, 3490e1a). The dependency is done (CODEX-LOG lines 373/375).

## What I checked
- I read these images: `planning/app/shots/ux-music-commands-studio-scope/music-media-menu.png` (Mirage), `music-media-hc-1366.png` (High contrast) and `music-media-light-1366.png` (Light).
- Source: `src/shared/menuModel.ts:146-148`. The Media menu lists `music.addAudio` and then `music.importMidi`. `src/shared/commands.ts:134`: `music.importMidi` needs `studio:music+combined`.
- Test (run in this session): `node --import ./test/ts-hooks.mjs --test test/commands.test.ts` → `tests 22, pass 22, fail 0`. This includes the test "FIX-UX-music-commands-studio-scope-review: Media has Import MIDI after Add audio (also in File › Import); hidden in Video, shown in Music and Music Video".

## Difference table
| element | intent | app | difference | severity |
|---|---|---|---|---|
| Music › Media: Import MIDI… | visible right after Add audio… | Add audio…, Import MIDI…, Library, Media Player, Play a file… | none | PASS |
| Music Video › Media: Import MIDI… | visible | no shot; the unit test asserts `visible: true` for `studio: 'combined'`, and the same `studio:music+combined` need covers Add audio, which the first review saw working | proven by the test, not by a screenshot | low (evidence) |
| Video › Media: Import MIDI… | absent | no shot; the unit test asserts `visible: false` for `studio: 'video'` | proven by the test, not by a screenshot | low (evidence) |
| Ctrl K palette overlay behind the menu | closed | closed in all three shots | none | PASS |
| Hover tooltip covering rows | none | no tooltip, all rows readable | none | PASS |
| Video imports in Music Media | hidden | Import files/folder/From Library not shown | none | PASS |
| Themes (Mirage, HC, Light) | readable, menu inside the work area | text readable; HC has clear borders; Light menu is readable on its light panel | none | PASS |
| Themes Studio, Hardware, Gray, Pink | same | shots exist; not read (same layout as the three themes I read) | not read | low (sampled) |

## Verdict
PASS. Import MIDI… can now be found in the Music Media menu. The menu model and the passing test show it is scoped to Music and Music Video and hidden in Video. The menu shots are clean: no palette behind the menu and no tooltip over the rows.

## Follow-ups
None queued (review-loop cap). Optional evidence polish: add Video and Music Video Media-menu shots to the harness the next time that check is touched.

Product code was not changed. Manager writes the SIGNOFF line.
