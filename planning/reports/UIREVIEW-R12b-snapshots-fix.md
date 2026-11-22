# UIREVIEW-R12b-snapshots-fix: review of FIX-R12b-snapshots-review (35c96f7d9)

Agent: claude-opus
Result: done
Verdict: **FAIL (0 high, 1 medium, 0 low)**. All five findings from UIREVIEW-R12b-snapshots are fixed in the shots; the
one medium is that the task's own harness check is red at 1366x768 (reproduced 2/2). Review-loop cap reached: no new fix
task; the medium is parked as `planning/queue-hold/3712f1c-HOLD-R12b-snapshots-1366-harness.md`.

## Journey status
Music Studio mixing journey unchanged and working at both sizes: save, compare, recall (export after recall = baseline
exactly, L -15.0519 / R -15.0517 dBFS), one-step undo, mix A/B, template save/apply all PASS (1366 and 1440, this session).

## Harness (real output, this session)
- `planning/hw.ps1 check planning/app/checks/mixer-snapshots.mjs 1440x900`: **passAll** (27/27), incl. S2 (panelTop 460 /
  headerBottom 460), C1 (panel 460..876, statusTop 880, barBottom 72), C2 (10 rows, scrolls, bad [] in all 7 themes),
  Tab walk (B → Name → Save mix → Save as template → Recall → Compare → Update → Rename → Remove → Recall, every stop ring).
- `... 1366x768`, run twice: **24 PASS, 1 FAIL** both times. S1, 70vh, S2 (460/460) and C1 (panel 460..744, statusTop 748)
  pass; then:
  ```
  FAIL no exception "Error: TypeError: Cannot read properties of null (reading 'scrollHeight')
      at <anonymous>:4:133 ... at file:///.../planning/app/checks/mixer-snapshots.mjs:274:29"
  FAILED 1366x768 {...}
  ```
  Line 274 is the first iteration of the per-theme C2 loop: after `look(theme)` (dispatches `mm-appearance`) and
  `openMenu`, `[data-testid="mixer-snapshots-panel"] .mixsnap` is gone, so the 8-snapshot-every-theme, C2 and Tab-walk
  checks never run at 1366 and the 1366 many-*/tab shots are not regenerated. The builder's report says passAll 27/27 at
  1366; I could not reproduce that. Cause not determined (product: panel not shown again after an appearance change at
  1366 with the Activity list open; or harness timing). Not visible in a normal journey unless the theme changes while the
  panel is open; check stays red.

## Shots read (Read tool)
`mixer-snapshots-many-mirage-1440x900.png` and `mixer-snapshots-tab-1440x900.png` (regenerated this session);
`mixer-snapshots-many-light-1366x768.png` and `mixer-snapshots-many-hc-1366x768.png` (from the builder's run, commit
35c96f7d9; my 1366 runs stopped before the many-shot loop).

## Difference table (element | expectation | app | result)
| element | expectation (ux-guidelines, Views / mixer ⋯ menus) | app | result |
|---|---|---|---|
| 8 snapshots, 1366x768 (Activity open) | panel stays clear of menu row/top bar, scrolls in its room | opens below the mixer header (y 460), ends at 744 above the status strip (748); menu row, top bar, Ctrl K, bell, Lock visible (light + hc shots) | fixed |
| 8 snapshots, 1440x900 | bottom above the status bar | 460..876, status strip at 880 readable; last row "Mix 7" fully drawn, rest scrolls | fixed |
| Rows with the scrollbar | one line per snapshot | Recall/Compare/Update/Rename/Remove on one line for every row; Name/Save mix/Save as template on one line; scrollbar in its own gutter (1366 light/hc, 1440 mirage; C2 bad [] in 7 themes at 1440) | fixed |
| S2 panel top vs header | at/below header bottom | 460 / 460 at both sizes | fixed |
| "Mix" label | same style as "Name" | same size/weight/colour as "Name" (ui-label) | fixed |
| Hover tooltip in shots | transient, inside window | "Keep this mix as B and switch to mix A" (1366) / "Keep this mix in your profile…" (1440) from the harness pointer, inside window | ok (not a finding) |
| 1366x768 harness | passAll | 24/25, exception at the per-theme C2 loop (2/2 runs) | **medium**, parked in queue-hold |

## Usability (checkpoint 2)
Opener, keyboard walk (1440 verified this session), honest controls, tokens and the menu row all as in the first review;
no new issues. Command registry: `music.mixAb` unchanged.

## Not changed
No product code, check script, baseline or SIGNOFF touched. Regenerated shots committed: 1440x900 set + 1366 single-theme
shots and both JSON files (the 1366 many-*/tab shots stay the builder's).

## Manager: note
Dirty working tree on entry (many planning/app/shots, planning/reports, planning/queue-hold, docs/HEALTH.md,
planning/CODEX-TASK.md) is not from this task and was not committed, except the files listed above.
