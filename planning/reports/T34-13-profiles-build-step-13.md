Task: T34-13-profiles-build-step-13 (plan P12, shared Library folders) · Result: partial

Changes:
- `src/main/shareCrypto.ts` (new): X25519 key pair, private key sealed under an app-lock subkey, folder-key wraps (ephemeral X25519 + HKDF + AES-GCM; AAD = version|itemId|ownerId|memberId|gen|ephemeral key), shared-file sealing (chunked AES-GCM, item id + generation in the header), passphrase export bundle.
- `src/shared/sharing.ts`: index gains `gen`, `wraps` and public `keys`; library items must be encrypted, projects never.
- `src/main/sharedArea.ts`: registerKey (set once), publishLibrary, putFile/readFile/listFiles/deleteFile, addMember wraps every generation, remove/leave re-key, export/import bundle, wrap and key cleanup in the index mutex.
- `test/shareLibrary.test.ts` (new, 9 tests); `test/sharing.test.ts` helper updated.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, plan 13b: updated.

Commits: cb509e8 Profiles: plan task 13: shared Library folders core (P12)

Checks: `npm run typecheck` clean. `test/shareLibrary.test.ts` + `test/sharing.test.ts`: 18 pass, 0 fail. Full `npm test` / build not run (not a stage-end task).

Agent findings: none consulted (design was already reviewed in P11).

Deviations / open questions:
- Core only. No IPC, no "Shared" sidebar, no `share.key` file creation or loading from the real app-lock key, so nothing in the app calls `SharedArea` yet. Task text said P12 includes the sidebar and member unlock behaviour. I stopped at the tested core and recorded the rest in HANDOFF. Decision for the planner: a wiring task before P13, or have P13 record in-app checks as not testable.
- Public keys are kept in `shared.idx`, not the registry slot (registry format untouched). They cannot be rotated.
- View-only is enforced by the app; a view member holds the folder key.
- No "re-encrypt now" on revoke. Files are whole-buffer (64 MB cap, 200 per folder).

In-app checks: none (no UI built).

Manual checks needed: none yet.
