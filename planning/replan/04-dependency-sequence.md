# 04 — Dependency-aware development sequence, critical path, throughput and bottlenecks

## 1. The actual critical path to the first public release

The critical path is mostly **legal, signing, identity and one unproven journey**. Feature breadth is not on it.

```
[A] M0 1.6.9: 3462i Combined E2E ──► result decides 1.0 scope (02)
[B] lane-B legal merge (3495f1/f2/f3: docs/legal/*, FFmpeg own build + source) ──► 3496 REVIEW ► 3497 QA ► 3498 prep ► 3499 1.6.9 draft
[C] OWNER O-2: engage lawyer with LEGAL-REVIEW-PACKET.md + LICENCE-ACTIONS.md  ──(external lead time, longest unknown)──►
      OWNER per-codec decisions (H.264 / AAC / HEVC / ProRes), LGPL libvips/libheif, Electron ffmpeg.dll, JUCE tier, EULA + privacy policy
      ──► 3514d build-time public codec profile (pulled forward from 1.6.10)
[D] OWNER O-3: buy signing (Azure Trusted Signing or OV/EV cert) ──► signing in protected release workflow (08)
[E] OWNER O-1 (Option C) ──► identity + updater filter/compare fix + importer (needs [D] before first outside install)
[F] M1 hardening (critical/high defects, recovery suite, in-app profile journeys, CI running)
[G] alpha ► beta (J1 8/8, J2, J4, 3462i in packaged signed build) ► RC ► OWNER creates PUBLIC-RELEASE-OK + public feed ► 1.0.0
```

**The longest chain is [C] (legal turnaround), followed by [D]. Both are owner actions. No amount of AI capacity shortens them, so they should start this week.**

The engineering critical chain is A → F → G, plus E in parallel. Neither ASIO nor plugins nor Foundations is on the path:
- ASIO is class 2 (02).
- WASAPI builds do not need `ASIO-EXECUTED`.

## 2. Work that can run concurrently (disjoint ownership)

| Stream | Owner lane | Files (Owns) | Depends on |
|---|---|---|---|
| S1 Core hardening fixes (01 §7) | A (Claude) | Per defect; `src/main/render.ts`, `src/main/security*`, profile modules (one at a time) | — |
| S2 Recovery suite + 3464 autosave | A (Claude, Opus review) | `src/main/project*`, `test/recovery*` | serialize with S1 when both touch project save |
| S3 CI actually running + qa:ui shards on hosted Windows | B (Cursor) | `.github/workflows/*`, `scripts/qa-ui/*` | owner allows CI push (O-6) |
| S4 Identity, updater, importer (Option C) | A (Claude, senior review) | `src/main/channel.ts`, `src/shared/updates.ts`, `scripts/dist.mjs`, new `src/main/importMaker.ts` | O-1; keyring parts serialize with S1 security fixes |
| S5 Help, tutorials, screenshots for 1.0 scope | B (Cursor) | `docs/help/**` | features frozen per area |
| S6 i18n string externalization (no translations) | B (Cursor) | `src/renderer/**` strings: **conflicts with every UI task**, so run per screen in short slices | after the UX 3490 batch |
| S7 Journey harnesses J2, J4 | B (Cursor) | `planning/app/checks/*journey*` | — |
| S8 Codec public profile (3514d subset) | A | build config, `scripts/dist.mjs` | legal decisions [C] |

## 3. Work that must be serialized

- Anything touching the **project format, keyring/crypto, protected media, or the audio real-time thread**: one change at a time, with senior review. This was a CURRENT-RULES gate.
- **Updater/identity (S4) → signing → first outside alpha.**
- **Release chain** REVIEW → QA → prep → release. Keep it, but make it a CI workflow (08) instead of four agent sessions.
- **Real-time soaks**: only in QUIET windows, never concurrent with builds (evidence: 4,158 misses contaminated vs 202 quiet; `planning/reports/NATIVE-rt-thread-priority-and-stall-fix.md:26-27`).

## 4. Order inside the first cycles

See `12-first-execution-cycle.md` for assigned tasks.

1. 3462i Combined E2E. Its outcome decides 1.0 scope.
2. Merge lane-B legal work, then the 1.6.9 release chain.
3. In parallel: owner actions O-1..O-3. S3 CI. S1/S2 hardening.
4. S4 identity after O-1.
5. Journeys J2/J4 harnesses, help (S5, S7).
6. Alpha.

