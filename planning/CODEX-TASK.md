## STATE (updated 2026-11-10T16:55 by claude-opus)
Last commit: b78e9033 1.6.11 plugins: RH-2-plugin-security cp1-2 ...
Done: cp1 threat model + policy.ts; cp2 Win32 launcher/broker + hostile probe test (31/31 PASS); report, log, follow-up queue/3519b
Next action: none (task done); next is queue/3519b-RH-2b-sandbox-hash-network-cleanup.md
Failing: none
Files in progress (uncommitted): none
Output: b78e9033 + report commit

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RH-2-plugin-security
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)

## Goal
RH-2 from planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt, BEFORE plugin hosting (DAW-E3) builds on it: write docs/security/plugin-threat-model.md and implement the plugin-host containment and trust boundary: per-platform least privilege (Windows restricted token + low integrity or AppContainer where plugins tolerate it, Job Object with no child processes and memory caps, no inherited handles; macOS sandbox profile where feasible; Linux namespaces/seccomp where available), brokered file access (plugin data/preset folders + user-granted folders only; never Mirage profiles, keys or project folders), network off by default with a per-plugin, revocable allow prompt, trust levels Sandboxed (default) / Trusted (explicit elevation with warning) / Blocked, quarantine on crash or policy violation, a project setting restricting protected projects to Sandboxed or built-in processors. Record a compatibility matrix (free/test plugins available here; others "untested"). The same boundary API must be reusable for OpenFX, extensions and browser sources.
## Rules
Tests: a hostile test plugin/fixture that tries file reads outside grants, network, child processes and handle access must be blocked under Sandboxed. No security claims beyond what tests show.
Commit rule: when done, commit on develop ("1.6.10 plugins: RH-2-plugin-security ...", Codex adds "(Codex)") after the relevant tests pass.
