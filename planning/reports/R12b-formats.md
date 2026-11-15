# R12b-formats: mix export formats + metadata

Agent: claude-opus | Result: done | Release 1.6.12 | Lane A

Journey status: the Music Studio "Mix as audio file" journey stage is intact. With empty tags the dialog sends exactly the request it sent before (tested). The mix can now carry real tags. A real in-app FLAC render wrote all eight tags, and ffprobe read them back.

## What and why
- **Starting point:** WAV 16/24/32, AIFF 16/24, FLAC 16/24 and MP3 128–320 were already exported through the render jobs (DAW-D17). The only metadata was a title tag, and WAV files had none. This task added the metadata the goal names and proved the whole format matrix runs through the jobs queue.
- **Request contract** (`src/shared/audioRender.ts`): `RenderRequest.tags?: RenderTags` with artist, album, year, track, genre, isrc and comment. The validator refuses unknown keys, control characters, untrimmed values, a year that is not 4 digits, a track outside 1–999, an ISRC that is not the 12-character stored form, a comment over 250 characters and other fields over 120. `normalizeRenderTags` trims the values, drops empty ones, and removes hyphens and spaces from the ISRC and upper-cases it.
- **Writers:**
  - WAV: own RIFF `LIST/INFO` chunk (`wavInfoChunk`: INAM/IART/IPRD/ICRD/ITRK/IGNR/ICMT, UTF-8, NUL-terminated, even-padded), placed before `data`. The header is unchanged when there are no tags. ISRC is not written because INFO has no ISRC field (its "ISRC" id means *source*).
  - AIFF: `NAME`/`AUTH`/`ANNO` chunks in ASCII (any other character becomes `?`, as NAME did before). Album, year, track, genre and ISRC are not written because AIFF has no chunk for them.
  - FLAC/MP3: the bundled FFmpeg's `-metadata` (Vorbis comments; ID3v2.3, with ISRC as `TSRC`). The WAV piped to the encoder stays bare.
- **UI** (`RenderMixDialog.tsx`): the Advanced **Metadata** group now has Artist, Album, Year, Track number, Genre, ISRC and Comment under the Title tag, using the same `TextField` component. The per-format support line sits behind the existing Audio "?" popover, with no hint lines. The Normal view is unchanged, and goals never set tags.
- **Codex decisions:**
  - The fields stack in one column, like the dialog's other groups; no new grid pattern was added.
  - ISRC is not written into WAV (no standard field, so no made-up chunk).
  - AIFF does not get an `ID3 ` chunk: it is not a standard AIFF chunk, so the limitation is documented instead.
  - Real-time bounces still ignore tags, as they already ignored the title.
  - No export default changed. No codec, encoder, binary or library was added, so the notices are unchanged.

Touched modules: src/shared (audioRender contract + writers, exportGoals MixChoices/mixRenderRequest), src/main (audioEncode args, audioRender header call, audioPlaybackIpc passes tags to the encoder), src/renderer RenderMixDialog, docs/help/music/export-wav.md (+ image), docs/CODEC-LICENSING.md, docs/help/COVERAGE.md, docs/MAP.md (regenerated), planning/reports/UI-FEATURE-INVENTORY.md.
Owns deviation (Codex decision): `src/shared/audioRender.ts`, `src/shared/exportGoals.ts`, `src/main/audioEncode.ts`, `src/main/audioRender.ts`, `src/main/audioPlaybackIpc.ts` and `RenderMixDialog.tsx` are outside the literal `export*` globs. They are the export path itself (the same files R12b-dither-src touched), and only the symbols named above were edited.
Process note: the runner had already staged its promotion of `planning/CODEX-TASK.md`, so the cp1 commit included it. `planning/reports/UI-FEATURE-INVENTORY.md` was already dirty on entry with about 100 lines of someone else's uncommitted changes. My one-phrase addition there (the Metadata group fields) is left uncommitted together with those changes, so that I don't commit work that is not mine. The manager should commit it with its owner's changes.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/exportAudioFormats.test.ts`: tests 5, pass 5, fail 0. The **format matrix** runs wav16/24/32, aiff16/24, flac16/24 and mp3 through `AudioRenderJobs` with the real FFmpeg. ffprobe reports the right codec, 48 kHz, 2 channels and 1 s, and every tag is checked per format, including the absent AIFF tags and the absence of encoder/software/date tags. Also covered: tag validation and normalisation, the INFO chunk layout and RIFF size, the worst-case INFO size below the 4 KB WAV margin, AIFF AUTH/ANNO, and the ISRC encoder key per format.
- Neighbouring tests (audioEncode, audioRender, srcRenderJob, exportGoals, exportMusicRoute, audioRenderInstruments, realtimeBounce): tests 50, pass 50, fail 0.
- `npm run typecheck`: clean. `npm run docs:map`: regenerated (2269 files).
- Full `npm test`: the first run exited 1, but its output was cut off before the summary, so I could not see which test failed. A rerun of the same command with the spec reporter writing to a file gave tests 5225, pass 5217, fail 0, skipped 8. I treat this as a possible flake I could not identify, not as a confirmed pass of the first run.
- `npm run build`: ok.

## In-app check
`planning/hw.ps1 check planning/app/checks/r12b-formats.mjs`: **passAll true** on the first run. All eight fields were typed (ISRC as `GB-ABC-26-00001`), and the labels list Title tag, Artist, Album, Year, Track number, Genre, ISRC and Comment. The FLAC 16-bit job finished as done. ffprobe on the real file shows `flac`, 48000 Hz and tags title/artist "Ana Müller"/album/date 2026/track 3/genre/comment, with ISRC `GBABC2600001`.
Shots (all 7 themes, 1366x768): planning/app/shots/r12b-formats-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png. I read mirage, light and hc myself: the text is readable, the Advanced body scrolls (content height 1077 px in a 768 px window) and the footer and Render button stay visible. The help image is docs/help/music/images/export-metadata.png (the mirage shot).

Self-check (no board exists for this dialog's Advanced groups):
| element | expected | app | status |
|---|---|---|---|
| Metadata fields | same TextField as Title/Tail | same | ok |
| Field order | Title, Artist, Album, Year, Track, Genre, ISRC, Comment | same | ok |
| Per-format note | behind "?" | in the Audio popover | ok |
| Footer | unchanged summary | "FLAC 16-bit · whole song" | ok |
| Small window | footer visible | body scrolls, footer pinned | ok |
| Short fields full width | could be compact | full width | left to UIREVIEW (Flexible tier) |

## Follow-ups
- planning/queue/3711d1-UIREVIEW-R12b-formats.md (independent UI review; this is a medium task that changes a screen).
- Not done (not required here): validation errors appear only after you press Render, with no inline per-field error; an `ID3 ` chunk in AIFF; BWF `bext`/iXML for broadcast WAV; tags for real-time bounces; embedded cover art.

## Commits
- 78e9078ac cp1 (contract, writers, encoder args, dialog fields, format matrix test)
- cp2 commit: see the CODEX-LOG line (help, CODEC-LICENSING, COVERAGE, harness check + shots, report)
