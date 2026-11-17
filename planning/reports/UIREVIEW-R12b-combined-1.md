# UIREVIEW-R12b-combined-1 — modulation follower, multiband, snapshots, reference match

Id: UIREVIEW-R12b-combined-modulation-multiband-snapshots-refmatch · Release 1.6.12 · Lane A · Agent: claude-opus
Result: done (review written; one combined fix task queued: planning/queue/3713a2-FIX-R12b-combined-review.md)

No board exists for any of the four features: reviewed against docs/spec/ux-guidelines.md, the neighbouring mixer menus /
effect editors, CURRENT-RULES (help text out of the way, all-themes gate, one review round) and the original review files.
Every shot named below was Read by the reviewer (images, not only the JSON).

## Verdicts

| Feature | Verdict | Highest severity |
| --- | --- | --- |
| Audio follower card (Modulation dialog) | FAIL | medium (3) |
| Multiband compressor editor | FAIL | medium (3) |
| Mixer Snapshots menu | FAIL | medium (2) |
| Reference match box (Mastering) | FAIL | medium (3) |

No high/critical finding: per the owner rule (2026-11-15 21:00) the fix task self-checks with shots; **no re-review round**.

## Evidence and commands

- Build: `npm run build` (ok, electron-vite, renderer built in 865 ms).
- New check `planning/app/checks/uireview-mixer-modulation-follower.mjs` (Kick → Pad volume; Follower 2 listens to a later
  track; Follower 3 to a removed track; Pad and Master carry a high-pass so the picker lists effect targets):
  `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation-follower.mjs 1366x768`
  → 6/6 PASS `passAll`; same for `1440x900` → 6/6 PASS `passAll`.
  Shots: `planning/app/shots/uireview-mixer-modulation-follower-{top,later,removed}-mirage-<size>.png`,
  `...-card-{studio,hardware,light,gray,pink,hc}-<size>.png`, JSON `uireview-mixer-modulation-follower-<size>.json`.
- Existing builder shots read (current develop, same session family): `strip-multiband-{mirage,light,hc,5bands,gr}-*`,
  `mixer-snapshots-{mirage-1440x900,light-1366x768}` (+ JSON `mixer-snapshots-1366x768.json` passAll 20/20),
  `reference-match-{mirage-1366x768,hc-1440x900}`.
- Help: `npm run help:shot -- planning/app/shots/uireview-mixer-modulation-follower-top-mirage-1366x768.png docs/help/music/images/modulation-follower.png`;
  image + alt text added to docs/help/music/modulation.md under the modulator table; `npm run help:offline:gen` → 117 pages;
  `node --import ./test/ts-hooks.mjs --test test/offlineHelp.test.ts` → 3 pass / 0 fail; `npm run typecheck` clean.

**Harness note (affects all four checks):** the follower check reports `win: [1285, 700]` for BOTH `1366x768` and
`1440x900`, and every `*-1440x900.png` read has the same layout as its `-1366x768` twin. `MM_TEST_WINDOW_SIZE` appears not
to change the window in desktop mode, so "1440x900" evidence is really the 1366 layout. Put in the fix task (H1).

## 1. Audio follower card (from 3712dbb1)

| Element | Expectation | App | Severity | Fixed / reason |
| --- | --- | --- | --- | --- |
| Card layout | Type badge, On/Bipolar, Remove modulator; Listens to + Attack + Release; target rows; Modulate | as expected, fits 620 px dialog, no horizontal overflow (scrollW 571 = clientW 571) | — | ok |
| Modulate picker effect names | plain effect names as in the editor ("High-pass") | `Pad · highpass · Frequency`, `Master · highpass · Dry/wet` — raw internal type id | medium | fix F1 |
| Modulate picker offers only playable targets | targets the follower can play | offers `Kick · Volume` / `Kick · Pan` while listening to Kick (its own source) and tracks before the source; picking them only yields the "plays before" notice | medium | fix F2 |
| "Plays before" notice (Follower 2) | same shared notice as other card notices | plain two-line paragraph under the target row (no box/icon, reads as body text, cut by the list edge at 1366); the removed-source notice on Follower 3 uses the boxed ⓘ notice | medium | fix F3 |
| Removed source | plain words | "Removed track" in Listens to + boxed notice "The track this follower listens to was removed. Choose another source track." | — | ok |
| Labels | one baseline per row | "Listens to" label ~7 px higher than Attack / Release labels | low | hold |
| Badge naming | Type list says "Audio follower" | badge says "Follower" | low | hold |
| Themes (mirage, studio, hardware, light, gray, pink, hc) | readable, sliders/selects visible | all readable; hc borders strong, light good contrast | — | ok |
| Help | real shot of follower card | added (`images/modulation-follower.png`) | — | done here |

## 2. Multiband compressor editor (from 3712e1)

