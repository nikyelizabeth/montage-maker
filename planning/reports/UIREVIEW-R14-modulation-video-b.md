# UIREVIEW-R14-modulation-video-b — independent UI review
Agent: claude-opus
Result: done — **Verdict: FAIL** (2 medium, 6 low). Fix task: planning/queue/0200a4b1a-FIX-R14-modulation-video-b-review.md (no second UIREVIEW, review-loop cap).

Screen: "Modulate picture" (Labs `labs.pictureModulation`) inside each modulator card of the Modulation dialog, Music Video studio; Ctrl K "Modulate picture…".
Target: no board. Judged against docs/spec/ux-guidelines.md, the neighbouring EP-2 Modulation dialog (parameter rows `mod-target`, "Modulate" picker), CURRENT-RULES (menu row, honest UI, tokens, all-themes gate, help text out of the way, taskbar-safe).

## Evidence read (all 30 shots, Read myself)
- planning/app/shots/r14-modulation-video-{mirage,studio,hardware,light,gray,pink,hc}[-150]-1366x768.png (14) and -1440x900.png (14)
- r14-modulation-video-ctrlk-mirage-1366x768.png, -1440x900.png
- Harness result JSON r14-modulation-video-1366x768.json (24/24; notice texts for the off LFO and follower cards read from it).
- Source read for structure: src/renderer/src/components/music/modulatePicture.tsx (91 lines), modulationPanel.tsx l.150–208, modulation.css l.35–42, commands.ts l.241, Mixer.tsx l.835.
- No re-run of the harness: the builder shot every theme × 100/150 % × both sizes; the gaps below are states (not themes) and are moved to the fix task.

## Difference table
| # | Element | Expected (guidelines / EP-2 dialog / rules) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Grouping of picture rows | A separate concern in a card is a visibly separate group: heading first, then its rows, then its picker (EP-2: the parameter rows belong to the "Modulate" picker of that card, nothing else sits between) | Card order is: audio rows → "Modulate / Choose a parameter…" → **Picture · Opacity, Layer p1 · Size** rows → "Modulate picture / Add a picture setting…". `.mod-picture` has no divider, heading or extra spacing (modulation.css:42); the picture rows sit directly under the audio picker and read as its result. The "Modulate picture" label appears only *after* the rows it owns | Picture part not visibly grouped; label after content | **medium** |
| 2 | States shown in evidence | Every state of a new UI is screenshot-reviewed in themes (all-themes gate, honest UI): follower notice, switched-off notice, empty state ("Choose a picture setting…") | All 30 shots show the same scroll position (step card). The off-LFO card's "Picture · Blur" row + "Switched off." notice, the Audio follower card's notice and the empty-state picker are only DOM-checked, never shot | States not visually reviewable | **medium** |
| 3 | Row name "Layer p1 · Size" | User-facing names (layer/panel names as shown in the timeline: Main, B-roll…) | Internal id `p1` shown | Internal id in UI | low (only reachable from project data; picker cannot create layer bindings; 0200a4bb will draw layers) |
| 4 | Ctrl K "Modulate picture…" | A distinct command lands where its name says | Opens the same Modulation dialog as "Modulation…" (Mixer.tsx:835) without scrolling/focusing a picture picker; with no modulators there is no picture control at all | Near-duplicate entry, lands unfocused | low |
| 5 | Preview reacting to the music | Visible in-app evidence | No harness shot of Preview with modulation; covered by parity test (real FFmpeg frame means, preview == export keys) | Evidence only in unit tests | low |
| 6 | 150 % dialog header | Type / Add modulator always visible | At 150 % (both sizes) the outer dialog body also scrolls (second scrollbar) and the Type / Add modulator row is scrolled out of view | Pre-existing EP-2 dialog behaviour, made visible by scrollIntoView in the check | low (not this task's code; noted) |
| 7 | Skins Studio / Hardware | Distinct skin look | Dialog identical to Mirage in both | Pre-existing skin coverage of dialogs | low (not this task) |
| 8 | "On" label next to an off toggle on LFO 1 | Label states the switch, fine | Same as EP-2 | none new | low (pre-existing) |

Passes (no difference): menu row File Edit View Media AI Tools Window Help present in every shot; dialog inside the window at 1366×768 and 1440×900, 100 % and 150 %; no sideways scroll; picture rows reuse `mod-target` layout exactly (Depth slider | Response | Remove align with the EP-2 parameter rows); shared `Notice`, `Select`, `Slider`, `Button`; no raw colours; notices are one short line each (help-text rule OK); "Music Video" naming; feature dark behind Labs (flag off → no section, harness check).

## UX table
| Aspect | Finding | Severity |
|---|---|---|
| Discoverability | Modulation… button in the Music Video mixer + Ctrl K "Modulate picture…" (Labs-gated, needs Music Video). Good; Ctrl K lands unfocused (#4) | low |
| Label clarity | "Modulate picture" + "Add a picture setting…" clear; group boundary missing (#1); internal "p1" (#3) | medium (#1) |
| Priority tier | Advanced (inside the Modulation dialog, Ctrl K "advanced" tier) — correct for a Labs feature | ok |
| Keyboard / focus order | Native select/range/button from the shared library, DOM order = visual order; no keyboard walk in the harness | low (add a Tab walk in the fix task's harness addition) |
| One undo | Each edit is one `setVisualModulation` command (unit test 11/11); in-app: after Ctrl+Z the Ctrl K list shows "Redo **Modulate picture**" (ctrlk shots) — named single step confirmed | ok |
| Every theme readable | 7 themes × 100/150 % × 2 sizes read: text, sliders, notice borders, focus-free states readable; HC borders visible; Light contrast fine | ok |
| Honest UI | Single-layer rows say they are not drawn; follower and switched-off notices exist (texts verified in JSON) | ok (visual evidence: #2) |
| Taskbar-safe | Dialog inside work area in every shot | ok |

## Codex decision / deviations
- Task text names the fix file `4001b1a-…`; CURRENT-RULES "Queue naming" says follow-ups use the prefix of the queue file the task came from (0200a4b1) + a letter, and must run right after the parent. Named it **0200a4b1a-FIX-R14-modulation-video-b-review.md**: it sorts before 0200a4ba/0200a4bb (layers task, which touches the same component) so the fix lands first.
- Findings 6–8 are pre-existing (EP-2 dialog / skins), not put in the fix task.

## Follow-ups
- planning/queue/0200a4b1a-FIX-R14-modulation-video-b-review.md (new; medium #1, #2; low #3, #4, #5 + Tab walk).

Manager: SIGNOFF line after the fix lands (no second UIREVIEW per the review-loop cap).
