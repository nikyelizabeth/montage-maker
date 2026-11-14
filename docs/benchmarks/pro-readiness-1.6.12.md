# Pro readiness 1.6.12 (R12b-pro-readiness) — gate matrix

Hardware: this PC, Windows 11 Home 10.0.26300, Intel i9-10900K (10C/20T). Internal results only. Anything not listed is **untested**, never zero. **Do not call shipping features "professional" in marketing/help until R1–R7 Status = pass.**

Authoritative for 1.6.12 claims. Prior numbers: `docs/benchmarks/pro-readiness-1.6.9.md`. Checklist source: `planning/roadmap/PRO-READINESS-CHECKLIST.md` (sync status column from this table). Report: `planning/reports/R12b-pro-readiness.md`.

## Status matrix (2026-11-14, Agent: cursor)

| # | Goal | Status | Evidence paths | Gaps / fix notes |
|---|---|---|---|---|
| R1 | Stable 64/128 sample recording, 8–16 inputs + 32 tracks | **partial** | `pro-readiness-1.6.9.md` R1 (10 min 2-input streaming writer 8/8, null clock); 32/64-track playback rows | Real-device 64/128 record with 8–16 inputs **untested** → `02-R12b-mastering/3620a-gap-R1-real-device-multitrack-record.md` |
| R2 | Audio/MIDI timing across tempo changes and timeline edits | **partial** | `pro-readiness-1.6.9.md` R2 + seek/loop; **2026-11-14 QUIET** `hw.ps1 soak-rt`: 64=1 miss / 0 overrun; 256/512/1024=0/0 | Tempo-map + MIDI timing **untested**; 64-frame timer-pacer miss residual → keep existing 64-frame follow-ups |
| R3 | Accurate PDC incl. sidechains / complex buses (null tests) | **planned** | none | Needs E6 + ME-3 → `3620b-gap-R3-R4-R5-R7-feature-gated.md` |
| R4 | Plugin crash recovery without corrupting projects | **planned** | none | Needs E6b isolation modes → same gap note |
| R5 | Seamless recording, punch-in, loop takes, comping | **planned** | none | Needs 1.6.11–1.6.12 recording polish → same gap note |
| R6 | Repeatable offline exports, bit-identical / sample-accurate | **partial** | `pro-readiness-1.6.9.md` R6; **2026-11-14** `npm run qb:pro3` 2/2: sha256 `b4780d207b81e17a1cf9c3d6ccaa836239fe9cc81adad26dd9ef6c0bfe88bac0` identical both runs | Cross-tool sample-accurate sync **untested** → `3620c-gap-R6-cross-tool-sync.md` |
| R7 | Clean reopen of large projects (128 tracks, plugins, automation) | **planned** | qb-music-1 reopen only (small) | 128-track reopen fixture → `3620b-gap-R3-R4-R5-R7-feature-gated.md` |
| R8 | 1 h and 8 h playback+recording soak @64/128, zero unexplained dropouts | **partial / not passed** | 1 h historical in `pro-readiness-1.6.9.md` (128 met after RT fix; 64 not met on timer pacer); short recheck 2026-11-14 above | **8 h not run**; recording-during-soak not run → `3620d-gap-R8-8h-soak.md` |
| R9 | A/V sync after seek / loop / export (Combined) | **measured (partial)** | `combined-reference-production.md` step 6: flash/click offset **0.0 ms** (limit 33.3 ms); `test/combinedJourney.test.ts` 6/6 (2026-11-14) | Song not mixed into video export (NOT AVAILABLE YET); seek/loop A/V on real device lightly covered |
| R10 | Windows / macOS / Linux on representative hardware | **planned** | Windows only for above | macOS/Linux unverified |

## 2026-11-14 QUIET rechecks (this PC)

QUIET held for short soaks only (moved to `planning/_to_delete/QUIET-R12b-pro-readiness-2026-11-14` after). Scarlett Solo 3rd gen was present (qb:pro3 opened Focusrite Usb Audio).

### `powershell -File planning/hw.ps1 soak-rt` (`npm run soak:rt`, 60 s × 4 sizes, 16 tracks sine+loop, 48 kHz, null-clock pacer)

| Frames | Deadline misses | Callback overruns | CPU avg / peak | Working set start/max/end | Late commands |
|---|---|---|---|---|---|
| 64 | **1** | 0 | 3.47 % / 50.98 % | 25.2 / 25.5 / 25.5 MB | 0 |
| 256 | **0** | 0 | 2.28 % / 9.78 % | 25.6 / 25.6 / 25.6 MB | 0 |
| 512 | **0** | 0 | 2.07 % / 9.44 % | 25.6 / 25.6 / 25.6 MB | 0 |
| 1024 | **0** | 0 | 1.89 % / 5.75 % | 25.6 / 25.6 / 25.6 MB | 0 |

Worst @64: phase **schedule** late start 2264 us (busy 61 us) of 1333 us budget — same timer-wake class as prior reports, not engine mix cost.

### `npm run qb:pro3` (2/2 pass)

| Check | Result |
|---|---|
| 32-track repeat export ×2 | both 2 880 044 bytes, sha256 `b4780d20…e88bac0` identical (2081 ms / 3071 ms) |
| Simulated disconnect/reconnect | Speakers (Focusrite Usb Audio), 48 kHz / 256; 1 disconnected event; service alive; reopened (`audioOpen: true`) |

### R9 unit parse (`node --import ./test/ts-hooks.mjs --test test/combinedJourney.test.ts`)

6/6 pass (parseFps / flashes / clicks / frameMs / pair / inSync).

## Marketing / release language

Until R1–R7 are **pass** (not partial/planned):

- Help, What’s New, store copy, and release notes must **not** claim “professional” DAW readiness.
- QA-1.6.12 must treat open R1–R7 rows as release blockers for that claim; R8 8 h + R9 must be **measured** (fail → fix task, never skip). See `02-R12b-mastering/gates/3697-QA-1.6.12.md`.
