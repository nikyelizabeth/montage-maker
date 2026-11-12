# 00 — EXECUTIVE SUMMARY: Montage Mirage replanning (for owner approval)

Prepared 2026-11-09 by claude-opus (PLAN-full-replanning-program). Evidence is in files 01–13.
Nothing structural has been changed: no roadmap, version, branch, GitHub or pipeline change.

## Where we really are (01)

- **Verified on Windows (owner PC)**:
  - Video Studio
  - Music Studio (J1 stages 1–4 and 8; 128-frame real-time 0 overruns per hour)
  - Library
  - Export
  - Protected media
  - 3,077 unit tests: 0 fail
  - qa:ui 725/730 pass, 0 fail
- **Built but unproven**:
  - Music Video: 3462i end-to-end has never run.
  - Profiles, picker and Manager have never been driven in the app.
  - Browser and AI Assistant are only partly verified.
- **Planned only**: Image, Live/capture, Documents, plugins, macOS and Linux.
- **Not release-ready**:
  - Builds are unsigned.
  - CI has never run.
  - The update feed is private.
  - There is no i18n.
  - Legal gates are open (no `PUBLIC-RELEASE-OK`).

## Critical path to the first public release (04 §1)

```
3462i Combined E2E ─► M1 hardening ─► alpha ─► beta ─► RC ─► 1.0.0
OWNER: lawyer + codec decisions + EULA (longest, external) ─► build-time codec profile ─┐
OWNER: signing purchase ─► signed protected release workflow ───────────────────────────┤─► PUBLIC-RELEASE-OK
OWNER: version/identity decision ─► updater fix + new identity + importer ──────────────┘
```

**The longest links are owner and legal actions, not engineering.** Start O-2 and O-3 this week.
Not on the path: ASIO, plugins, Foundations, other studios.

## Decisions needing owner approval

| # | Decision | Recommendation | Benefit / cost / risk / path impact |
|---|---|---|---|
| **O-1** | Version and identity | **Option C**: keep private Maker 1.6.x history; ship a separately governed product **Montage Mirage 1.0.0** with a new appId, data folder, install directory and feed. Pre-releases are `1.0.0-alpha/beta/rc.N`. A copy-only importer brings Maker data across. | **Verified**: 1.0.0 would be rejected by 1.6.x installs (`allowDowngrade=false`, `updates.ts:414`). Pre-release tags are filtered out today (`updates.ts:341-345,388`). Projects use integer format versions, so they are unaffected. **Cost**: about 3–5 tasks. **Risk**: keyring hand-off in the importer (senior review, copy-only). **Path**: defines 1.0. Fallback: public 2.0.0 on the old identity. |
| **O-2** | Legal | Engage a lawyer now with `LEGAL-REVIEW-PACKET.md`. Decide per codec (H.264, AAC, HEVC, ProRes), JUCE tier, LGPL, Electron ffmpeg.dll, EULA and privacy policy. | It is the longest external lead time. Fees are an owner matter. |
| **O-3** | Purchase signing | Azure Trusted Signing (about $10/month, CI-compatible) or an OV certificate. Apple only when macOS ships. | Hard gate for any outside install (SmartScreen). |
| **O-4** | 1.0 commercial model | Free public beta, then decide paid or free 1.0. If paid, licensing and purchase move to class 1. | Determines whether a licence system is on the path. |
| **O-5** | 1.0 scope | Approve 02: Video + Music + Music Video + Library/Export + Projects/Recovery + Profiles/Encryption on Windows. VST3 only if sandboxed and mature. AI is experimental. **Built-in Browser hidden behind a flag.** | Turns about 47 planned versions into milestones M0–M6. Biggest scope risk: 3462i. |
| **O-6** | Allow agents to push `agent/*` branches; enable GitHub Actions and accept its budget | Fine-grained token, no tag, release or secret rights | Takes about 40 % of test load off the PC. CI is needed for credible gates. Minutes cost (08 §4). |
| **O-7** | GitHub Issues + one Project as the authoritative task state; queue files generated | Phased migration, dry run first | One shared truth. Cost: runner change of about 2–3 tasks. |
| **O-8** | Approvals on high-risk paths (CODEOWNERS): the owner personally, or the manager session as delegate | Manager delegate, owner for release and identity | Keeps velocity without unreviewed security changes. |
| **O-9** | Recruit 3–5 testers with AMD/Intel GPUs | Yes, before beta | No interface purchase needed: the owner's Focusrite Scarlett 2i2 is in the official matrix (2026-11-09). Without testers, claims stay NVIDIA + the owner's devices. |
| **O-10** | Defer Foundations, 1.6.11 pro-plugin breadth, the Image/Live/Docs studios and the 1.8.x rounds until after 1.0; archive version-slot PLAN files (13) | Yes (archive, never delete) | Removes about 45 version slots and the planning load from the path. |

## Throughput and bottleneck findings (04 §9; owner questions 3 and 4)

- **Commit counts overstate delivery**: 1,441 develop commits in 14 days is about 3–4× the real feature throughput (checkpoints, MAP regenerations, shots).
- **Task outcomes (Nov 8–9)**: 37 % ended partial. 57 of 75 partials were caused by screenshots, harness, qa:ui or baselines.
- **Lane B integrated twice in 3.2 days** against 150 conflicts and 37 failed checks.
  - About 100 conflicts came from the runner's own planning-file sync.
  - About 27 failed checks came from one develop-side test.
  - Lane B spent about 3–4 h waiting per 1 h working.
  - 70 of its 102 sessions were PLAN drafts.
- **Lane A was busy about 90 % of the time with 0 usage-limit events.** About 30–40 % of that time was tests, soaks and review loops (for example about 9 h of soaks on Nov 9).
- **Verdict**: machine and test contention, cross-lane integration and planning overhead limit delivery more than AI coding capacity. About 45–55 % of agent time produced no integrated, tested work.
- **Uncertainty**: medium. Only 3.2 instrumented days; session minutes are estimated ±15 %.

## The three changes most likely to shorten time to a stable public release

1. **Start the owner/legal/signing chain now and cut 1.0 scope to the verified core (O-2, O-3, O-5, O-10).**
   - Evidence: the critical path is legal and signing (04 §1). Only the core is verified (01). There are about 47 planned versions before "1.0" today.
   - Benefit: removes months of breadth work from the path, and the external lead time runs in parallel with hardening.
   - Risk: Music Video is unproven. Mitigation: run 3462i first.
2. **Move testing to GitHub CI with branch-per-task PRs, replacing the long-lived lane-B squash branch (O-6, O-7).**
   - Evidence: 150 conflicts and 2 merges in 3.2 days. qa:ui takes 13–14 min and exceeds the agent limit. The single PC is shared by soaks, builds and two lanes.
   - Benefit: lane B goes from about 25 % useful time to most of its time. The PC is freed for real-time and GPU jobs.
   - Risk: first CI runs will fail and Actions minutes cost money. Mitigation: path filters and a self-hosted runner for heavy jobs.
3. **Make gates evidence-driven and cheap: release scorecard, `release.yml`, task lint and a RULES-CORE split (09, 08).**
   - Evidence: a 37 % partial rate, a 4-session release chain, and about 200 lines of rules re-read every session.
   - Benefit: fewer partial tasks, a one-click protected release, and lower context cost per session.
   - Risk: a rule lost in the split. Mitigation: a mapping table that proves every old rule has a destination.

## If approved, the next two weeks

See 12. Part A (3462i first, the 1.6.9 draft, and the legal merge) runs now under existing rules. Part B (CI, sharding, the updater fix, the identity spec, the M1 defects, the archive) starts on approval.
