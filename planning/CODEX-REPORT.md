# CODEX-REPORT: R12b-G4-VCA-macros-finish

Agent: claude-opus
Result: done

Journey status: Music → mixer → VCA now covers VCA level automation. The arrangement lane is followed in export. Left measures −12.26 dB half-way along the ramp and −24.53 dB after the point; Right is unchanged. Macros can now have their target ranges edited. The existing VCA journey has no regression: mixer-vca.mjs gave passAll on the rerun. The first run missed the menu-open timing in the light theme only.

Full report: planning/reports/R12b-G4-VCA-macros-finish.md

- cp1: the VCA strip's ⋯ menu has an "Automate VCA level" entry. VCA lane rows appear in the arrangement (AutomationVcaLanes.tsx).
- cp2: editMacroTargetCommand and a Macro settings panel with Level/Pan and the value at 0 % and at 100 %. New macros now start at 100 %. Before this, they were stored at 0 %, so the first nudge made the mix jump.
- cp3: the VCA dB readout stays on one line; the ⋯ button has a visible edge in high contrast; member strips show a "VCA ±x dB" chip.
- Tests: vca suites 18/18. Full npm test: 5418 tests, 5410 pass, 0 fail, 8 skipped. Build ok, typecheck clean. Harness mixer-vca-finish: passAll at 1366x768 and 1440x900.
- Deviation: a minimal Arrangement.tsx insert, which is outside Owns.
- Low polish items: the chip width in narrow docked strips, and the macro 0% readout box.
