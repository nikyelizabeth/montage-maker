# UIREVIEW-R14-beats-overlay-import (Release 1.6.16, lane A)
Agent: claude-opus
Result: done (review complete) — Verdict: **FAIL** (1 high, 3 medium) — fix task queued: planning/queue/0200a1b1a-FIX-R14-beats-overlay-import-review.md, a new review follows it.

Screen: Music Studio > piano roll More > Sampler > Sample library > picked sample > Detect tempo panel > beat / bar / onset strip (`src/renderer/src/components/music/BeatOverlay.tsx`, styles.css 1173-1180). No board exists; reviewed against docs/spec/ux-guidelines.md, the shared component library and the UX philosophy addendum. Independent reviewer (did not build it).

## Evidence
- Re-shot: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs` -> `12/12 passed` (bpm 120.03, overlay `{"beats":16,"bars":4}`, click adds one beat 16->17, two undos -> 16, Halve 60.02, Reset 120.03). Scroll log: `piano-more-body h 689 scrollTop 0 -> 266`.
- Shots read: planning/app/shots/music-beat-overlay-mirage.png (fresh), planning/app/shots/music-analysis-corrected-light.png (fresh, Light, after Halve; strip partly visible).
- Other themes NOT shot: the only way to pick a theme is `MM_CHECK_THEME=<t>` in front of the hw.ps1 call, and that command form is refused in this unattended session (hw.ps1 has no theme argument). HC, Gray, Studio, Hardware, Pink and 125/150/200 % scale are therefore **untested**; the fix task carries them (theme taken from a check argument).
- Code read: BeatOverlay.tsx, styles.css beat-* rules, test/musicAnalysisPanel.test.tsx 140-190.

## Difference table
| element | expected | app | difference | severity |
| --- | --- | --- | --- | --- |
| Selecting a beat with the mouse | a click selects the beat (Set bar start here / Delete beat enable) | `onPointerDown` does `setSel(i)`, React re-renders, then `onClick` runs `setSel(selected === i ? null : i)` with `selected === i` -> deselects. A real mouse click on an unselected beat ends **unselected**; the same after every drag. Only keyboard / `el.click()` (harness, unit test lines 174/178) selects. Unit test and harness never send pointerdown+click together, so they pass. Found by code reading, not reproduced with real mouse input (harness dispatches `click()` only). | the two action buttons are unreachable by mouse: the main edit path of the feature is broken | **high** |
| Strip in the popover | whole strip visible | Mirage and Light: only the top ~30 px of the 48 px strip is visible at the popover's bottom edge even after the popover scrolled 266 px; onset ticks (lower 30 %) are cut off entirely, so onsets cannot be judged in any shot | popover body ends at the strip; overlay is the last element in a 689 px scroll area and the check's scroll leaves it at the bottom edge | medium |
| Horizontal overflow of the popover | no horizontal scrollbar in a narrow popover (ux-guidelines: no clipped content) | horizontal scrollbar at the popover bottom; waveform and strip run to the right edge (sample row "name · 8.0 s 120 BPM Key: C major ☆" is wider than the popover) | strip's right end is clipped / needs sideways scrolling | medium |
| Beat density / hit targets | beats usable on real songs | 7 px buttons on a strip as wide as the popover with no zoom: 16 beats in 8 s are ~30 px apart (ok), but a 3-min song at 120 bpm is ~360 beats in ~480 px (~1.3 px apart): buttons overlap, clicks hit the wrong beat, the strip turns into a solid block | no zoom / scroll for the strip | medium |
| Onsets vs beats vs bar starts | three distinguishable line types | beats and onsets both `--muted` (onsets 0.7 opacity, 30 % height from bottom; beats from 20 % to bottom); they differ only by height. Bar starts `--accent` 2 px full height; selected `--accent-2` 3 px. Mirage: selected (pink) vs bar start look-alike depends on theme accents | onset vs beat distinction is height only; not verifiable in shots because the lower edge is clipped | low |
| Selection after grid changes | selection cleared when the beat list changes | selection is an index; after Halve / Undo / Reset the same index points at a different beat; Light shot after Halve shows "Set bar start here" + "Delete beat" enabled with no visibly selected beat | stale selection can delete / re-bar a beat the user did not pick | low (medium once the high is fixed, since mouse selection will then be common) |
| Focus ring on 7 px beat | visible on every line | `outline 2px --accent-2, offset 1px`; strip has `overflow: hidden`, bar-start buttons have `top: 0`, so the top of the ring is clipped; ring otherwise visible | partial clip | low |
| Corrected chip | consistent with tempo chip | "corrected" Badge accent; tempo row uses the same word in a chip: consistent | none | — |
| Shared components | Button / Select / Badge | all shared (`Button kind="ghost"`, `Select`, `Badge`); no raw controls or colours | none | — |

## Usability table
| check | finding | severity |
| --- | --- | --- |
| Duplicate controls | "Undo beat edit" (panel) + `library.beatsUndo` (Ctrl K, Tools) = one implementation, two access points: ok. Ctrl+Z does not undo beat edits (library correction, not project state); acceptable, but the button title should say so. | low |
| Look-alike buttons | "Set bar start here", "Delete beat", "Undo beat edit" look like the panel's Analyse / Halve / Set tempo row; no visual grouping marks them as the strip's tools | low |
| Priority tier | beat editing is Advanced and sits at the bottom of Sample library inside More ▾: right tier, but it is last in a long popover and cut off (see above) | medium (covered by the strip row) |
| Labels | "Snap" ok (dropdown values clear). "Beats per bar" ok. "Set bar start here": "here" is ambiguous (it acts on the selected beat, not a click position) -> "Make bar start". "Delete beat" ok. | low |
| Registry access | `library.beatsUndo` is in Ctrl K (builder harness + unit test line 185 `runCommandAct('library.beatsUndo')`) | ok |
| Next step obvious | with nothing selected the two buttons are disabled and nothing says "pick a beat"; the strip aria-label explains click/drag but only to screen readers; no "?" popover | low |
| Clutter in the narrow popover | two toolbar rows + strip in a ~540 px popover, plus horizontal overflow | medium (covered above) |
| Keyboard | beats are real buttons: Tab reaches each (16+ tab stops; 400 max), Delete/Backspace removes, Enter sets bar start, Space toggles selection. No keyboard way to add a beat or move one (arrow keys). Many tab stops before the next control. | low |
| Themes / scales | Mirage + Light seen (readable, tokens only). HC, Gray, Studio, Hardware, Pink, 125/150/200 % untested here (see Evidence). | untested |

## Verdict
FAIL: one high (mouse selection toggles off) and three medium (strip clipped at the popover edge, horizontal overflow, unusable density on real-length files without zoom). Fix task: planning/queue/0200a1b1a-FIX-R14-beats-overlay-import-review.md (Model opus). Review-loop cap: this is the one UIREVIEW + one fix round; differences left after the fix go to queue-hold.

## Deviations
- Codex decision: the fix task's Owns adds `planning/app/checks/claude-music-analysis-panel.mjs` (beyond the Owns listed in this task's checkpoint 3) because its done-when needs a theme argument, a real pointerdown+click selection check and a strip-fully-visible scroll; the check is otherwise not editable by anyone.
- Working tree was dirty on entry (planning shots, queue deletions, Testing/, vendor/ffmpeg-public-safe/, native/audio-service/src/PluginHost.cpp.tail.txt, planning/design/UX-ORGANISATION-MAP.md, reports/FLAKY-CANDIDATES.md, reports/UI-FEATURE-INVENTORY.md): not committed by this task. The re-run check rewrote music-* shots that were already dirty; not committed.
