## STATE (updated 2026-11-20 by claude)
Last commit: 9a0adf846 log: 4944-CA-board-model (Claude)
Done: cp1 licence matrix (planning/reports/COLOUR-RAW.md); decoder deferred
Next action: none here; follow-up queue/0600z0b-COLOUR-RAWb-libraw-dll.md builds LibRaw DLL (cp2-3)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Model: opus
Agents: claude-opus,claude
Id: COLOUR-RAW
Release: 1.6.19
Lane: A
Size: medium
Depends: COLOUR-model
Owns: src/main/images.ts + workers (RAW decode path), src/shared/stillGif.ts (remove RAW from unsupported once safe), native/ or vendor decode binding only if chosen library needs it, docs/DEPENDENCIES.md, docs/CODEC-LICENSING.md / notices for the chosen decoder, docs/help (RAW stills), test/raw*.test.ts, planning/reports/COLOUR-RAW.md
Must-not-touch: stable checkout/data, HEIC rebuild (COLOUR-HEIC), FFmpeg build defaults, purchases, runner/release scripts
Tests: npm run typecheck; targeted RAW tests; npm run build:native + test:native if native binding added; full npm test + build before last commit
Patent: camera RAW patent/licence landscape â€” record uncertainty; no legal conclusions; no purchases

## Goal
SF-15 RAW half: open camera RAW (DNG/CR2/NEF/ARW as supported by the chosen stack) via a **licence-clean** library (no GPL in proprietary builds; LGPL only dynamically linked and replaceable). Basic develop: exposure, WB, highlights/shadows, profile â€” enough for Video timeline stills; extended Image Studio develop deferred. Today RAW is explicitly unsupported (`UNSUPPORTED_IMAGE_EXTS`).

## Licence checkpoint (required before code lands)
Compare candidates (at least): LibRaw (LGPL), Adobe DNG SDK (licence review), OS-provided decode if any. **Record choice + licence + obligations in the report and DEPENDENCIES.md.** If no proprietary-safe option without purchase/agreement â†’ keep interface stub, add `planning/roadmap/DEFERRED-FEATURES.md` row, and mark Result partial with manager follow-up â€” do not silently ship GPL.

## Manager decisions
- Prefer dynamic LibRaw **only** if replaceability + notices meet CURRENT-RULES; else defer.
- Protected RAW originals stay encrypted; derivatives follow protected-media rules.
- No cloud develop.

## Security
Main owns decode; untrusted files size-capped; no temp plaintext outside job scratch rules for protected profiles.

## Checkpoints
1. Licence matrix + chosen stack (or defer). Done when table is in the report; stop for purchase/legal-only blockers with DEFERRED row.
2. Decode â†’ timeline still + basic develop controls hooked to GradeSpec where possible; tests with a tiny licence-clean fixture. Done when targeted tests pass.
3. Help + notices; report; commit.

## Commit rule
After checks pass, commit on develop/lane-A workflow ending `(Claude)` / agent name. Update STATE before each commit/stop.
