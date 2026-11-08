Task: T42-17-ui-build-step-17 (plan task 17 = H10, Stage H stage-end) · Result: partial (all verification run; one in-app check fails, a real finding, not fixed)

Changes:
- `planning/app/checks/t42-17-run.mjs`: new in-app check (header widths, every menu, Alt access, Command Search, Quick/Advanced, zoom 150/200 %).
- `docs/HANDOFF.md`: Completed + Verification log entries. `docs/CHECKLIST.md`: H10 done, open items.
- No source changes.

Commits: 93f572e UI: plan task 17: Stage H stage-end verification (H10) (docs only; the check script is in gitignored planning/).

Checks:
- `npm run typecheck` clean.
- `npm test`: 1482 tests, 1481 pass, 0 fail, 1 skipped.
- `npm run build` ok.

Agent findings: none consulted (not asked; the plan's final-task agents belong to S2).

Deviations / open questions:
- Header height: 57 px / 2 rows at 1920, but 85 px / 3 rows (menus, tabs, toolbar strip) at 1280. Plan section 10 target was <= 56 px at 1280. The 3 rows match the owner's description (menus row, tabs row, icon strip), so the target probably should change; owner to decide. Not changed.
- The editor window cannot be narrower than 1100 px, so the 900 and 700 px header screenshots are really 1100 px (menus collapsed into the hamburger). Narrower layouts are only reachable via zoom.
- 200 % zoom (640 CSS px): header overflows horizontally (Export and the "..." button clipped, horizontal scrollbar). 150 % is fine. Not fixed (verification task); suggest a follow-up task.
- The plan's "TopBar.tsx stub" deletion was not part of this task; still pending.

In-app checks (`planning/app/checks/t42-17-run.mjs`, shots `planning/app/shots/t42-17-*.png`):
- Fresh instance first-run: pass
- Header at 1920 (57 px, 2 rows), 1280 (85 px, 3 rows), 1100 x2 (min width): pass for no overflow; screenshots `t42-17-header-{1920,1280,900,700}.png` (the last two are 1100 px). 1280 and 1100 looked at by eye.
- All 13 menus open with items and stay inside the window: pass (`t42-17-menu-*.png`; not every one looked at by eye)
- Alt+F opens File, ArrowRight moves to Edit, Esc closes: pass
- Command Search opens (combobox/listbox, input focused), Esc closes: pass (`t42-17-command-search.png`, looked at)
- Quick (5 tools) vs Advanced (7 tools): pass (`t42-17-quick.png`, `t42-17-advanced.png`)
- Zoom 150 %: pass (`t42-17-zoom-150-menu.png`, looked at)
- Zoom 200 %: FAIL, header overflow (`t42-17-zoom-200-menu.png`, looked at)

Manual checks needed: real multi-monitor, macOS and Linux not tested; screen reader pass; feel of the keyboard navigation; the "Esc" and mnemonic behaviour beyond Alt+F.
