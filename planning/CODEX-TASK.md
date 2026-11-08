## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (1.6.9 UX: Mix view MixerV2 look)
Done: cp1, cp2, cp3 (shots mirage/light/hc at 1440x900 and 1366x768, fidelity compose, qa:ui 1366@100 PASS, npm test fixed after 2 self-caused failures, build)
Next action: none; manager fidelity sign-off for the Mix view.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-mix-view-to-mixerv2
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: src/renderer Music Mix view + mixer strip components and their CSS block, tests, planning/reports, planning/reports/fidelity
Must-not-touch: native/ audio callback code, project format (preserve unknown fields), protected-data rules, plugin host

# Goal
Owner 2026-11-08 14:35 PT: "why doesn't the mixer on Music look like the mockup yet â€” the mockup is colourful". Manager compared planning/reports/fidelity/music-view-mix.png (1.6.8) with planning/designs/concept/MixerV2.png: the 1.6.8 Mix view is grey text rows (Input/Effects/EQ/Dyn/Sends/Pan/Out), pink thin faders, "OK / max -inf dB" text, a large empty left area, controls like "Fader top +6 dB" / "Narrow strips" floating loose, and a cut-off Master column. The Music sign-off covered Arrange only; the full mixer was planned for 1.6.10 (3554n). Bring the LOOK forward now for the features that already exist.

Target MixerV2.png, for what is backed by real data:
1. Full-width row of strips, each a rounded card: coloured top bar + name in the track colour (track colour already exists), selected strip outlined in the accent.
2. Insert slots as small tinted chips (only real inserts; empty slots shown as a dash, not "Effects â€“" text rows).
3. Sends row as thin coloured bars (only if sends exist; otherwise hidden â€” never fake).
4. Pan as a coloured knob in the track colour; value on hover/focus.
5. Tall fader with a gradient meter (greenâ†’amberâ†’red) beside it, dB value under it in mono; M / S / R buttons (S amber, R red when on); output routing label at the bottom ("Master" / bus).
6. Master strip at the right end, same style, white top bar, never cut off.
7. Header row: Arrange/Mix/Edit tabs stay; strip filter chips (All / Tracks / Buses only if buses exist), "Narrow / wide" toggle (move the loose "Narrow strips" button here), "Fader top +6 dB" into the strip menu or settings, pan-law select into the Master strip menu.
8. Remove the empty left area: strips start at the left edge and scroll horizontally.
Items in MixerV2 with NO backing feature yet (VCAs row, GR/width/phase meters, snapshots A/B, reference track pill, mix loudness readout, Bounce) stay out and are listed as MISSING (they come with 3554n in 1.6.10). Never show controls that do nothing.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Tokens only (design-check), no raw hex.

## Checkpoints
1. Strip card component + layout (1, 4, 5, 6, 8) with a 6-track fixture with colours (reuse the 5-track Music fixture + add tracks). Tests for strip props â†’ rendered values.
2. Inserts/sends/header (2, 3, 7). Keyboard reachability and a11y tests pass (qa:ui controls allowlist unchanged or lowered).
3. Shots mirage/light/hc at 1440x900 and 1366x768; `npm run fidelity:compose -- planning/designs/concept/MixerV2.png <shot> planning/reports/fidelity/music-mix.png`; `git add -f`. Then `npm run qa:ui -- --matrix=pr --only=1366x768@100` (refresh only music-mix rows with stated cause, then restore-baselines.mjs), `npm test`, `npm run build`. Report planning/reports/UX-music-mix-view-to-mixerv2.md with a table: board element â†’ built / MISSING (reason).
