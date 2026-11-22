## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-REVIEW-1.7.3-dest)
Done: cp1, cp2, cp3
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.7.3-dest
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: none
Owns: src/main/index.ts (image:studio-merge / -thumbnail / -social-export / -social-open handlers only); src/main/imageMerges.ts; src/main/imageThumbnail.ts; src/main/imageSocialTemplates.ts; test/image*.test.ts for the new guard; planning/reports/FIX-REVIEW-1.7.3-dest.md
Must-not-touch: stable checkout/data; publishing; docs/automation/exposed-commands.json; weakening any guard
Tests: npm run typecheck; the image merge/thumbnail/social test files plus a new guard test
Patent: none

# Goal
Close the HIGH from planning/reports/REVIEW-1.7.3.md: renderer-supplied `dest` paths are not bound to a save dialog. Main must only write to a path it obtained from a save dialog this session (record the dialog's `filePath` in a main-side allow-set / token, consume it on use) and must refuse any dest inside userData / profile / keyring / protected store; thumbnail also needs the `isProtectedPath(dest)` refusal that merge and social already have. Keep existing guards (dest != source, extension match, no overwrite, `.part` then rename).

# Acceptance
- A dest that did not come from a save dialog in this session is refused for merge, thumbnail, social-export and social-open.
- A dest inside app data / profile / key folders is refused.
- Unit tests for both refusals and for the happy path.

# Done when
New guard test and existing image tests pass; typecheck clean; report written.

# Checkpoints
1. Add the allow-set helper and wire the four handlers; tests.
2. Refuse app-data/profile/key folders; thumbnail protected-path check; tests.
3. Report, set Status done, add a CODEX-LOG line.
