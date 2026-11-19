# Vertical and square versions (CM-6)

When you export a Music Video (or any single-layout montage) as one whole file, **Also make** can write a **Vertical 9:16 crop** and a **Square 1:1 crop** next to the main file in the same job. Details and screenshots: [Export estimate and the AI button](../video/export-estimate-and-assistant.md#also-make-a-smaller-copy-vertical-and-square-versions).

## What this build does
- Multi-format export in one job: main + optional 720p + vertical + square (up to four extra versions total).
- Without per-shot focus overrides, Vertical and Square are centred crops of the finished picture.
- With per-shot focus overrides (`aspectFocus` on a clip), Vertical and Square are **re-composed** at 9:16 / 1:1 around that focus (then panel focus, then centre). The project stamps `requires: aspect-reframe` so an older build will not save over those overrides.
- Preview aspect chips (16:9 / 9:16 / 1:1) on the Video and Music Video preview switch the viewer only — they do not change the project’s export resolution.

## What is not in this build yet
- Automatic subject or people tracking.
- Media Tools aspect chips still fit inside a box (no crop / reframe there).

Use **Export › Also make** for Shorts / Reels / square social cuts. Set a per-shot focus when you need the reframe compose to keep a subject in frame.
