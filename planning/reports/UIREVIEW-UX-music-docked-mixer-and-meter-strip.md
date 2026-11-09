# UIREVIEW-UX-music-docked-mixer-and-meter-strip (1.6.9)

Agent: claude-opus
Result: done (review complete) — **Verdict: FAIL** (3 high, 6 medium). Fix task: planning/queue/3451yg1a-FIX-UX-music-docked-mixer-and-meter-strip-review.md; re-review: planning/queue/3451yg1b-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md.

## Images read (by this reviewer)
- Boards: planning/designs/concept/MainV3.png, planning/designs/concept/MixerV2.png
- App: planning/reports/fidelity/music-arrange-mirage-1440x900.png, music-arrange-mirage-1366x768.png, music-arrange-light-1440x900.png, music-mix-mirage-1440x900.png, music-mix-hc-1366x768.png
- No new shots taken (the builder's set covered every needed view). No product code changed.

## Standing owner rules
| rule | app | ok? |
|---|---|---|
| Menu row File Edit View Media AI Tools Window Help | present on both views | ok |
| "Music Video" naming (not Combined) | tab says "Music Video" | ok |
| AI button in brand gradient | "AI" button top right | ok |
| Export estimate chip before Export in studio bar | Music studio bar has no visible Export / estimate chip | not ok — already queued as planning/queue/3451yi2-FIX-music-bar-export-estimate-chip.md (not duplicated here) |
| Honest UI (no control that does nothing) | no fake bars; empty send rows hidden; LUFS honestly absent | ok |
| No long hint/explanation lines in working UI (owner 02:29) | raw insert-effects sentence (see H1); "Start your song" sentence above status bar | H1 not ok; "Start your song" line is outside this task's screen region, noted low |

## Visual differences (board vs app)
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| H1 | Insert-effects notice | none (notices are shared banners) | plain unstyled sentence "Saved insert effects are not supported by this version's playback and mix export…" spanning full width between transport and TRACKS / Mix toolbar, in all themes, both views, both sizes | raw text in the layout, no icon/tone/dismiss, starts at x=0 with no padding; eats ~45 px of vertical space | high |
| H2 | Docked mixer right edge | whole strips, Master at the end | 6th strip sliced at the dock edge ("SE", "-8", "M" visible), at 1440x900 and 1366x768 (1366: a sliver right of Vox) | cut strip; never a sliced strip | high |
| H3 | Meter strip row | colourful meter at left, SHORT / INTEGRATED / TP at right, one compact row under the transport | 12 small bars + "-∞ dB" at left, then a separate full-width empty bordered bar (with pink marker at x≈15) on its own row below | extra empty full-width bar = wasted row, looks broken; meter tiny relative to the row | high |
| M1 | Docked fader height | faders + meters fill the dock (to y≈900) | fader ≈140 px; dock has empty space; Add group / Add return / Tools below | short faders, unused space | medium |
| M2 | Docked meters | coloured green→amber→red meter bars next to each fader | dark empty meter track with "--" at the bottom | idle meters look empty/broken; at least show the scale/unlit gradient like the transport meter | medium |
| M3 | Mix view Master card | same card as strips, M/S under dB, meter like the strips | Master meter is a single white-outlined thin box, dB 0.0 sits ~9 px higher than strips' dB row (y692 vs y701), only "…" (no M/S) | Master styling and dB row not aligned with strips | medium |
| M4 | Mix view at 1366x768 | fader, dB, M/S, output all visible | dB row, M/S and output routing below the fold (need vertical scroll); fader cut at y≈688 | primary controls (mute/solo) hidden at the small window size | medium |
| M5 | Mix view bottom | VCAs row + mix loudness | "Add group / Add return" buttons cut by the "Start your song" bar at 1440x900 (y≈820) | clipped buttons | medium |
| M6 | Docked header | "Mixer docked right · drag to resize" + Snapshot A/B | same text, plus ▶ and ⋯ at the right | ok; ▶ (collapse?) has no visible label — needs tooltip check | low |
| L1 | Docked name position | name chip at bottom (MainV3) | name at top under colour bar | Flexible tier, recorded by builder with reason (matches Mix view) | low (accepted) |
| L2 | Meter bar heights | spectrum-like varied heights | ascending ramp | Flexible, recorded reason (single output level only) | low (accepted) |
| L3 | Light theme knobs | — | pale knob rings on white cards are low contrast | low |

## MISSING (stated reason; not failures)
| element | builder reason | accepted? |
|---|---|---|
| Docked row labels column (INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT) | needs a shared label column | no — this is a layout element, not a missing backing feature; moved to fix task as medium (M7) |
| LUFS SHORT / INTEGRATED / TP | engine sends no loudness data | yes |
| Mix GR / WIDTH / PHASE rows | no data | yes |
| Snapshot A/B | no snapshot feature | yes |
| Mix FX returns / VCAs tabs, VCA row | no VCA feature (All/Tracks/Buses shown) | yes |

M7 (medium): docked row-label column (INPUT, EFFECTS, SENDS, PAN, OUT) at the left of the docked strips, as in MainV3; the rows already exist, only the labels are missing, so strips are hard to read in narrow form.

## UX check (philosophy addendum)
| finding | where | severity |
|---|---|---|
| Two output meters on one screen: the new transport meter strip and the "Output" meter in the bottom-right status bar | both views | medium (U1) — keep one (the transport strip) or make the status one clearly a different thing |
| Raw explanation sentence in working UI (H1) | both views | high (same as H1) |
| Primary action buried: Export mix / Bounce not visible in the studio bar | both views | medium — covered by queued 3451yi2 |
| Mute/Solo below the fold at 1366x768 in Mix (M4) | Mix | medium |
| Horizontal scrollbar in dock plus sliced strip: unclear that more strips exist | Arrange dock | high (H2) |
| ▶ icon in dock header without label | Arrange dock | low — ensure tooltip + aria-label |
| "Narrow / wide" toggle present; Ctrl K reachability not verified from shots | Mix | low |
| Keyboard/focus not visible in the shots | both | low (untested from images) |

## Verdict
FAIL — H1, H2, H3 high; M1–M5, M7, U1 medium. One fix task queued (3451yg1a) and its re-review (3451yg1b).
