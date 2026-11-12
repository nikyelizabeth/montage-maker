# v2 / 03 — Prioritised architecture + studio work

Sources: 3514q (`ARCH-platform-readiness-assessment.md`), replan `10`, NORTH STAR rules, REVISED (restore Foundations + studios).

## 1. Priority stack (private development)

| Rank | Work | Why now | Class |
|---|---|---|---|
| 1 | Music Video sync/export gaps (song in export, beat anchor, beat cuts) | 3462i PARTIAL; unlocks permanent MV regression | Feature + contract tests |
| 2 | Combined reliability + device UX in MV | Reference production + real-device notice | Feature |
| 3 | Project recovery / crash-safe save hardening | SPEED + Foundations Core | Core |
| 4 | Time-contract property tests (samples/ticks/frames) | Prevents MV export drift | CONTRACTS ONLY |
| 5 | Cross-studio atomic undo for Combined edits | 3514q “partly needed” | CONTRACTS / small impl |
| 6 | ADR-002 ownership on paper → CODEOWNERS when CI/PRs on | Cheap clarity | ADOPT NOW (docs) |
| 7 | Bounded Foundations Core implementation list | Owner approves after Combined green | ADOPT NOW subset |
| 8 | Advanced DAW depth (behind flags as needed) | High creator value; engine already proven | Feature |
| 9 | Studio framework vertical slice (Music Video) per G1–G4 | Cuts UI duplication | Framework |
| 10 | Image Studio | Next new studio after Core proves cheaper builds | Studio |
| 11 | Render graph / CIR / headless (3514n) | Only with measured wins | CONTRACTS → prototype |
| 12 | Live / Capture / Documents | Gated experiments | Experiment |
| 13 | Plugin host / VST3 | After sandbox design mature | Later |
| 14 | Marketplace / cloud / WASM third-party studios | FUTURE-PLANS | DEFER |

**Reject for now:** USD-as-media, big-bang Core rewrite, replacing a working audio engine before legal/JUCE tier is settled (3514r pending — no engine swap solely to chase synthetic benches).

## 2. Control plane vs processing (unchanged)

Project/AI/UI/automation = control plane. Audio engine, compositor, decoders, render workers = processing. Audio thread never waits on IPC/disk/locks/renderer. Failures stay contained.

## 3. Studio build order (value × readiness)

```
Video + Music (maintain)
  → Music Video gaps + reliability
  → Foundations Core (bounded)
  → Image
  → Live/Capture (after G-CAPTURE)
  → Documents (after G-DOCS)
```

Specialised UIs stay specialised; share contracts and creative data only where it pays off.

## 4. Evidence gate before large Foundations

No large Foundations / L3 implementation phase until Combined end-to-end is reliably green (3514q). Then: owner-approved task list, verify → fix → prove → no-regression.
