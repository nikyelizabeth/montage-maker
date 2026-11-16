Status: ready
Model: sonnet
Agents: claude
Id: R12b3a-FIX-offline-processing-ui
Release: 1.6.13
Lane: A
Size: small
Depends: R12b3-UIREVIEW-R12b2-offline-processing-shots-review
Overlap-ok: yes
Owns: src/renderer/src/components/music/ClipOfflineControls.tsx, src/renderer/src/styles.css (offline rules only), src/shared/commands.ts, src/renderer/src/App.tsx, src/shared/menuModel.ts, src/renderer/src/store/menuItems.ts, planning/app/checks/r12b2-offline-processing.mjs, docs/help/music (offline images only), planning/reports/R12b3a-FIX-offline-processing-ui.md
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, baselines
Patent: none known

# Goal
Fix the findings of planning/reports/R12b3-UIREVIEW-R12b2-offline-processing-shots-review.md. Read styles.css only via Grep + offset/limit.

## Checkpoints
1. Aligned step rows (switch+name | labelled field | actions); fields line up across rows at 1366x768. Done when: new r12b2 shot shows aligned rows; ClipOfflineControls test still passes.
2. Usable with Activity open: heading plus >=3 steps visible without scrolling, or sticky heading. Done when: shot with Activity open shows heading and 2+ steps together.
3. Up/Down/Remove become compact tertiary/icon buttons keeping aria-labels and tooltips, same testids. Done when: testids unchanged, check passes.
4. Command registry: "Offline processes: Add process" and "Apply processes" commands (one registry implementation, shortcuts none) reachable via Ctrl K; add to ui-feature-inventory (npm run ui:inventory). Done when: command test + harness Ctrl K finds it. Full npm test before last commit (CSS/commands touched).
5. Re-shoot 1366x768 and 1440x900 in all themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) incl. one keyboard-focus shot; Read them; update docs/help images; write the report with a difference table. Desktop window mode.

## Manager decisions
- Size small: self-review inside the task, no further UIREVIEW unless a blocking defect remains (review-loop cap).
