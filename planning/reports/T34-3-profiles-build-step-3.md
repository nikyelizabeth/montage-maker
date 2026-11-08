Task: T34-3-profiles-build-step-3 (plan P2) · Result: done

Changes:
- `docs/spec/2026-11-02-profiles-registry-crypto-design.md` (new): written hidden-slot/registry crypto design plus the senior-engineer review result (section 7).
- `src/shared/profiles.ts` (new): types, limits, name/username/location rules, avatar header check (PNG/JPEG, 128x128, 24 KB), `RegistryError`.
- `src/main/profileRegistry.ts` (new): `ProfileRegistry` (`profiles.bin`), `HiddenHandle`. Fixed 16 visible + 256 hidden slots; hidden profile = 3 AES-256-GCM copies under an Argon2id key from username+password; constant work lookup (1 derivation, 3 decrypt attempts); every write rewrites the whole file, scrubs the old main/bak in place and goes through `.new` for crash safety; pipe-lock transactions (Argon2 outside the lock); decoy folders; visible-to-hidden and back.
- `test/profileRegistry.test.ts` (new, 12 tests).
- `docs/spec/2026-11-02-profiles-plan.md` ("13b. Changes during build"), `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md`.

Commits: e584bdd Profiles: plan task 3: registry and hidden-slot crypto (P2)

Checks: `npm run typecheck` clean. `test/profileRegistry.test.ts` 12/12 pass. Not a stage end, so no full `npm test` / build (per CLAUDE.md).

Agent findings (senior-engineer, design only): verdict proceed with changes; crypto/lookup/AAD sound. Built in: (1) scrub ordering blocker (a crash between scrub and rename could lose everything) -> `.new` first, loader reads it; (2) every write scrubs, not only some; (3) 1/256 silent-overwrite collision -> 3 copies per hidden profile; (4) Argon2 outside the lock; (5) sign-in rewrite best effort; (6) temp-file sweep; NFKC-trim-lowercase order. Residuals recorded for P14 in HANDOFF/design doc.

Deviations / open questions:
- Plan said 16 equal-size slots; built 16 visible + 256 hidden small slots with 3 copies (reasons in plan 13b). Registry-level hidden floor (password 8+, username 3-32) is my default; product owner may change it.
- No `profiles.index.json` is created.
- Strip-only TS in tests forbids constructor parameter properties (adjusted).
- Not wired into the app (later tasks).

In-app checks: none (no UI in this task).

Manual checks needed: none.
