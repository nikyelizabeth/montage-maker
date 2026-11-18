## STATE (updated 2026-11-18T17:55:00Z by cursor)
Last commit: (this commit FIX-splitClip-alts-shared)
Done: structuredCloneClip deep-copies alts + nested fields; test/splitClipAlts.test.ts; typecheck ok; targeted 24/24 then arch+alts 9/9; full npm test 5995/5985/0 fail/10 skip; report + log
Next action: stop (task done)
Failing: (none)
Files in progress (uncommitted): (none after commit)

# 3902b1 FIX: splitClip shares the `alts` array between both halves

Id: FIX-splitClip-alts-shared
Status: done
Model: opus
Agents: claude-opus,cursor
Release: 1.6.15
Lane: A
Size: small
Depends: R13-CM-wave2
Overlap-ok: yes (additive-only)
Owns: src/shared/montage/edit.ts (structuredCloneClip / splitClip only), test/ (new splitClip alts test), planning/reports/FIX-splitClip-alts-shared.md

# Why (from planning/reports/R13-CM-wave2.md "Found on the way")
splitClip copies `alts` BY REFERENCE: after splitting a clip with alternates, both halves share one array, so cycling alternates on
one half (Alt+]) also changes the other half. A data-integrity bug in a shared editing path.

# Do
Deep-copy `alts` (and any other nested arrays/objects in the clone) in structuredCloneClip; add a regression test (split, cycle alt on
one half, the other half unchanged; undo restores both). Targeted tests + full npm test once. Remove the local workaround copy in the
CM-wave2 code only if it becomes redundant and its tests still pass.

Manager note: R13-CM-wave2 report says partial only because CM-5/CM-6 were split out into their own tasks â€” treat R13-CM-wave2 as done.
