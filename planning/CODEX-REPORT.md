# CODEX-REPORT: RH-2-plugin-security

Agent: claude-opus
Result: done
Full report: planning/reports/RH-2-plugin-security.md

Journey status: unchanged. No plugin is hosted yet. This adds the security boundary that DAW-E2/E3 build on, with no app wiring.

- Commits: b78e9033 (threat model, shared policy, Win32 launcher+broker, hostile probe test, MAP), plus the report commit.
- Tests:
  - hostile probe: 31/31 PASS, and every attack works in the unsandboxed control runs;
  - policy tests: 10/10;
  - typecheck: clean;
  - test:native: 72/72;
  - full npm test: 3258/3260 (1 skipped). The one failure was a false stale-binary check caused by the new header; it is fixed and passes 1/1;
  - build: OK.
- Measured design changes:
  - A plain AppContainer still reached loopback with the firewall on, so Sandboxed uses a Less-Privileged AppContainer.
  - The child-process mitigation breaks AppContainer start on this Windows build, so it is off. The Job Object process limit blocks children instead.
- Follow-up: planning/queue/3519b-RH-2b-sandbox-hash-network-cleanup.md covers the host-binary hash check, measuring network-allowed LPAC, stale container cleanup and the subject store normaliser.
