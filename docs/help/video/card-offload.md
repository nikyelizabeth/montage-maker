# Offload a card

Copy camera media from a card (or a folder that holds a card dump) into one or two destination folders on this computer. Every file is checked against the card with SHA-256 before the copy is kept. A short report is written into each destination. **Eject** is offered only after every file verified on every destination. The card is only read: nothing on it is changed or deleted.

## Use it

1. Open **File › Import › Ingest: offload a card…** (or Ctrl K → **Ingest: offload a card…** / short label **Offload card**).
2. Choose the **card or folder**. The dialog shows how many clips and how much data it found.
3. Choose a **destination folder**. Optionally **Add a second copy…** (at most two destinations). Destinations must exist, must not be the same path twice, and must not sit inside the card (or the other way round).
4. Pick how folders are organised: **Keep the card’s folders**, **By day**, or **Camera / day / reel** (optional camera name).
5. Click **Copy and verify**. Progress lists each file. **Cancel copy** stops mid-run; partial `.mmpart` files are cleaned up.
6. When the report says everything verified, **Eject card** appears. Use it only if you want the OS to eject the volume. Close with **Done**.

Protected projects refuse offload: the copies and the report are plain files that list names, so they are not written while a protected project is open.

## Shortcuts

- Ctrl K → **Ingest: offload a card…** (`file.ingestOffload`). No dedicated key. Tier: Advanced.

## Limits

- The card / source is **never** deleted, renamed or written. Offload only reads it.
- Existing destination files are never overwritten. Same content → counted as already there; different content → left alone and the run is not fully verified.
- Real OS eject needs a real removable volume (harness uses a fake eject for tests). Confirm before removing a physical card.
- This is **not** Music [Timecode sync](../music/timecode-sync.md) (LTC/MTC machine link). It is not clip sync with recorder audio — that is [Sync camera clips](ingest-sync.md).
- Proxies and Library conform are separate steps after you import the copies: [Ingest proxies](ingest-proxies.md), [Conform to originals](../library/conform-to-originals.md).

## Troubleshooting

- **Missing destination / refused before copy.** Choose a real empty-enough folder that is not on the card.
- **Not fully verified.** Check the report for mismatched or skipped files; fix the destination and run again. Do not eject until verified.
- **Protected project open.** Close or switch to an unprotected project, then offload.

## Interface levels

Quick, Standard and Pro show the same dialog and the same results. No mode hides destinations or the report.

## Evidence

Harness `planning/app/checks/in-offload.mjs` (IN-offload / FIX-IN-offload-review, 2026-11-22). Fixture card; Quick mode; Mirage.

Setup: card chosen, one destination, organise options visible. Caption: nothing on the card will be changed.

![Offload a card — setup (Mirage)](images/in-offload-setup-mirage-1366x768.png)

Verified run: report present, Eject offered. The harness never ejects a real drive.

![Offload a card — verified (Mirage)](images/in-offload-verified-mirage-1366x768.png)

Refusal when a destination is missing (no Eject).

![Offload a card — refused (Mirage)](images/in-offload-refused-mirage-1366x768.png)
