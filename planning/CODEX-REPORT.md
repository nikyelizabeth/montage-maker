# CODEX-REPORT: RH-2b-sandbox-hash-network-cleanup

Agent: claude-opus
Result: done

Journey status: no journey stage changes (native launcher + shared policy only; nothing in the app launches plugins yet).

Plugin sandbox gaps closed: host-exe SHA-256 check in `launch` (BCrypt, exe locked deny-write until the process exists, mismatch refused);
network allow measured — LPAC cannot create sockets even with internetClient, so network-allowed plugins run plain AppContainer +
internetClient (`LaunchPolicy.lessPrivileged`), which reaches loopback (documented gap, follow-up 3519c) while file/child/host-process
containment holds (asserted); stale container cleanup (`staleContainerNames`/`rememberContainerNames` + native `removeStaleContainers`);
hostile-input store normaliser (`normalizeStore`/`normalizeSubjects`).
Tests: policy 16/16; mm-sandbox-test ALL PASSED; npm test 3789 (3786 pass, 0 fail, 3 skipped); test:native 83 (82 pass, 0 fail,
1 skipped); typecheck, build, build:native ok; MAP regenerated.
Full report: planning/reports/RH-2b-sandbox-hash-network-cleanup.md.