| Element | Expectation | App | Severity | Fixed / reason |
| --- | --- | --- | --- | --- |
| Band drawing | log 20 Hz..20 kHz with readable scale | no frequency labels or ticks; crossover lines unlabeled — user cannot tell where 150 Hz / 1.5 kHz sit | medium | fix M1 |
| Band labels | ratio / "off" per band | "4:1", "off" centred at the bottom of each band | — | ok |
| GR meter | shared meter, stable layout | when GR shows a value the drawing narrows (≈1712 → 1598 px in the shot) — layout jumps when audio starts | medium | fix M3 |
| Bands 3/4/5 segment | shared segmented control | ok in all themes | — | ok |
| 5-band knob grid (checkpoint 2 usability) | grouped per band | one flat grid: Crossover 3/4 wrap into the row with Band 1 threshold/ratio/attack; 32 knobs with only 1.5 rows visible in the 1366 dialog → hard to scan. **Verdict: per-band grouping is needed** (one row per band with a "Band n" header, crossovers in their own row) | medium | fix M2 |
| Label wrapping | one line | "Band 1 threshold" wraps, so its value sits one line lower than its neighbours | low | hold |
| Keyboard Tab order / focus ring on Bands | visible ring, logical order | not walked in this review (builder check has no key walk) | — | fix task adds a key walk (done-when) |
| Themes | readable | mirage, light, hc read: ok | — | ok |

## 3. Mixer Snapshots menu (from 3712f1)

| Element | Expectation | App | Severity | Fixed / reason |
| --- | --- | --- | --- | --- |
| "Snapshots" opener (checkpoint 2) | looks clickable like the other mixer menus | `▼Snapshots` plain text, no button chrome, no space after the triangle. **Verdict: poor discoverability** — use the shared menu button | medium | fix S1 |
| Panel placement | opaque, inside the window, not hiding header controls | opaque + inside (JSON every theme), but it covers the mixer header ("drag to resize" clipped), the "Tools: recorder…" line under it and the "Saved C:\…" toast (cut at the panel edge); no elevation shadow so it reads as a clipping bug | medium | fix S2 |
| Mix A/B, Name + Save mix + Save as template, row actions Recall / Compare / Update / Rename / Remove | shared buttons, consistent | consistent; active Compare outlined | — | ok |
| Compare table | aligned columns | Strip / Setting / Now / Snapshot left-aligned, regular — good (reference for R1) | — | ok |
| Per-strip A/B row (checkpoint 2) | judge need on the strip | menu-only is acceptable for now; a strip context-menu entry is polish | low | hold |
| Panel with many snapshots (70vh scroll) | scrolls inside the window | not exercised (fixture has 1 snapshot) | — | fix task done-when (8 snapshots shot) |
| Keyboard Tab / focus rings in panel | visible, logical | not walked | — | fix task done-when |
| Themes | readable | mirage, light read: ok; JSON bg opaque in all 7 | — | ok |

## 4. Reference match box (from 3713a1)

| Element | Expectation | App | Severity | Fixed / reason |
| --- | --- | --- | --- | --- |
| Comparison table (checkpoint 2) | like other mixer tables (snapshot Compare: left, regular) | row headings centred and bold ("Low mids", "Mids", …, "Mix crest vs reference"), no visible column header in the shot. **Verdict: align left, regular weight, keep a header row** | medium | fix R1 |
| Move detail text (checkpoint 2) | help text out of the way | every move carries a 1–2 line explanation inline ("The reference has +4.6 dB more low end (20 Hz–100 Hz) relative to its total level."); bullets AND checkboxes double-mark each row. **Verdict: short line inline, detail behind the row's "?" / tooltip; drop the bullets** | medium | fix R2 |
| Top of the box (reference / mix lines, Choose reference…, Capture mix while playing, Mix from file…) | shot in every theme | the check only shoots the bottom (table tail, Strength, moves, Preview / Undo); the capture flow cannot be judged | medium (evidence) | fix R3 |
| Capture flow discoverability (needs transport play) | obvious next step | cannot be judged without the top shot → R3 asks for a shot before and during capture | — | fix R3 |
| Strength Gentle / Normal / Full | labelled segment | segment has no "Strength" label in view | low | hold |
| Preview moves / Undo match | primary / secondary | primary pink full width; disabled Undo reads as disabled | — | ok |
| Ctrl K "Reference match" command (checkpoint 2) | judge | **not wanted now**: the manager decision keeps it reachable through `music.masteringPanel`; no new command id | — | ok |
| Themes | readable | mirage, hc read: ok | — | ok |

## Follow-ups

- planning/queue/3713a2-FIX-R12b-combined-review.md (Status: ready): F1–F3, M1–M3, S1–S2, R1–R3, H1, plus key walks.
- planning/queue-hold/3713a2p-POLISH-R12b-combined-review.md: the low items above.
- No re-review (no high/critical finding).

## Not done / deviations

- Keyboard walks for multiband and snapshots were not run here; they are done-when items of the fix task.
- Not every theme shot was Read: multiband mirage/light/hc + 5-band + GR; snapshots mirage/light; reference match
  mirage/hc; follower top/removed in mirage and the card in light/hc (1366x768). The other themes rely on the checks'
  opaque/inside assertions. The fix task's self-check reads all 7 themes for the regions it changes.
