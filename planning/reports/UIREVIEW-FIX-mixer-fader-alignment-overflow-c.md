# UIREVIEW-FIX-mixer-fader-alignment-overflow-c
Agent: claude-opus
Result: done
Verdict: **FAIL** (5 medium, no high) — fix queued as `planning/queue/3554n1b1a-FIX-mixer-fader-alignment-overflow-review.md`. Review-loop cap: no second review round.

## Journey status
Music Studio → Mix and Music Video → Full mixer / drawer: no crash or data loss seen; levels, mute and faders work and line up (builder's fix holds). Remaining issues are look/readability on the Music Video panel and pop-out, not function.

## Evidence read (all opened as images)
- Board: `planning/designs/concept/MixerV2.png`.
- `planning/app/shots/mixc-sbs-1366x768-100.png`, `mixc-sbs-1366x768-150.png`, `mixc-sbs-1366x768-mute.png`, `mixc-sbs-1366x620-125.png`, `mixc-sbs-1920x1080-light.png`, `mixc-mv-1366x768-100-light.png`, `mixc-popout-1366x768.png`.
- Code read: `src/renderer/src/components/MixerDrawer.tsx` (14-143), `src/renderer/src/components/music/Strip.tsx` (30-119), styles.css rules `.mx-name` (815-874) and `.mixer-section h4` (7192).
- Not available: any High contrast shot (the check's THEMES are Mirage + Light only). I did not re-run the harness (review-only task; HC needs a check change outside my Owns) — HC is listed as D4.

## Differences (element | reference | app | difference | severity)
| # | element | reference | app | difference | severity |
|---|---|---|---|---|---|
| D1 | Song strip names, Music Video full mixer | Music page Mix: centred mixed-case "Kick", strip tone | "KICK", "SNARE" uppercase, left-aligned | Root cause: `.mixer-section h4` (styles.css:7192, flex + uppercase) also hits `h4.mx-name` inside the panel's section. The two surfaces must look the same. | medium |
| D2 | Pop-out Mixer window | Same strips as Music page | 520x320: 4½ strips, **no strip names visible** (row under the sticky header), faders cut mid-track, dB/M/S/output only after scrolling | Builder listed size as follow-up; names hidden is new. | medium |
| D3 | Strip names, Light theme (both surfaces) | MixerV2 white names on dark; readable | "Hats" pale green, "Bass" amber, "Snare" cyan on a white card | Low contrast (70 % track colour); clearly below 4.5:1 for Hats/Bass by eye. | medium |
| D4 | High contrast theme | Required by task (Mirage, Light, HC) | No HC evidence for any surface | All-themes gate (owner 2026-11-09 15:03). | medium |
| D5 | Full mixer panel text | Owner rule: no explanation paragraphs in working UI | "Only how loud the preview plays…", "Normalization measures…", header "Levels: clip → panel → …" always shown | Should sit behind "?" popovers. | medium |
| L1 | Master strip position, Music page | Board: Master right after the last strip | Large gap; Master pinned at far right (MV panel: adjacent) | Inconsistent between surfaces. | low |
| L2 | MV full mixer panel position | — | Panel top covers part of the studio bar (Music Video tab, Export button cut at 1366x768) | Floating panel; still closable. | low |
| L3 | Music page at 125 % (700 px) / 150 % (768 px) | — | Strip names and dB/M/S scroll out of view; reachable by scrolling | Builder noted; compact strip mode later. | low |
| L4 | Board-only rows | MixerV2 GR, width, phase, VCAs, snapshot A/B, loudness | Not built | Earlier scope; not this fix. | low |
| L5 | Drawer fader undo | One undo step per gesture | `onChange={(db) => s.onDb(clamp(db), true)}` always coalesces and passes no `onEnd` | Two separate drags on the same strip may merge into one undo step (depends on coalesce window) — plausible, not shown. | low |
| L6 | Drawer "Video audio" when muted | Music strips: muted fader stays adjustable | `disabled: mix.panelsMute` makes the fader inert | Behaviour differs from the strips. | low |
| ok | Fader alignment, thumbs inside tracks | aligned | aligned in every shot (both surfaces, all sizes) | none | — |
| ok | Red M mute | red M | red M on Music strip, MV strip and drawer (`mixc-sbs-1366x768-mute.png`) | none | — |
| ok | Menu row / naming | File Edit View Media AI Tools Window Help; "Music Video" | present in every shot; "Music Video studio", "Music Video" tab | none | — |
| ok | MV panel at 150 % | inside window | x within window, dB + M/S visible | none (fixed) | — |

## UX check
| item | finding | result |
|---|---|---|
| Duplicate controls | Drawer fader and strip fader drive the same commands (`setTrack`/`setMaster` with the same coalesce keys) — two access points, one implementation. "Listening volume" is a separate, preview-only control (labelled). | PASS |
| Look-alike, different behaviour | Drawer M uses the shared `mu-toggle t-mute`, same red state and same command. Muted Video audio fader inert (L6). | PASS with L6 |
| Priority tier | Drawer = Primary (compact level + M), Full mixer = Secondary, pop-out = Advanced. | PASS |
| Labels / tooltips | Slider title "<name> volume: x dB (double-click to reset; Ctrl/Cmd-drag…)"; M title "Mute <name> (M) in the preview and export". Panel paragraphs violate the help-text rule (D5). | FAIL (D5) |
| Small window (1366x768, 150 %) | MV panel fits; pop-out cramped and names hidden (D2); Music page scrolls (L3). | FAIL (D2) |
| Keyboard / focus on drawer faders | Shared `Slider` (Strip.tsx:62-85): role=slider, tabIndex 0, arrows/Shift/Ctrl, Home/End, double-click reset to 0 dB, wheel. Verified by code read only, not exercised in the harness. | PASS (code) |
| Themes | Mirage OK; Light names low contrast (D3); HC untested (D4). | FAIL |

## Not done / follow-ups
- Fix task: `planning/queue/3554n1b1a-FIX-mixer-fader-alignment-overflow-review.md` (D1-D5). Lows L1-L6 go to queue-hold polish by that task if still present.
- SIGNOFF is the manager's.
