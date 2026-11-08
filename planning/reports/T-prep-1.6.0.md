Task: T-prep-1.6.0 · Result: done

Changes:
- `package.json`, `package-lock.json`: version 1.5.0 -> 1.6.0 (root fields only).
- `docs/RELEASE-1.6.0.md`: new user-facing notes (AI search, AI assistant, accounts, panels, backgrounds, Storyboard, GIFs, Browser, updates U1-U4b, known limitations, unsigned note, upgrade path).
- `docs/HANDOFF.md`: "1.6.0 prepared; an automatic release follows" line; "Exact next step" now AI Enhance (not started).

Commits: 09e94cd Release prep: version 1.6.0 and release notes

Checks: `npm run typecheck` clean. `npm test`: 1314 tests, 1313 pass, 0 fail, 1 skipped. `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Pre-conditions: tracked files clean (only untracked `.vscode/`); U4b report is "partial" (not blocked), U4d and F4b are "done", so prep proceeded.
- No L1b report exists, so the notes say GPU numbers are not available and search runs on the CPU only.
- Download sizes in the notes come from `src/shared/models.ts`: search model about 155 MB + 11 MB runtime; assistant model about 2.5 GB + 14 MB (CPU) / 23 MB (Vulkan) runtime. The ONNX/CLIP pins are flagged in the code as needing human review before release.
- Two statements are my wording, not from HANDOFF: "slow on a CPU-only PC" and "Suggest/Edit answers sometimes weak" (HANDOFF says Suggest/Edit with the real local model failed in V3, quality not security). Worth a glance.
- The commit also carries the Co-Authored-By line from the session attribution.

In-app checks: none (version and notes only).

Manual checks needed: read `docs/RELEASE-1.6.0.md` for tone and accuracy before the release goes out.
