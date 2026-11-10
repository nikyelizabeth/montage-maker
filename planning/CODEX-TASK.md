# Task

Status: done
Model: sonnet
Agents: claude
Id: QB-seek-loop-soak-gap
Release: 1.6.9
Lane: A
Size: small
Depends: 3462f
Owns: native/audio-service/test/rt_test.cpp (test modes only), package.json scripts, docs/benchmarks/pro-readiness-1.6.9.md, planning/reports
Must-not-touch: engine source

# Goal
Close the coverage gap skipped in 3462d: seek/loop soak (loop region play for 10 min at 128 and 64 frames, rapid seeks during playback, loop boundary sample-accuracy), using 3462f's stall attribution. Record results honestly in the benchmarks doc and PRO-READINESS-CHECKLIST (still open: long real recordings, plugin-heavy sessions (1.6.10), low-buffer tests on real interfaces, documented failure/recovery).

Quiet mode (manager 2026-11-09): before any soak longer than 5 min create planning/QUIET, wait for planning/LANE-B-IDLE, run, then MOVE planning/QUIET into planning/_to_delete/ (agents cannot delete files).
