## STATE (updated 2026-11-18T16:45 by claude-opus)
Last commit: (this commit) 3715c1 hardware insert ping measured on the Scarlett
Done: 1 (owner-attended, no device changes), 2 (ping x10 shared 441 and exclusive 1152), 3 (real-time bounce null test x3 each: exclusive PASS lag 0 / -55.9 dB; shared FAIL jumps 88/353/441), 4 (QUIET, report + hw-results)
Next action: none in this task; follow-up planning/queue/3715c1a-FIX-hw-insert-ping-shared-mode.md
Failing: shared-mode hardware insert alignment on the Solo (evidence, not a test)
Files in progress (uncommitted): none of mine (pre-existing dirty paths listed in the report)

# 3715c1 HW: real round-trip ping for hardware inserts (OWNER-ATTENDED)

Status: done
Output: see CODEX-LOG line for 3715c1
Model: opus
Agents: claude-opus
Lane: A
Release: 1.6.12 follow-up (not a release blocker)
Depends: R12b-hardware-inserts (done 2026-11-16 with emulated loopback only)
Owner-attended: yes. Needs the Scarlett Solo plugged in, a short cable from an output to an input, and the owner present.
Owns: test/**/hardwareInsert*, planning/reports/R12b-hardware-inserts-ping.md, planning/hw-results/

## Do
1. Only after the owner says the Scarlett and loopback cable are connected. Never change device settings or Focusrite Control.
2. Use the hardware insert's ping on the cabled output/input pair; measure round-trip latency 10 times at the default buffer.
3. Check the measured delay compensation lines a dry track and the insert-return track up within 1 sample (null test).
4. QUIET only for the measurement (a few minutes). Record results in the report and planning/hw-results/.

## Manager 2026-11-18 14:57
Owner said at 14:55 PT the Scarlett is plugged in again and is present. Owner-attended run approved now. Never change device settings, gain, INST, Focusrite Control or drivers. Test windows on desktops 2-4.
Owner confirmed 14:58 PT: Output R -> Input 2 loopback cable is still plugged in.
