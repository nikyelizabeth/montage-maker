# UI QA gate (`npm run qa:ui`)

Release gate (planning/CURRENT-RULES.md, UI/UX excellence): critical/high failures block a release.

## Commands

| Command | What it runs |
|---|---|
| `npm run qa:ui` | Static stages (design-token lint, control ratchet, inventory, shortcut reachability) plus the app harness, **pr** matrix. |
| `npm run qa:ui -- --static` | Static stages only (harness reported "untested"). |
| `npm run qa:ui -- --matrix=nightly` | **Nightly matrix**: 8 themes (mirage, studio, hardware, light, gray, pink, hc, hc-light) x 3 sizes (1366x768, 1920x1080, 3440x1440) x 2 scales (100%, 150%). |
| `npm run qa:ui -- --update-baselines` | Rewrite `test/ui/baselines/*.png` after reviewing intended visual changes. Commit them. |

The harness itself: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-ui-harness.mjs --matrix=pr|nightly|smoke`.

There is no scheduler in this repository. To run the nightly matrix, call the nightly command above from the machine's task scheduler (or the agent runner) once a day; it takes much longer than the pr matrix (about 4x the pr cells). Nightly baselines for the extra themes and the 3440x1440 size do not exist until the first `--matrix=nightly --update-baselines` run is reviewed and committed; until then those cells report "no baseline" (medium).

## Surfaces driven

Home (command `file.home`), Montage, Music and Combined studios (`MM_FLAG_MUSIC_STUDIO=1`), Library, Convert, Split/Trim, Jobs, Browser, Command Search (Ctrl+Shift+P), Preferences, Profile, Media Player, and the component gallery. Login, Live, Capture, Image and Documents have no command, window or flag in the current build and are reported "untested: not present"; a release that adds one must add its driver to `planning/app/checks/qa-ui-harness.mjs`.

## Parallel harness

`npm run qa:ui -- --shards=N` defaults to `min(6, max(1, floor(cpu cores / 2)))`; `--shards=1` runs the serial matrix. Themes stay together within each size/scale group to preserve navigation state, so concurrency is capped by the selected size/scale groups (four for pr; six for nightly). `--only=1920x1080@150` still selects all themes for that group. Each worker has a unique TEMP root, isolated app data and debugging-port range, writes `results-<shard>.json`, and the coordinator writes `results.json` only after every worker succeeds; duplicate result keys fail the merge. Common drivers and unavailable-surface rows run once. The existing report name and Checks count are retained.

Agent rule: run the parallel matrix under the single shared hardware lock (the qa:ui coordinator does this through `planning/hw.ps1`), and wait for the merged report with `node planning/app/wait-qa-ui.mjs <ISO start>` before ending the session.

Validation note: the initial three-run sharding comparison retained all 730 checks and identical statuses/severities, but 12 visual rows differed in numerical detail/bounding box. The follow-up retained 730 checks and reduced the three-run comparison to three differing full rows (two Music Light rows and one Video Light row); strict full-row determinism remains open (see `planning/reports/ARCH-qa-ui-determinism.md`). No baseline refresh or threshold relaxation was used.

Residual note (ARCH-qa-ui-determinism-residual): `STABILIZE` now waits for every `<img>` to load and decode before each screenshot (no masking, no tolerance change). Two targeted `--only=1366x768@100` runs gave identical findings (37 fail, same percentages and regions), and two PR runs with `--shards=4` both ended `pass 573, fail 152, untested 5` (730 checks), with the visible part of the second run's findings equal to the first. The cause of the earlier Video Light thumbnail corner pixels (46 px, y391-398) is not proven beyond image decode timing, and the Music Light 1366/1920 rows (engine-stopped state) were not re-examined. Treat parallel shards as a fast pre-check (statuses and severities are identical); the serial matrix (`--shards=1`) remains the release QA gate. A serial run was not repeated in this task.

Re-triage (STAB-qa-ui-determinism, 2026-11-22, lane-b): the historic home / dialog-command-search / profile medium class (and pr browser/music visuals) all **pass** after the FIX-QA-1.7.2-ui Documents-tab baseline refresh — no further baseline rewrite. PR matrix that day: `Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 2`; the two highs were design-token raw `#444` fallbacks in Image filters/retouch UI and the browser real-OS-clicks driver (`bookmarkMenus.onBar` false), not visual medium noise. Details: `planning/reports/STAB-qa-ui-determinism.md`.


## Deterministic harness inputs

The matrix seeds a synthetic missing-Library path under the caller's TEMP root, independent of each worker's random private profile. The path is never created or deleted; an existing path fails fixture setup. `startFresh({ initialSettings })` seeds only a new isolated profile and refuses to overwrite existing or encrypted settings. Browser uses the existing blank-homepage/startup preference, avoiding live network content and time-varying search URLs. These are fixture inputs, not screenshot text masks.

The Media Player is closed with its own dock button after its check and before another surface is entered. A dock that stays open fails setup rather than silently leaking into the next theme. Baselines and comparison thresholds remain unchanged. The existing CPU/disk placeholders are maintained through capture to prevent a React polling update from repainting live measurements between preparation and capture; the Library free-space measurement also uses a fixed value. Only these named measured fields are normalized. Audio-engine readiness, errors and controls remain real and can still fail determinism.
