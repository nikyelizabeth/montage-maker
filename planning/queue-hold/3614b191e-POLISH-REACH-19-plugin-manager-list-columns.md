Status: ready
Model: sonnet
Id: POLISH-REACH-19-plugin-manager-list-columns
Release: reachable sweep (visual polish v5)
Lane: A
Size: small
Depends: UIREVIEW-REACH-19-plugin-manager-two-pane
Owns: src/renderer (plugin manager list CSS/columns only), planning/reports/POLISH-REACH-19-plugin-manager-list-columns.md
Must-not-touch: native/, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
From UIREVIEW-REACH-19 (PASS with polish). At 1366x768 the plugin list clips the right-hand "Try again" column (`Try agai`), truncates the Status chip (`Quara...`), Name and Format (`V...`), while Vendor and Type hold only "—".

## Checkpoints
1. Size columns to content (or collapse Vendor/Type when empty) so Name, Format, Status chip and the row action are fully visible at 1366x768, with no horizontal scrollbar. Done when: harness shot in Mirage/Light/HC shows full `Quarantined`, `VST3` and `Try again`.
2. Keep Retry scan at the top of the detail pane. Done when: existing reach-19 check still passes.
