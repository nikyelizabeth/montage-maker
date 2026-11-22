# FIX-TL-sequence-tabs-review

Agent: Claude
Release: 1.8.1
Result: partial (M1 cleared, M2 mostly cleared; decoy/protected not shot, see below)

## What
Fix for M1-M2 in `planning/reports/UIREVIEW-TL-sequence-tabs.md`. No product code changed.

- Harness `planning/app/checks/tl-sequence-tabs.mjs`: added a single-sequence shot and Light + High contrast shots of the two-sequence strip.
- `planning/design/DESIGN-DECISIONS.md`: one entry, unreadable extra sequences are omitted from the strip (Flexible tier).

## Evidence
Harness run (`planning/hw.ps1 check ... 1280x800`): 10 PASS lines, last line `tl-sequence-tabs ok`.

Shots I Read (1280x800):
- `planning/app/shots/tl-sequence-tabs-light-1280x800.png`: tabs readable, Sequence 2 has a filled/outlined selected tab, "+" visible. (M1)
- `planning/app/shots/tl-sequence-tabs-hc-1280x800.png`: High contrast, selected tab has a clear outline, text readable. (M1)
- `planning/app/shots/tl-sequence-tabs-single-1280x800.png`: single sequence, no strip. (M2a)
- Mirage frames were already committed.

M2b: decision documented (omit, no notice) with the existing unit test `skips unreadable entries` in `test/sequenceNav.test.ts` (not re-run this session; no source changed).

## Not done / remaining
- M2c decoy/protected: not proven by a shot or assert. Reasoning only: sequences live inside the project file and the strip adds no IPC or storage, so a decoy session cannot reach sequence data unless it can open the project, which the existing protected-project gates decide. A harness decoy assert needs the protected-profile fixture; follow-up suggested if the re-review still wants it.
- Lows (focus-visible frame, Advanced spot-check): not done.
- typecheck not run (no source changed, only a .mjs check and docs).

## Follow-ups
Manager places the re-review `UIREVIEW-TL-sequence-tabs` (second round per review-loop cap).
