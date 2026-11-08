Task: FIX-takes-encryption
Result: blocked

Project protection in src/main/projects.ts (protectProject) seals the project document; it does not migrate referenced media. The existing protected Library collection (collectSources in src/main/library/service.ts) makes a verified encrypted copy and explicitly preserves the original. Profile encryption (encryptAll in src/main/storage.ts) does not migrate recording journals, track blocks, or exported WAVs. The recording store in src/main/audioIpc.ts is profile-scoped and uses the App vault key; the current capture API does not associate a take with a project protection domain.

These paths cannot implement the mandated project-scoped conversion and plaintext removal as written. A planned migration must establish take ownership, handle pre-existing unassigned takes and exported WAVs, preserve recovery through interruption, and verify encrypted output before removing plaintext. The protected journal rebuild and disk/temp scan remain open.

Commits: none. Checks: source inspection. In-app checks: none. Release gate: failed per QA-1.6.6. Stop per the explicit task 3391 handoff rule.
