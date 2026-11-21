# Task

Status: done
Overlap-ok: yes
Id: FIX-REVIEW-1.6.24-ml
Release: 1.6.24
Lane: A
Model: opus
Agents: claude-opus,claude
Size: small
Depends: REVIEW-1.6.24
Owns: docs/SECURITY.md, docs/DEPENDENCIES.md, src/shared/documents/mathRender.ts, src/renderer/src/components/documents/PdfEditor.tsx (iframe hardening only), src/main/index.ts (window navigation guard only, if missing), test/documentScriptMathMaps.test.ts, test/documentPdf.test.ts, planning/reports/FIX-REVIEW-1.6.24-ml.md
Must-not-touch: package.json/package-lock.json, docs/automation/exposed-commands.json, capture/record code, installer files

# Goal
Fix all four findings from planning/reports/REVIEW-1.6.24.md (manager decision: one combined fix, no re-review):
- M1: add a Documents/PDF section to docs/SECURITY.md (untrusted PDF import threat model, 2 MB PDF_BYTES_MAX cap, ignoreEncryption:false, KaTeX trust posture, visual stamp only â€” no PKI signing).
- M2: PdfEditor.tsx blob: iframe. Confirm (and add a guard if missing) that content in the PDF viewer cannot navigate the app window or open new windows (main-process will-navigate / setWindowOpenHandler deny for non-app URLs). Keep the Chromium PDF viewer working; do not add a sandbox attribute that breaks it unless verified. Document it in SECURITY.md. Add a test that a protected project's saved bytes contain no plaintext "%PDF" header.
- L1: mathRender.ts â€” pass trust:false explicitly plus sensible maxExpand/maxSize; test that \href and \includegraphics emit no links/images.
- L2: DEPENDENCIES.md katex note â€” correct the resolved version to what node_modules/katex/package.json actually has (0.16.x), MIT.

# Done when
- Relevant tests pass; typecheck clean; full npm test once at end (0 fail).
- Report written. Then QA-1.6.24 can re-run.
