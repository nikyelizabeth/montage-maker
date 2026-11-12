# DAW-E2c-trusted-scan — Trusted plugin scan

Agent: claude-opus
Result: partial (cp1-3 and cp5 done; cp4 done for stubs, real MUtility/TONEX Trusted run -> follow-up 3520d)

Journey status: Music Studio plugin listing journey passes and is unchanged; new: a plugin the sandbox cannot read can be listed after a confirmed "Scan as Trusted…".

Built `mm-plugin-scanner --trusted` (restricted user token, Job 1 process / 1024 MB / kill on close, launcher-set UI limits, child-side mitigations, staged copy, no container), `plugins:scanTrusted` with a main-built warning (path, SHA-256 prefix, claimed vendor, risk) and a single-use nonce, the shared confirm dialog in the Plugin Browser, the protected/decoy/guest gate, `trustedScan`/`scannerSha256` cache fields, and the once-per-scanner-change rescan of sandbox-refused entries. senior-engineer review: approve with changes, taken (one not taken, reason in report).

Checks: typecheck ok; runner+scan tests 23/23 + 7/7; scanNative 6 pass / 1 skipped (real plugins); sandbox ALL PASSED; npm test 3948 / 3945 pass / 0 fail / 3 skipped; test:native 90 / 88 pass / 0 fail / 2 skipped; build ok; harness:plugins 28/28; MAP regenerated.

Full report: planning/reports/DAW-E2c-trusted-scan.md. Follow-ups: 3520c1-UIREVIEW-DAW-E2c, 3520d-DAW-E2c2-trusted-scan-real-plugins.
