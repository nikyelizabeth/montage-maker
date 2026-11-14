# CODEX-REPORT — SEC-secrets-as-bytes-rest

Agent: Claude
Result: partial (follow-up planning/queue/3600s3db-SEC-secrets-as-bytes-renderer-fields.md: remaining renderer text fields)

Journey status: no journey regressed; lock-screen/Security PIN keypad and password unlock verified in the real app (ux-security-reauth 11/11) and in jsdom.

Every secret IPC channel in scope (session, project, Library, hidden profiles, Security setters and settings auth, profile-admin auth) now takes the PIN/password/master as `Uint8Array`, zeroed in preload and main on success and failure; main applies NFKC once, legacy scrypt vaults still match what was typed. SecretPad keeps the PIN in a byte buffer and reads password fields once; the Security re-auth keeps the confirmed secret as bytes. A structure test fails on any new `secret|pin|password|recoveryKey…: string` in the audited modules; SECURITY.md states the limit (strings cannot be wiped).

Commits: cp1 main+preload, cp2 renderer (part), final cp3-4. Tests: typecheck clean; build ok; securityVault 29/29, secretBytesChannels 4/4, secretEntry 4/4, secretStringAllowlist 1/1, keyring+profileRegistry 28/28, a11yKeyboard 16/16, securityDialogReauth 7/7; full npm test 4823 tests, 4816 pass, 0 fail, 7 skipped.

Not done: ProjectProtection / ProtectionDialogs / SecurityDialog new-secret fields / LockScreen master + setup still hold typed text in React state (sent as bytes by the preload); library/protect.ts has no node-level unit test (image worker import); Browser lock auth stays text.

Full report: planning/reports/SEC-secrets-as-bytes-rest.md
