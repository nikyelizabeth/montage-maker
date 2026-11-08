# UX-video-preview-size
Agent: claude
Result: done

## What
Advanced Video studio proportions (1440x900, drawer open), modules touched: PreviewPlayer.tsx, Summary.tsx, montageSections.tsx, AdvancedView.tsx, KeyframeLane.tsx, MixerDrawer CSS in styles.css.
- Preview tools (T+, Add panel, Draw panel) float over the picture top-left; zoom, capture, save, focus and full screen float top-right (`.preview-corner`). Playback, scrubber, counter, Half and Proxy are one row. Outside Advanced nothing moves.
- Summary row (Media / Music / Final video) hidden in Advanced (`compact`); the values are in the Preview chip tooltip.
- Mixer drawer: 56 px strips, bar 28 px, total 90 px (measured), reserved height 92 px.
- Keyframe lane: 16 px header; opens only when the item has keyframes, or by the user's choice (kept in localStorage `montage.kfLaneOpen`).

## Measured (harness `ux-video-fidelity-shot.mjs`, new `preview-size` line)
before: stage 291x164 (20% x 18%), Fit 15%; after: stage 423x238 (29% x 26%), Fit 22%, drawerTotal 90, strip 56, kfH 16, footer stats hidden.

## Tests
- typecheck: ok. `npm test`: tests 2864, pass 2863, fail 0. `npm run build`: ok.
- Harness: PASS x8 (shots video-advanced-app/light/hc.png, side-by-side reports/fidelity/video-advanced.png).

## Not done
- The 46% width / 30% height target is not reached: the top region is ~350 px tall (Preview header 40 + overview strip 30 + body), so a 16:9 picture is height-bound at ~238 px. Growing it further needs a taller top region or removing the overview strip (a timeline-height decision, not changed here).
- Manager sign-off in FIDELITY-GATE still pending.
