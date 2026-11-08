Task: FIX-takes-copy-switch-app-wiring
Result: partial

Changes: Added opaque private audio references and a profile-local encrypted audio store with explicit project versus app-vault key scopes. Playback, offline audio render (shared playback resolver), imports and waveform generation now understand these references and decrypt only in memory. Waveforms use a domain-private encrypted store. Copy reuse verifies ciphertext, rejects changed originals, and replays a durable switch for another project without requiring a removed original. Metadata is encrypted and domain checked; path traversal and Library keys are refused.

Commits: f80a751 - 1.6.6 fix: FIX-takes-protection-copy-switch private audio resolver (Codex)

Checks: typecheck passed; full npm test 2151 passed, 1 skipped; npm run build passed (existing dynamic-import warnings). Focused copy/store tests 2 passed after final source-change guard. Native code unchanged.

Codex decision: Private project/profile audio cannot use Library area lookup. Use an opaque mmaudio reference restricted to the profile's managed private store; non-app domains require a project-kind key. Existing originals remain untouched. This checkpoint establishes the real protected reader before any project references are switched.

Deviations / open questions: Protection-event scheduling and durable project reference updates are still required; protectAudioSource has no protection-event caller yet. Raw MMREC takes need record-format migration, not whole-file MMENC wrapping. Deferred locked projects, notice/removal flow and disk scan remain open. Entire original 3391d remains a release blocker. Remainder queued as 3391h.

In-app checks: none; no user-facing migration flow is wired in this checkpoint.
Manual checks needed: none at this checkpoint; migration workflow validation is required before release.
