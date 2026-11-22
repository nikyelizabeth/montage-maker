# PREP-1.6.24
Agent: Claude
Result: done

## What
- `package.json` / `package-lock.json` version 1.6.23 -> 1.6.24 (release-auto requires develop's package.json to equal the release version).
- `docs/help/whats-new.md`: new "Release 1.6.24: Documents core (first slice)" section.

## Gate confirmation
- QA-1.6.24b: Result done, no critical/high open (planning/reports/QA-1.6.24b.md): health:check OK, npm test 0 fail, build OK, qa:ui PR PASS (blocking 0), Documents open/edit/recover and PDF annotate harness ok.
- Licences: docs/DEPENDENCIES.md has katex 0.16.47 (MIT) and pdf-lib 1.17.1 (MIT); both in package.json. No GPL PDF stack (DOC-pdf report: GPL rejected, pdfjs-dist deferred).
- Notes state as not in this cut: crypto/certificate PDF signing (visual stamp only, not a legal e-signature), syllable lyrics, page-image PDF viewer, deep version compare, project-wide task inbox. macOS/Linux Documents labelled unverified.

## Checks (this session)
- `npm run typecheck`: clean.
- `npm test`: tests 6745, pass 6733, fail 0, skipped 12.
- `npm run build`: built OK (main, preload, renderer).
- No installer built, no live install/uninstall, no npm install. Static inspection only; not run: build:native, test:native, nightly qa:ui (hardware/native untested).

## Notes
- The What's new section does not list DOC-hygiene specifics (no user-visible claim made for it).
- Open mediums: qa:ui 24 medium (see FIX-QA-1.6.24-gates.md); not release blockers.

Ready for R-release-1.6.24.
