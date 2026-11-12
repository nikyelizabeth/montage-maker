## STATE (updated 2026-11-11T22:40-08:00 by claude-opus)
Last commit: 2084a684 UIREVIEW-DAW-E2c (this task commits only its report/STATE)
Done: none (cp1-4 need the real-plugin run)
Next action: manager schedules an owner-attended daytime run with MM_REAL_PLUGIN_TESTS=1 (owner OK) and re-queues this task; see planning/reports/DAW-E2c2-trusted-scan-real-plugins.md
Failing: none (nothing run: no owner OK recorded, night, unattended)
Files in progress (uncommitted): none

# Task

Status: blocked
Model: opus
Agents: claude-opus
Id: DAW-E2c2-trusted-scan-real-plugins
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E2c-trusted-scan
Owns: test/native/pluginScanNative.test.ts, docs/security/plugin-threat-model.md (section 9 rows only), planning/reports
Must-not-touch: native/audio-service/src/Sandbox.h, src/shared/sandbox/policy.ts, src/main/*, src/renderer/*, stable install and its data

## Goal
DAW-E2c checkpoint 4 remainder. The Trusted scan (`mm-plugin-scanner --trusted`, threat model 5.2.1) is built and proven with the stub plugins, but the two installed real plugins (MeldaProduction MUtility 15.01, IK Multimedia TONEX 1.9.3) were NOT scanned Trusted: the real-plugin test only runs with `MM_REAL_PLUGIN_TESTS=1` (CURRENT-RULES: manager scheduled, owner OK), and in the DAW-E2c agent session both command forms that set it (`MM_REAL_PLUGIN_TESTS=1 node â€¦`, `env MM_REAL_PLUGIN_TESTS=1 node â€¦`) were refused by the session's command policy. Nothing was worked around.

## How to run (needs the manager/owner OK for real installed plugins)
The test already contains the Trusted run: `test/native/pluginScanNative.test.ts` "real scanner: installed VST3 plugins, sandboxed and unsandboxed (compatibility matrix)" prints one `MATRIX <file> unsandboxed: â€¦ sandboxed: â€¦ trusted: â€¦` line per plugin. Run it with the variable set, from a context where that is allowed (manager run, or an npm script the manager adds), after `npm run build:native`:
`MM_REAL_PLUGIN_TESTS=1 node --import ./test/ts-hooks.mjs --test --test-name-pattern="compatibility matrix" test/native/pluginScanNative.test.ts`
Plugins may open their own message boxes (see 3599x); run while the owner can dismiss them, never unattended at night.

## Checkpoints
1. Run the command above. Done when: the MATRIX lines for MUtility and TONEX are quoted verbatim in the report (or "not installed" if absent).
2. Update docs/security/plugin-threat-model.md section 9: replace "Trusted scan: not yet measured (follow-up 3520d)" in the MUtility and TONEX rows with the measured Trusted result (ok + plugin count/layout, or the quarantine reason and detail). Done when: both rows carry a measured value with the date.
3. If a plugin scans unsandboxed (direct mode) but NOT Trusted, record why (the staged copy, the job's 1 process / 1024 MB / UI limits, or the child-side mitigations) as a finding with the evidence; do not change the launcher here (security-sensitive: separate task with senior-engineer review).
4. Report planning/reports/DAW-E2c2-trusted-scan-real-plugins.md (Agent, Result), CODEX-LOG line, STATE, Status done.

## Manager decisions (made by the builder in DAW-E2c, keep them)
- Every scan is sandboxed by default; a Trusted scan runs only for one file after the user confirms the main-built warning (single-use nonce); it is never automatic.
- Trusted scan = restricted user token, Job 1 process / 1024 MB / kill on close + launcher-set UI limits, child-side mitigations (strict handles, no extension points, no remote images), staged copy, no container; exit 67 is a crash there.
- Refused while this profile is encrypted, any protected area/project key is held, decoy or guest session, or a scan runs; other profile processes are not detected (stated in the warning; threat model section 7).
- Commit rule: "1.6.11 plugins: DAW-E2c2 ... (claude-opus)" with Co-Authored-By line.
