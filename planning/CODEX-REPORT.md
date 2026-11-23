# CODEX-REPORT: FIX-BRANCH-UI-review

Agent: claude-opus
Result: done

Journey: Branches journey passes end to end in the real app (harness 30/30, 56 shots in 7 themes): create, switch, branches made to differ, compare, merge with a change + a conflict ("Take theirs"), history, delete confirm, switcher, File > Branches.

Fixed D1 (help page + tutorial + 5 real shots), D2/D4 (shared RadioGroup picker and conflict choice, checked state), D3 (focus on the first choice, tip closed), D5 (Comparing tip + Show this branch), D6/U3 (Rename group, Delete apart), D7 (56 shots), D9 (visible delete reason), U1 (File > Branches 5 entries), U2 ("Branch main"). Merge button count now includes Take theirs.

Tests: typecheck clean; UI gate set + branches/variations/commands 156/156; full suite pass on run 1, run 2 one unrelated flaky failure (test/scene3d-export-main.test.ts:113 temp-folder race with parallel tests; 6/6 alone); build ok; MAP current.

Follow-up: planning/queue/2100a141b-UIREVIEW-BRANCH-UI-fix.md (last round). Manager: queue a fix for the scene3d temp-folder race; delete planning/queue-hold/2100b21b-UIREVIEW-BRANCH-UI-fix-waiting.md.

Full report: planning/reports/FIX-BRANCH-UI-review.md
