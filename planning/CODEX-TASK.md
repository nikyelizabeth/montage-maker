## STATE (updated 2026-11-09T21:00 by claude-opus)
Last commit: (cp1) replan 01-04
Done: cp1 evidence gathered; 01 audit, 02 product definition, 03 roadmap/versions (Option C recommended), 04 sequence + critical path + throughput/bottleneck verdict
Next action: write 05-13 and 00-EXECUTIVE-SUMMARY, report planning/reports/PLAN-full-replanning-program.md, CODEX-LOG line, Status done
Failing: none known
Files in progress (uncommitted): planning/CODEX-TASK.md (STATE). Pre-existing dirty paths on entry (not mine, not committed): .gitignore, docs/DAW-FEATURE-MATRIX.md, docs/MAP.md, docs/THIRD-PARTY-AUDIO.md, planning/CODEX-TASK.md, planning/CURRENT-RULES.md, planning/MANAGER-DECISIONS/G1-studio-framework.md, planning/adr/ADR-001-*, planning/app/checks/*, planning/app/shots/*

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: PLAN-full-replanning-program
Release: planning (no release; planning/ + docs/ only)
Lane: A
Size: large (multi-session program â€” split into numbered checkpoint files 3495z1â€¦z6 in queue-b)
Depends: none. Coordinates with 3514q (Part 4 = 3514q's foundational investigation â€” reuse it, do not duplicate) and 3514r (audio engine ownership).
Owns: planning/replan/ (new: all deliverables), planning/reports
Must-not-touch: product code, queue/ and queue-b/ task files other than your own checkpoints, RELEASE-MAP.md (propose a new one in planning/replan/), GitHub settings/branch protection/releases/secrets, release-auto.ps1, run-agents.ps1

# Goal
Owner 2026-11-09 16:27: "MONTAGE MIRAGE â€” FULL DEVELOPMENT REPLANNING, VERSIONING & MULTI-AI ENGINEERING STRATEGY" â€” the full brief is in planning/replan/BRIEF.md (verbatim). Produce all 13 deliverables as files in planning/replan/:
01-current-state-audit.md Â· 02-product-definition.md Â· 03-roadmap-and-versions.md Â· 04-dependency-sequence.md Â· 05-claude-cursor-strategy.md Â· 06-github-projects-design.md Â· 07-cross-platform-hardware-qa.md Â· 08-ci-cd-release-architecture.md Â· 09-governance-and-standards.md Â· 10-foundational-priorities.md (summarise 3514q/3514r; don't redo them) Â· 11-risk-register.md Â· 12-first-execution-cycle.md Â· 13-cancel-defer-consolidate.md Â· 00-EXECUTIVE-SUMMARY.md (decisions needing owner approval, one page).
For every major recommendation: benefit, cost, implementation risk, impact on the path to the first public release.

# Manager facts to verify and use (don't trust â€” check)
- VERSIONING: internal releases already exist as 1.6.x (latest 1.6.8; 1.6.9 in progress; GitHub releases repo nikyelizabeth/montage-maker-releases is PRIVATE, releases are DRAFTS until planning/legal/PUBLIC-RELEASE-OK). History must not be rewritten. "Reestablish 1.0" therefore cannot mean re-using 1.0.0 â€” propose how the first public/commercial product version is named (e.g. keep 1.6.x/1.7.x as internal pre-release lineage and ship public as 2.0.0, or semver pre-release tags like 2.0.0-alpha.N/beta/rc) with evidence of what the auto-updater and existing installs expect. Owner decides.
- Workflow facts: lanes A/B via planning/run-agents.ps1 + agents.json; lane A = Claude (Sonnet default, Opus for native/UI-fidelity/reviews), lane B = Cursor first (owner 2026-11-09) with integration checks into develop (merge-b READY/REVIEW/APPROVED); queue files with Owns lines; CURRENT-RULES.md is the rule source; SIGNOFF for UI; qa:ui ~730 checks; release gates 3496â€“3499; QUIET mode for RT soaks. Measure throughput from planning/metrics (accepted, tested, integrated work), not activity.
- Known bottlenecks today (2026-11-09): lane B integration blocked by develop-side test state; RT soak contaminated by concurrent builds; runner self-edits; planning volume (many research tasks added today); long serial release chain; single PC for all agents + tests.
- Licensing/legal state: planning/legal/*, docs/legal/*, CODEC architecture rules (3514d/e), ASIO awaiting countersignature, FFmpeg own build (MSYS2 now installed), lawyer packet pending.
- Platforms: Windows primary; PQ-5 3-platform CI tasks exist (check what actually runs). Hardware on hand: owner's PC (RTX 4080). Do NOT claim hosted CI proves physical audio/GPU/camera compatibility.
- 1.0-scope must classify every studio/subsystem into the brief's 5 classes with evidence (journey harness results, qa:ui, test counts, feature matrix, open bugs). Do not ship immature features; feature flags/preview channels where appropriate.
- GitHub: design Projects fields/views, issue templates, PR policy, branch protection, CI gates, agent permissions (no release/secret/destructive rights) â€” as PROPOSALS with exact settings; do not apply them. Avoid admin overhead; keep one authoritative task state (decide: queue files vs GitHub issues vs a sync between them).
- Usage limits: inspect what can be inspected (agents-state.json cooldowns, metrics) â€” don't assume unlimited capacity on either plan.
Present everything for owner approval. No structural changes (roadmap, versions, GitHub, pipelines) until the owner approves 00-EXECUTIVE-SUMMARY.md.

## Owner addition 2026-11-09 16:31 (planning-only scope unchanged)
1. Versioning â€” explicitly evaluate a THIRD option: keep the private 1.6.x history intact AND a separately governed public product version 1.0.0 (e.g. separate public app identity / channel / update feed / product name so version comparisons never mix the lineages), if technically safe. Before recommending ANY option verify, with evidence: electron-updater (or whatever updater is used) version comparison + channel/feed behaviour (would 1.0.0 be treated as a downgrade from 1.6.x on existing installs?), appId / install path / user-data path collisions, project-file compatibility and version stamps inside projects/presets, packaging metadata (installer upgrade codes, artifact names), and how internal testers move between lineages.
2. Critical path: identify the ACTUAL critical path to the first public release (dependency chain, gates, legal items, owner actions) â€” this is a top-priority section of the executive summary.
3. Throughput: measure only fully integrated, tested work on develop (merged + gates green), from git history, merge-b records, planning/metrics and reports â€” not agent activity or task counts.
4. Bottleneck question: determine with evidence whether the single-PC build/test workload (native builds, npm test, qa:ui, RT soaks, two lanes sharing one machine) and cross-lane merge dependencies (lane B integration waiting on develop state, READY/REVIEW/merge timing) limit delivery more than AI coding capacity. Quantify waiting/blocked time vs agent working time.
5. Final recommendation: the THREE changes most likely to shorten time to a stable public release â€” each with evidence, risks and expected benefit.
No version, roadmap, branch or release-infrastructure changes without owner approval.


## Moved from lane B (2026-11-09T20:30:37)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

