# Task

Status: done
Model: sonnet
Id: UX-combined-lane-names-shot
Release: 1.6.8
Lane: A
Size: small
Depends: UX-combined-lane-names-header
Owns: planning/reports/fidelity/combined.png, planning/reports/UX-combined-lane-names-header.md, Combined lane tooltips in TimelineView
Must-not-touch: timeline data model, native/, export, project format

## Why
Code for 200 px label column and V5 lane names landed in 7c97153e; evidence is missing.

## Manager decisions already made
- Same as UX-combined-lane-names-header (display labels only; real names in tooltips; arm button stays).

## Checkpoints
1. Harness (via planning/hw.ps1) on a fresh profile: label width reads 200 in Combined. Done when: check output shows 200.
2. Tooltips on Main / B-roll / Titles / Captions lanes show the real panel/group names. Done when: unit or harness check.
3. Shots of music header M / S / R on one row at S, M, L; recompose planning/reports/fidelity/combined.png; gate line; `git add -f` planning files. Done when: shots committed.
