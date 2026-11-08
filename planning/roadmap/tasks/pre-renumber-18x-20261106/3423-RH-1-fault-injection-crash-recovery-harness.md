# Task

Status: queued
Model: sonnet
Id: RH-1-crash-drills
Release: 1.6.7

## Goal
RH-1 crash-recovery exercises from planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt: a fault-injection harness that kills the app/service process (and simulates power loss by discarding unflushed writes in a test file-system shim) at seeded random points during save, autosave, migration, recording finalisation, render output, backup rotation and journal writes; after each kill the app must reopen with no data loss beyond the documented autosave window and no corrupt files (validate with format readers and content hashes). Expose `npm run drill:crash` (fixed seed set, a few minutes) and `npm run drill:crash -- --long` (randomized, for stabilization releases). Isolated data dirs only.
## Rules
Never touch real user data. Report every failure with the seed. Fix small data-safety bugs found; queue the rest as FIX tasks before 3425.
Commit rule: when done, commit on develop ("1.6.7 safety: RH-1-crash-drills ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.
