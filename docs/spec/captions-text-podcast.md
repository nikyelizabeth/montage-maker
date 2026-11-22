# Captions / text-based editing / podcast / take stacks / boards (1.8.3)

Activation contract for RELEASE-MAP **1.8.3** / PLAN **4920**. Binding companion: `planning/reports/CA-contract.md`. Extend existing K9 whisper host, `captions.ts` / TextSpec, board model/storage, and music/MV take paths — **never** fork a second STT, text, or board engine.

## Criteria → task Ids

| Criterion | Acceptance (source) | Task Id | Notes |
|---|---|---|---|
| **K9** Local auto-captions runtime | Opt-in whisper.cpp + model manager; `registerTranscriber`; non-protected Library speech only | **CA-contract** verifies 4924; deepen only if ledger gaps | Already shipped |
| Timed caption track from transcript | Segments → `text.addCaptions` → Text blocks; SRT/VTT export; stale badge; harness | **CA-contract** verifies 4925/4925b | Already shipped |
| **ST-2** Burned-in styled subtitles | Styled caption overlay for social aspects; preview/export same-time; safe zones | **CA-caption-polish** | Extend burnIn overlay — TC/watermark burn-in is **not** ST-2 |
| Caption / title style presets + T2 deepen | Caption styles beyond TITLE/SUBTITLE defaults; VTT import into text blocks | **CA-caption-polish** | Reuse `player.ts` `parseVtt`; no third parser |
| **NF-2** Text-based editing | Transcript panel, text-cut/ripple, filler/silence review | **CA-text-edit** | Music Labs `stripSilence` is **not** NF-2 filler |
| **NF-8** Podcast / interview mode | Two-speaker preset, levels/loudness, chapter markers | **CA-podcast** | Camera export + publish → **90-DEFERRED** / 1.8.3b |
| **SP-1 / PW-9** Take recognition / stacks | Video take stacks + relationship graph; confirm/split/swap | **CA-take-stacks** | Extend music/MV takes — never delete them |
| **DC-7 / DO-8** Storyboard + brainstorm boards | Document boards on 4944 model + 4944b storage | **CA-boards** | Montage `Storyboard.tsx` is a **different** surface |
| **SF-5** Caption translation | Local/provider, side-by-side | **90-DEFERRED** / 1.8.3b | Opt-in AI |
| **DO-1** Script-to-caption alignment | Forced alignment + mismatch report | **90-DEFERRED** / 1.8.3b | Timing via `scriptCues` exists; forced align deferred |
| Script-to-rough-cut | Match + apply from script/board | **90-DEFERRED** / 1.8.3b | |
| **K11** Project templates / gallery | Project template format | **90-DEFERRED** | `sceneTemplates` ≠ project templates |
| Font catalogue download | User-action download/embed | **90-DEFERRED** | Local import exists |
| Help / honesty | Truthful help + tutorials for newly possible stages | **CA-help-tutorials** | Settings captions page already shipped |

No RELEASE-MAP headline or parenthetical criterion for this cut is unmapped (parentheticals that miss the first slice are explicitly **90-DEFERRED** / 1.8.3b).

## Activation ledger (summary)

