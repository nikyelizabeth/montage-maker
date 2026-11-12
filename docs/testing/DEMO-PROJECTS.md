# Demo projects for UI review

Populated, licence-clean projects so UI reviews and `qa:ui` judge **real content**, not empty shells.

## Why

Empty fixture projects make UIREVIEW and mockup comparisons score layout against blank timelines. These demos give every key surface a deterministic, synthesised arrangement (no third-party media, no owner files).

## Generate

```bash
node --import ./test/ts-hooks.mjs test/fixtures/demo-projects/build.mjs --out %TEMP%/mm-demo-projects
```

The builder **reuses** `npm run fixture:demo` (`scripts/fixture-demo.mjs`), then enriches:

| Project | Acceptance |
|---------|------------|
| **Demo Video** | ≥20 mixed items (clips + stills + audio beds + text scripts), panels, music bed |
| **Demo Song** | 8–14 tracks (audio, MIDI instruments, drum bus, aux/send, takes, markers, automation) |
| **Demo Combined** | Video + music section for Music Video studio |
| **Home recents** | Eight recent projects + cover thumbs (from fixture:demo `--kind home`) |

Open with `MONTAGE_USER_DATA=<out>/profile`. Media and project paths are written under `--out` only (never under a real user profile).

Validate:

```bash
node --import ./test/ts-hooks.mjs --test test/fixtures/demo-projects/validate.mjs
```

## qa:ui populated matrix

Default empty-state harness is unchanged. Populated evidence:

```bash
npm run qa:ui -- --populated-only --update-baselines   # write new populated-* baselines
npm run qa:ui -- --populated-only                      # compare
npm run qa:ui -- --populated                           # full gate + populated
```

Surfaces (every theme × `1366x768@100` + `1920x1080@125`):

- `home` — Home with recents
- `video-step1` … `video-step5` — Video Quick steps
- `music-arrange` / `music-mix` / `music-edit`
- `music-video` — Music Video studio

Baseline ids: `test/ui/baselines/populated-<surface>-<theme>-<combo>.png`. List: `scripts/qa-ui/populated-surfaces.mjs`. Harness: `scripts/qa-ui/populated-harness.mjs`.

## UIREVIEW / mockup comparisons

Use populated Mirage shots as the default app evidence against boards **MainV3**, **HomeV2**, and **MediaToolsV2** (`planning/designs/concept/`). Side-by-sides for this task live under `planning/reports/QA-populated-demo-projects-for-ui-review/`.

## Licence

All media is synthesised (FFmpeg lavfi gradients/tones + deterministic WAV). No stock libraries, no user recordings.
