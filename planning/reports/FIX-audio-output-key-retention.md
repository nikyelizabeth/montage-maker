Task: FIX-audio-output-key-retention
Result: done

Changes: Domain ownership now retains every registered encrypted output even if its old path is missing. A moved/copied output or a reserved output interrupted before sink creation cannot lose its only wrapped domain key through password/app-lock removal. Documented the conservative refusal.

Commits: c38599c - 1.6.6 fix: retain audio keys after encrypted outputs are moved (Codex).

Checks: typecheck/build passed; focused migration tests 4/4; full npm test 2170 passed, 1 skipped. Regression checks empty domain, registered missing sink, moved output and removed old file. Native unchanged.

Codex decision: Missing original save paths do not prove that no encrypted copies exist. Keep the key until an explicit verified removal-of-protection workflow is available. This can retain a password after a failed output reservation; preserving access to audio is safer than making the key disposable.

In-app checks: none newly needed; removal refusal UI was covered by the previous profile/unlock harness.
Manual checks needed: none.