| Feature | Status | Primary symbols | Tests / evidence | 2000* owner |
|---|---|---|---|---|
| K9 whisper.cpp STT + Captions settings | **shipped** | `WhisperHost`, `createWhisperPrepare`, `registerTranscriber` (`whisperTranscriber.ts`); Captions under Preferences → Advanced | `test/whisper.test.ts`; report `4924-CA-K9-runtime.md` | none — verify only |
| Timed captions + Add captions | **shipped** | `splitSegment`, `captionCues`, `toSrt`/`toVtt`, `captionsStale` (`captions.ts`); `text.addCaptions`; `libraryTranscriptSrt`; `addCaptionsFromAsset` | `test/captions.test.ts`; harness `captions-4925b.mjs`; reports `4925`/`4925b` | none |
| SRT import/export + VTT export | **partial** | `parseSrt` (`text.ts`); Text Export via `toSrt`/`toVtt`; player `parseVtt`/`srtToVtt` | `test/text.test.ts`, `test/playerTracks.test.ts` | **CA-caption-polish** (VTT-into-text) |
| Caption / title style presets | **partial** | `TITLE_STYLE`, `SUBTITLE_STYLE`, `DEFAULT_STYLE` (`text.ts`); TextPanel | text/captions tests | **CA-caption-polish** |
| Styled caption burn-in (ST-2) | **missing** | `burnIn.ts` / `burnInExport.ts` are TC/watermark only today | `test/burnIn*.test.ts` | **CA-caption-polish** |
| Font local import / embed | **partial** | `fonts.ts`, `importFonts`, `usedFonts` | text tests | deepen → **90-DEFERRED** for catalogue download |
| Transcript panel / text-cut / filler | **missing** | Analysis transcript exists; no `TranscriptPanel` | — | **CA-text-edit** |
| Music Labs strip silence | **shipped (decoy)** | `labs.stripSilence`, `stripSilence` helpers | music Labs tests | **not** NF-2 filler |
| Podcast workspace / chapters | **missing** | Loudness target id `podcast` only (`mixerViewLoudness.ts` / presets) | loudness tests | **CA-podcast** |
| Music / MV take lanes | **shipped (adjacent)** | `comping.ts`, Music Video take state / `cmWave2Takes` | music/MV take tests | extend under **CA-take-stacks** |
| Video take stacks product | **missing** | No unified video stack UI / recognition product | — | **CA-take-stacks** |
| Board model + encrypted storage | **shipped** (foundation) | `board.ts` (`emptyBoard`, `addCard`, …); `boardStorage.ts` (`saveBoardFile`, sealed thumbs/index) | `test/boardModel.test.ts`, `test/boardStorage.test.ts`; reports `4944`/`4944b` | **CA-boards** wires UI |
| Document storyboard / brainstorm UI | **missing** | Model/storage ready; no DC-7/DO-8 editor product | — | **CA-boards** |
| Montage timeline Storyboard | **shipped (decoy)** | `Storyboard.tsx`, timeline Storyboard toggle | timeline UI | **not** DC-7 |
| Translation / rough-cut / K11 / font CDN | **missing** | — | — | **90-DEFERRED** / 1.8.3b |
| Captions settings help | **shipped** | `docs/help/settings/captions.md` | offline help | feature help → **CA-help-tutorials** |

Full path/symbol tables and copy-paste Owns: `planning/reports/CA-contract.md`.

## Binding product rules

- **No second STT / text / board engine.** Deepen `whisperTranscriber.ts`, `captions.ts`, TextSpec/`text.ts`, `documents/board.ts`, `boardStorage.ts` only when a concrete ledger gap blocks the map.
- **User opt-in** before any network call or model/font download; keys only in secure storage; no paid services.
- **No GPL/AGPL** in product builds; MIT/BSD/Apache (LGPL dynamic/replaceable only). Whisper.cpp + OpenAI Whisper weights are MIT (pinned in 4924).
- **Protected media:** transcripts, caption scripts, boards, take indexes stay encrypted; never plaintext to disk or shared cache. Protected STT stays **fail-closed** (`libraryTranscriptSrt` refuses protected domain) until a sealed pipe exists (DEFERRED).
- **Real-time audio thread never waits** on STT, caption, board, or take jobs; DAW RT safety tests unchanged.
- **Decoy / exposed-commands:** nothing added to `docs/automation/exposed-commands.json`; decoy reaches no new channels. Confirmed at activation: no caption/whisper/transcript/board/podcast command ids in that file.
- Project format: **additive only** (optional fields + `requires-features`); no destructive migrations. Boards stay profile-local (outside project format) unless a later task explicitly adds optional project links.

## Name collisions (do not conflate)

| Surface | Path | Role |
|---|---|---|
| Montage timeline Storyboard | `Storyboard.tsx`, timeline view toggle | Scene tiles / outline for the edit — **not** DC-7 |
| Document storyboard / brainstorm board | `documents/board.ts` + `boardStorage.ts` + CA-boards UI | DC-7 / DO-8 |
| Music Labs strip silence | `labs.stripSilence`, `shared/music/stripSilence` | Arrangement Labs — **not** NF-2 filler review |
| Video filler / silence review | CA-text-edit TranscriptPanel path | NF-2 |
| TC/watermark burn-in | `burnIn.ts`, `burnInExport.ts` | Existing overlay — **not** ST-2 styled captions |
| Styled caption burn-in | CA-caption-polish overlay plan extension | ST-2 |
| Music / MV takes | `comping.ts`, Music Video take UI | Adjacent — preserve |
| Video take stacks | CA-take-stacks | SP-1 / PW-9 product |
| Scene title templates | `sceneTemplates.ts` | Title cards — **not** K11 project templates |

## Help pointers (existing; no rewrite in this task)

- `docs/help/settings/captions.md` — opt-in whisper packs, Captions settings, protected refuse honesty
- Documents mind-map / script pages under `docs/help/` — adjacent; document-board storyboard pages → **CA-help-tutorials** after features land
- Feature help for caption styles/burn-in, transcript text-edit, podcast, take stacks, boards → **CA-help-tutorials**
