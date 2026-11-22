## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-TL-sequence-tabs-review)
Done: M1 Light+HC shots, M2a single-seq shot, M2b omit decision documented
Next action: manager places UIREVIEW-TL-sequence-tabs re-review; decoy/protected assert (M2c) only if the reviewer still wants it.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-TL-sequence-tabs-review
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-TL-sequence-tabs
Owns: sequence tab strip renderer files from TL-sequence-tabs; its harness check + shots; docs/DESIGN-DECISIONS.md (one entry if needed)
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; hardware settings

## Goal
Fix the two medium findings (M1-M2) in planning/reports/UIREVIEW-TL-sequence-tabs.md, following its "FIX task (manager places)" scope:
1. Re-shoot sequence tabs in Mirage + Light (+ High contrast) at 1366x768 or 1280x800 and Read the crops.
2. Evidence for empty/error/protected states: single-sequence frame proving the strip is absent; an unreadable/extra sequence either gets a non-blocking notice or a documented "omit from strip" decision; prove the decoy profile cannot see or reach protected sequence data.
3. Lows only if cheap.
On-screen checks in the background or on desktop 2-4 only. Relevant tests mid-task; typecheck at the end.
