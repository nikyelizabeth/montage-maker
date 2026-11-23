# UIREVIEW-MIX-v3-ref-sidechain

Agent: claude-opus
Result: done
Verdict: **PASS** (no high, no medium; 8 lows for the manager)

Journey status: Music mix journey — no regression seen in code. The card only reads Reference match measurements and opens that panel; the sidechain pick is the existing keyFrom data written as one undo step ("Set key source"). The old console "Mix / Reference" toggle is still reachable (Tools › Mastering › Reference A/B and Ctrl K `music.masteringReferenceAB`), so no feature was removed.

## Inputs
- Boards read (images): `planning/designs/concept/MixerV3-mastering.png`, `planning/designs/concept/MixerV3-inspector.png`.
- App shots: **none** — harness paused (`planning/NO-APP-HARNESS`); the builder's report lists no shots. Judged from code (commit ea5dd9710: `mixerReference.tsx`, `referenceCompareModel.ts`, `mixerSidechain.tsx`, `mixerConsole.tsx`, `Mixer.tsx`, `MusicInspector.tsx`, `mixer.css`, `src/shared/commands.ts`) against the boards.
- No side-by-side composed (no app image to compose).

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | REFERENCE COMPARISON card | MixerV3-mastering: third column right of LOUDNESS HISTORY in the Mastering dock tab | `ReferenceComparisonCard` stacked below LOUDNESS HISTORY in the Mastering console panel | Placement differs (stack vs columns). Placement is Flexible tier; board itself says "Dock fits · scroll if needed". | low |
| 2 | Card heading | "REFERENCE COMPARISON" | `h4.mx-console-head` "Reference comparison" (same class as LOUDNESS HISTORY head, upper-cased by style) | Matches. | — |
| 3 | Ref A pill | pink "Ref A · stream" | `Button kind=primary` "Ref A · <name ≤18 ch>" when measured; neutral "Ref A · none" otherwise; click opens Reference match and focuses its load button | Matches (pink only when a reference exists — truthful). | — |
| 4 | Match LUFS / Width / Tone | three buttons | same three shared `Button`s; disabled with the missing step until reference + mix are measured; enabled ones all open Reference match | All three do the same thing (open the panel). "Match LUFS" reads like an action that applies a match. Tooltip says it opens Reference match, so it is honest, but the label/action pairing is weak. Suggest: open Reference match with only that move pre-ticked, or rename the row to readings. | low |
| 5 | Disabled-reason reachability | — | Reasons only in `title` on a `<span>` around disabled buttons (Match LUFS/Width/Tone, A/B) | Disabled buttons are not focusable; keyboard / screen-reader users get the reason only via the visible readout line ("No reference measured" / "Mix not measured yet"), which partly covers it. Same pattern as stereo-focus item 2. | low |
| 6 | Spec line | "Compare project master to a reference · layout only in concept" | Measured readout line ("Loudness +1.2 LU · Width … · Tone …" or the missing step), `role=status` | Board line is a design note (help-text rule) — replaced by real data. Accepted. | — |
| 7 | A/B/C button | "A/B/C" next to Effects on Master… | "A/B" disabled with reason (reference playback not built) | C dropped (no third slot exists); disabled is truthful (owner rule: never fake). | low |
| 8 | Mastering tools… button | not on board | kept in the console row (pre-existing) | Not part of this change. | — |
| 9 | Inspector ROUTING "Sidechain…" | MixerV3-inspector: Channel · Vox panel, Routing section: In / Out / Phase / Mono / Sidechain… | `SidechainEntryField` (shared `Select`) in the Music Inspector track section (audio + instrument tracks): "Sidechain · Compressor" with None + valid key sources; stored non-playing key kept and flagged | The board's mix-page channel inspector (Effects/EQ/Dynamics/Sends/Routing tabs) is not built, so the entry lives in the existing inspector. Secondary tier is right (inspector). MISSING-as-drawn, recorded in DESIGN-DECISIONS by the builder. | low |
| 10 | Sidechain disabled state | — | Disabled `Select` with visible `hint` (reason) when the track has no compressor/gate | Reason is visible text, not tooltip only. Good. | — |
| 11 | Sidechain label | "Sidechain…" | "Sidechain · Compressor" / "Sidechain" | Clearer than the board (names the effect being keyed). | — |
| 12 | Command registry | — | `music.mixerReferenceCompare` (registered only while the Mix console is on) and `music.mixerSidechain` (registered while the field is mounted), both held, Tools, in `src/shared/commands.ts` | One command = one implementation; no duplicate on-screen controls (card buttons share one action, see item 4). | — |
| 13 | 1366×768 | — | Mastering panel now stacks master chain, button row, LOUDNESS HISTORY and the new card; dock may scroll | Unverified (harness paused); likely needs a scroll in the dock at 1366×768. | low |
| 14 | Themes | all themes must render | Only tokens/shared classes (`mx-console-head`, `mx-console-row`, `small muted`, `monitor-tip`); no raw colours | Unverified visually (harness paused). | low |

Clip-content rule: not applicable (mixer/inspector; no clips touched). Shared components: only `Button` / `Select` from `../../ui`; CSS adds two layout rules, no colours.

## MISSING
- Board channel inspector Routing section (item 9): the whole mix-page channel inspector is not built; the sidechain entry is placed in the existing Music Inspector. Reason: out of this task's scope (Top-30 item 29 is the sidechain entry, not the inspector panel).
- "C" of A/B/C (item 7): no third reference slot exists.

## Lows for the manager (not queued — no high/medium, so no FIX task)
1. Match LUFS / Width / Tone all just open Reference match; consider pre-ticking the matching move (item 4).
2. Disabled-button reasons not keyboard-reachable (item 5; same as stereo-focus review).
3. Card stacked instead of third column (item 1) — accept as Flexible.
4. A/B instead of A/B/C, disabled (item 7) — accept as truthful.
5. Sidechain entry outside a mix channel inspector (item 9) — move it there when that inspector is built.
6. 1366×768 dock height with the extra card unverified (item 13).
7. All-themes look unverified (item 14) — one harness shot in Mirage + Light when NO-APP-HARNESS is lifted.
8. Ref A name truncation at 18 chars — fine, full name in tooltip; check fit at 125/150 % scale with harness.

## Checks
No commands needed for a review (no product code changed). Harness paused.

Manager: SIGNOFF requested.
