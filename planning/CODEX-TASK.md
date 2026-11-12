## STATE (updated 2026-11-11T23:00 by claude-opus)
Last commit: e52abc6a (before this review commit)
Done: 1, 2, 4 (PASS, no fix task)
Next action: none; manager writes SIGNOFF
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E2c
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E2c-trusted-scan
Owns: planning/reports/UIREVIEW-DAW-E2c.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music Studio > Tools > Pluginsâ€¦ (Plugin Browser), the new row action **Scan as Trustedâ€¦** on quarantined rows the sandbox could not read, the shared confirm dialog it opens ("Scan as Trusted?"), and the "Trusted scan" note on Found rows. No mockup board exists for this dialog: judge against docs/spec/ux-guidelines.md, the neighbouring Plugins dialog (reviewed in UIREVIEW-DAW-E2 / FIX-DAW-E2) and the shared ConfirmDialog used elsewhere (Jobs, Timeline).
Evidence: planning/app/shots/daw-e2c-trusted-confirm-<theme>-1366x768.png (7 themes: mirage, studio, hardware, light, gray, pink, hc), daw-e2c-trusted-after-1366x768.png, daw-e2-plugins-1366x768.png; help page docs/help/music/plugins.md ("Scan as Trusted") and its images plugins-trusted-scan.png, plugins-quarantine.png; builder report planning/reports/DAW-E2c-trusted-scan.md. If a needed shot is missing, re-run `npm run harness:plugins` (isolated test instance; needs npm run build + npm run build:native).

UX check (owner philosophy 2026-11-08): duplicate/look-alike controls ("Try again" vs "Scan as Trustedâ€¦" on one row), priority tier (a risky action must not look primary), clarity of the warning text (names file, SHA-256 prefix, claimed vendor, the risk; not too long to read), danger styling of the OK button, Cancel as safe default, keyboard/focus order (Tab reaches the row action; the dialog traps focus, Esc cancels), 1366x768 fit, all 7 themes readable.

## Checkpoints
1. Read EVERY listed shot yourself (Read the images) and the help page. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, help text stays out of the way, all-themes gate, honest UI).
2. Write planning/reports/UIREVIEW-DAW-E2c.md: verdict PASS or FAIL, then a table: element | expected (guideline / neighbouring UI) | app | difference | severity (high / medium / low), and a second table for the UX check.
3. If any high or medium finding: write ONE fix task `planning/queue/3520c1a-FIX-DAW-E2c-trusted-scan-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/PluginBrowser.tsx, src/shared/plugins/scan.ts (warning text only), docs/help/music/plugins.md, planning/app/checks/daw-e2-plugins.mjs; Depends: UIREVIEW-DAW-E2c) listing every finding with its done-when (re-shoot + Read the images + compare). Review-loop cap (manager 2026-11-10 04:20): at most this one review + one fix round. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f). Commit subject ends with "(claude-opus)".

## Manager decisions (made by the builder in DAW-E2c, keep them)
- The warning text is built in main (path + SHA-256 prefix first, vendor only as a claim) and shown in the shared ConfirmDialog (danger OK "Scan as Trusted", Cancel); a main-owned native message box was considered and not used (UX rules: shared dialog).
- "Scan as Trustedâ€¦" appears only for quarantine reasons `sandbox-refused` and `timeout`.
