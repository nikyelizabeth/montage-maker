# Demo projects (UI review fixtures)

Licence-clean, deterministic projects for populated UI screenshots and UIREVIEW evidence.

## Generate

```bash
node --import ./test/ts-hooks.mjs test/fixtures/demo-projects/build.mjs --out %TEMP%/mm-demo-projects
```

Reuses `npm run fixture:demo` (`scripts/fixture-demo.mjs`), then adds enough media/tracks for the QA-populated-demo acceptance:

| Project | Contents |
|---------|----------|
| Demo Video | ≥20 mixed items (video + stills + audio beds + text scripts), panels, music bed |
| Demo Song | 8–14 tracks (audio, MIDI, bus, aux/send, takes, markers, automation) |
| Demo Combined | Video + music section (Music Video studio) |
| Home recents | Eight recent projects + covers (from fixture:demo `--kind home`) |

Open with `MONTAGE_USER_DATA=<out>/profile`. See `docs/testing/DEMO-PROJECTS.md`.

## qa:ui

`npm run qa:ui -- --populated` runs the populated surface matrix (every theme × 1366x768@100 + 1920x1080@125) via `scripts/qa-ui/populated-harness.mjs`.
