# MIX-v3-ref-sidechain — report

Agent: claude-opus
Result: done
Journey status: Music mix journey — no regression. The Mastering console gains a REFERENCE COMPARISON card built only from real Reference match measurements, the console A/B listen is honest (disabled: reference playback not built), and the Inspector's track section gains a working sidechain key entry (one undo step).

## What / why
Mixer V3.2 Top-30 items 23 (mastering reference comparison; owner 341–348) and 29 (sidechain entry from inspector; owner 59, 140).

| Checkpoint | Result |
|---|---|
| 1 Mastering reference comparison | `ReferenceComparisonCard` (`mixerReference.tsx`) after LOUDNESS HISTORY: **Ref A · <name / none>**, **Match LUFS**, **Width**, **Tone** + measured readout. Reference/mix profiles lifted from `ReferenceMatchPanel` local state into `referenceCompareModel.ts` (memory only, tied to the document serial, shared with the Tools panel). Compare buttons are disabled with the missing step until both are measured; enabled ones open Reference match (moves apply there as one undo step). A/B honest: the console's old **Mix / Reference** (toggled a compare flag that changed no audio) is now **A/B**, disabled with the reason. Shot: harness paused. |
| 2 Sidechain entry from inspector | `SidechainEntryField` (`mixerSidechain.tsx`, model `sidechainEntryModel.ts`) in the Music Inspector track section (audio + instrument tracks): **Sidechain · Compressor** key picker (None + valid sources from `keySourceCandidates`; stored non-playing key kept and flagged). A pick = `keyedChain` → one `setInserts` "Set key source" (same data as the effect editor's Key source). No compressor/gate → disabled with the reason. Deep routing (several keys / key buses) stays in the effect editor. Shot: harness paused. |
| 3 Shared components, commands, Ctrl K | Only `Button` / `Select` from `../../ui`, existing tokens/classes. Held commands `music.mixerReferenceCompare`, `music.mixerSidechain` (Tools, no shortcut, not exposed). UI gate set passes. |
| 4 Report + fidelity table | This file. |

Touched modules: `src/renderer/src/components/music/` (new `referenceCompareModel.ts`, `mixerReference.tsx`, `sidechainEntryModel.ts`, `mixerSidechain.tsx`; edited `referenceMatchPanel.tsx`, `mixerConsole.tsx`, `Mixer.tsx`, `MusicInspector.tsx`, `mixer.css`), `src/shared/commands.ts` (two held commands), tests, help `docs/help/music/mixer-views.md`, `docs/spec/2026-11-03-ui-command-map.md`, generated offline help, ui inventory + shortcut snapshot fixtures, MAP, DESIGN-DECISIONS.

## Fidelity vs boards (judged from code; harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| REFERENCE COMPARISON card | MixerV3-mastering: card right of LOUDNESS HISTORY | card in the Mastering console panel after LOUDNESS HISTORY (panel stacks; dock grid not changed) | fixed (layout Flexible) |
| Ref A pill | "Ref A · stream" pink | "Ref A · <file>" primary when measured, "Ref A · none" otherwise | fixed |
| Match LUFS / Width / Tone | buttons | same buttons, disabled with reason until measured; open Reference match | fixed |
| Spec line "layout only in concept" | text under buttons | short measured readout instead (help text rule) | deliberate |
| A/B/C button | next to Effects on Master | "A/B" disabled with reason (no reference playback) | honest; C not built (no third slot) |
| Inspector ROUTING "Sidechain…" | channel inspector Routing section | Sidechain key picker in the Music Inspector track section (the board's mix channel inspector is not built) | MISSING-as-drawn: placement Flexible, recorded in DESIGN-DECISIONS |

## Tests (real output)
- `npm run typecheck`: clean.
- `test/mixerV3RefSidechain.test.tsx`: first run 6/7 (my own expected truncation string was off by one char; test fixed) → 7/7.
- Related set (`mixerV3RefSidechain`, `mixerV3Workspaces`, `masteringReference`, `studioNav`, `stripKeySource`): `ℹ tests 38`, `ℹ pass 38`, `ℹ fail 0`.
- UI gate set (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): first run failed on `shortcutSnapshot` (command id set changed — the two new commands); fixture updated + `npm run ui:inventory` ("inventory complete: no missing menu items or shortcuts"); rerun 133 tests, 0 failures.
- Full suite: `ℹ tests 7562`, `ℹ pass 7550`, `ℹ fail 0`, `ℹ cancelled 0` (remainder skipped/todo).
- `npm run build`: ok (electron-vite, main/preload/renderer built).
- `npm run docs:map`: regenerated (3259 inventoried files).
- In-app: harness paused (planning/NO-APP-HARNESS) — no app screenshots.

## Deviations / notes
- Working tree had many unrelated dirty files at start (planning/app/*, docs/HEALTH.md, planning/*.md); not touched and not committed.
- Reference profiles now outlive the Tools panel being closed (same document only); a project switch clears them (document serial).

## Follow-ups
- UIREVIEW already queued: planning/queue/2160a13a-UIREVIEW-MIX-v3-ref-sidechain.md.
- Reference playback (audition the reference file through the monitor path, real A/B) = engine/Phase 2 work, not queued here.
- A dedicated mix-page channel inspector (Effects / EQ / Dynamics / Sends / Routing tabs per MixerV3-inspector) is not built; the sidechain entry can move there when it is.
