# Release incident response

Prepare recovery without touching real user data or publishing manually. Communication to testers/users requires explicit authorization; drafting a notice is not sending it.

1. Identify affected versions, reproducible trigger, severity and whether recording/data/privacy is at risk. Stop further automated prep/release and keep the queue pause marker. Preserve current projects and encrypted backups; do not attempt speculative cleanup.
2. For affected distribution/update channels, inspect existing update configuration and release-auto logs. Use only supported authorized release/update controls; if no safe withdrawal control exists, record **needs owner** for channel withdrawal/flagging. Do not invent a script switch, edit stable manually, delete tags or publish by hand. Disabling future release does not retract an installed build.
3. Preserve local redacted diagnostics, versions, fixture hashes and task/commit identity. No keys, credentials, protected names/media/prompts or unencrypted customer data in a support bundle. Preview redaction before any explicitly approved export.
4. Reproduce using isolated TEMP MONTAGE_USER_DATA/MM_DATA and copies. Determine the last known good app/format combination; test recovery first. An older app may refuse a newer project and must never rewrite it. Retain current data and make a compatible recovery copy rather than force a downgrade.
5. Develop bounded fix on develop. Run security/data/recording-specific regressions plus required full QA, actual backup restore, affected journeys and packaging smoke. If prior version is used for rollback, test it against copied formats and recovery paths; never auto-rollback user data or keys.
6. Write a reviewable incident notice with affected versions, symptoms, safe workaround, backup/restore instructions, known limits and fixed version. Only send/publish when explicitly authorized. Record channel decisions and exact owner approvals.
7. After the QA gate passes, prep and use planning/release-auto.ps1 as the sole merge/tag/push/publish path. Read its result/log and verify artifacts; failure does not justify bypassing checks.
8. Record root cause, timeline, impact confidence, recovery success, permanent regression fixture, debt/flag/support updates and prevention. Reopen distribution only under the authorized channel policy. Do not label incident resolved while an affected critical/high risk remains open.

Actual update withdrawal/pinning/signing tooling and retained-version policy must be verified before use; this runbook does not claim those future RH-1/EN-9 capabilities exist. A backup-creation checksum is not proof a user's project can be restored.
