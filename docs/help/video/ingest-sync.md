# Sync camera clips with recorder audio

Line up separately recorded sound with camera clips by **source timecode**, **BWF time reference**, or **waveform** comparison. You choose the camera clips and the recorder files, then **Analyse**. Each camera clip gets a result row. Unclear or ambiguous matches are listed with a reason and are **never applied**.

This panel does **not** move clips on a timeline yet. It is an analysis report only. Applying an offset to a project clip is a later step.

## Use it

1. Open **File › Import › Sync camera clips with recorder audio…** (or Ctrl K → the same command; short label **Sync**).
2. **Choose camera clips…** and **Choose recorder files…** (main-process file dialogs).
3. Click **Analyse**. Progress shows **Comparing…**. Cancel stops the run.
4. Read the table: camera clip, recorder file (or candidate list), result badge, offset, method, and detail.

| Result | Meaning |
|---|---|
| Matched | One clear alignment (timecode, BWF, or waveform). Offset is seconds to add to the recorder start. |
| Ambiguous | Several plausible recorders or a weak/repetitive waveform peak. Nothing was applied. |
| Mismatch | Timecode/BWF present but does not agree. |
| Missing | No usable timecode/BWF/waveform match. |

Protected media is matched by **timecode only**. Waveform and BWF audio decode of protected files are refused so no derived audio sits on disk or in the shared cache.

## Shortcuts

- Ctrl K → **Sync camera clips with recorder audio…** (`media.ingestSync`). No dedicated key. Tier: Advanced.

## Limits

- **Does not change the project.** Results are on-screen only until a later apply/undo feature ships.
- **Not** Music [Timecode sync](../music/timecode-sync.md) (LTC/MTC follow/send between machines). Do not use this panel expecting LTC or MTC card ingest.
- Overlapping duplicate reels are refused unless reel/tape or iXML scene+take narrows to exactly one match — never first-wins.
- Decoy sessions cannot open the panel.

## Troubleshooting

- **Nothing was applied** on an ambiguous row. That is expected. Pick a clearer recorder set or use timecode-bearing files.
- **Protected media error on waveform.** Use clips that carry source timecode, or unlock/work with unprotected copies for waveform matching.

## Interface levels

Same dialog in Quick and Advanced. Advanced does not show extra matches.

## Related

- [Offload a card](card-offload.md) — verified copy from the card first
- [Ingest proxies](ingest-proxies.md) — proxy binding after Library prepare
- [Conform to originals](../library/conform-to-originals.md) — point offline Library items at originals
- [Timecode sync](../music/timecode-sync.md) — LTC/MTC machine link (different feature)

## Evidence

Harness `planning/app/checks/in-sync-ui.mjs` (IN-sync-b, 2026-11-22). Fixture WAVs; Mirage.

Setup: choose clips and recorders before Analyse.

![Sync panel — setup (Mirage)](images/in-sync-setup-mirage-1366x768.png)

Results: matched offset and an ambiguous row with “Nothing was applied.”

![Sync panel — results (Mirage)](images/in-sync-results-mirage-1366x768.png)
