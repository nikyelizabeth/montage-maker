# CODEX-REPORT: FIX-REVIEW-1.6.9-followups

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-REVIEW-1.6.9-followups.md

Journey: no journey stage changed (no UI change); full npm test 3686 tests / 3683 pass / 0 fail / 3 skip, build OK.

- cp1 combine undo refused after a Library switch; unknown source still refused (combineGuard.ts, real tests) — 3f39a79f
- cp2 turning encryption on seals plain snapshots and rolling backups, copy-over-delete with verified read-back — b94d34bc
- cp3 installPrevious refuses off-list versions and an empty list; offer comes from the listed build — 7a1bb5e9
- cp4 starter template names/hints via the i18n catalogue — 57117f31
- cp5 already done by DAW-CARRY-5c (9c8cdce8); viewIntentPolicy 5/5 verified, no change
- cp6 exported FLAC has its exact duration (STREAMINFO patched before the sink; plain + encrypted) — a8a7c784
- cp7 DEFERRED-FEATURES rows (PQ-5 native Linux/macOS, MM_CI_MACOS) + CI first-run note in queue-hold PROC-ci-first-green-runs

Follow-ups (small, not queued): NewMusicDialog should call availableTemplates(appLocale()); encryption-off does not unseal snapshots/rolling copies.