## 9. Throughput and bottleneck evidence (owner addition items 3 and 4)

Window: 2026-11-06 17:27 → 2026-11-09 21:05 (3.2 days). This is the only instrumented window; `PILOT-METRICS.csv` has 1,882 rows. Sources: `git log develop`, `planning/CODEX-LOG*.md`, `planning/PILOT-METRICS.csv`, `planning/merge-b/`, `planning/logs/laneb-check-*.log`, `planning/agents-state.json`. `planning/metrics/` does not exist.

### 9.1 Integrated, tested output (not activity)

- develop received **1,441 commits since 2026-10-27**. That overstates delivery by roughly **3–4x**:
  - 26 % are checkpoint commits of the same task.
  - 30 are MAP regenerations.
  - About 71 are docs, plan or report commits.
  - Many Nov-7 commits are screenshot plus tiny CSS steps.
- Releases 1.6.0 → 1.6.8 shipped between Nov 3 and Nov 8. All are internal drafts. 1.6.9 is not released.
- **Task outcomes** (CODEX-LOG, Nov 8–9, 205 entries): 125 done, **75 partial (37 %)**, 5 blocked.
  - 57 of the 75 partials blame screenshots, harness, qa:ui or baselines.
  - 23 blame soak, native build, stale binaries or locks.
  - 6 blame pre-existing failures.
- **Lane B integrated output**: **2 merges in 3.2 days** (Nov 6 20:13; Nov 9 03:09) against **150 conflicts + 37 failed checks**. Its work went about 55 h without integrating, then another 18 h or more.
- **Proposed throughput metric (adopt)**: *integrated accepted changes per week*, meaning PRs or task commits merged to develop with all gates green, counted by task ID (not commits), split by risk class. Also track lead time (task ready → merged) and partial-rate. We cannot compute it accurately today because task IDs are not consistently in commit trailers; 09 fixes that.

### 9.2 Where the time goes

- **Lane A** was in agent sessions about **90 %** of the time (about 68 of 75.6 h; 797 sessions; 0 usage-limit events).
  - About **30–40 %** of session time went to tests, harness, soaks and review/fix loops rather than code.
  - On Nov 9 about 9 h went to real-time soaks (sessions of 180, 135, 114, 86 and 36 min).
- **Lane B**: about **3–4 h waiting or blocked per 1 h working**.
  - 70 of 102 sessions were PLAN drafts for 1.7–1.8.
  - 54 no-progress sessions.
  - 22 usage-limit events, from Antigravity (19), Codex (2) and Cursor (1).
- **Combined**: about **45–55 % of total agent time produced no integrated, tested feature work.** Uncertainty: medium; minutes come from bucket midpoints ±15 %, and the window is only 3.2 days.

### 9.3 Bottleneck verdict (owner question 4)

**Delivery is limited by machine and test contention, cross-lane integration and planning overhead, not by AI coding capacity.** The evidence:
1. **Cross-lane merge failures**:
   - About 100 conflicts in 4 h on Nov 7 came from the runner's own "sync shared planning files" commit clashing on `planning/CODEX-TASK.md`.
   - More conflicts came from binary PNGs in `planning/reports/fidelity/`.
   - About 27 failed checks came from one develop-side test (`test/ui/qaUi.test.ts:94`). Others came from a stale native binary, `rtIsolation` and `audioEncode`.
   - Lane B code was rarely the cause.
2. **Single PC**:
   - qa:ui pr is 13–14 min, longer than the 600 s agent foreground limit; it was killed or hung twice.
   - Real-time soaks need the whole machine (QUIET mode), which idles lane B.
   - `npm test` takes 50–70 s and is run twice per lane-B check.
3. **Planning overhead**:
   - 84 of 155 lane-A queue files are not build tasks (50 PLAN).
   - About 14 plan, research or legal tasks were added on Nov 9 alone.
   - CURRENT-RULES.md has grown to about 200 lines that every session reads.
4. **AI capacity**: lane A shows no usage-limit events, and Claude was never the limiting factor in the window. The fallback agents (Antigravity, Codex) did hit limits.

**Consequence**: adding more agents or a bigger plan would increase conflicts and contention. The levers are (a) hosted CI to take test load off the PC, (b) a merge path that does not conflict on planning or binary files, and (c) less planning. These are the three recommendations in 00.
