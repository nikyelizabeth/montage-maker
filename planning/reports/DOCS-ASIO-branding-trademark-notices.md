# DOCS-ASIO-branding-trademark-notices
Agent: Claude
Result: partial

## What
- New `docs/legal/ASIO-NOTICES.md`: required attribution wording (guidelines s15), ® on first use, per-surface logo rules (s1-14, with required/should marked), logo forms, prepared About/help text, gating rule, ship checklist, owner questions.
- `docs/THIRD-PARTY-AUDIO.md`: short "ASIO notices (prepared, off)" section.
- `docs/help/music/devices.md`: attribution line under the ASIO section (the page already names ASIO; the guidelines require the attribution in all documentation).

## Not done / deviations
- `Steinberg ASIO Licensing Agreement.pdf` could not be read (no PDF renderer in this session); the Agreement section of the notices file is a TODO. The Usage Guidelines PDF was read in full.
- No About box exists in `src/` (grep found none), so no UI text was added; the gated line is specified in the notices file for when an About box or ASIO-enabled flag hook is added.
- Logo files: path recorded only, not copied. The guidelines give no size or clear-space numbers; not invented.
- Tests: docs-only change, none run.

## Manager: owner decision
- Whether logo artwork may be redistributed in the repo/installer.
- Read the Licensing Agreement (or provide a PDF-capable session) to finish the Agreement section.

## Follow-ups
- Small task: after the agreement is read, fill the Agreement section; when an About box exists add the ASIO-enabled-only credit and the logo in the Settings > Audio ASIO rows.
