# UIREVIEW — FIX-UX-export-normal-and-advanced-review (3511c1b, second and last review)

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **PASS** — the 5 medium findings of the first review are fixed; no high, no medium left; no Protected-tier deviation. Remaining low items go to planning/queue-hold/3511c1c-POLISH-export-normal-and-advanced.md (review-loop cap: no fix task queued).

## Journey status
Export journeys (Video, Music Video, Music mix) unchanged in behaviour (layout-only fix round per the builder report; same entry points and requests). No journey regression seen in the shots.

## Read (images opened by this reviewer)
- Side-by-sides (board left, app right): planning/reports/fidelity/export-normal-video-1920.png, export-advanced-video-1920.png, export-normal-music-1920.png, export-advanced-music-1920.png, export-normal-combined-1920.png (contain the board renders of 01-normal / 02-advanced).
- App shots: ux-export-video-normal-mirage-1366x768, ux-export-video-advanced-hc-1366x768, ux-export-music-normal-light-1366x768, ux-export-combined-normal-pink-1366x768, ux-export-music-advanced-hardware-1366x768, ux-export-video-advanced-gray-1920x1080, ux-export-music-normal-studio-1920x1080 (planning/app/shots/).
- Themes seen: Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (all 7, at least one shot each). Sizes: 1366x768 and 1920x1080.
- No new shots taken; the builder's 84-shot set covered everything needed.

## Previous medium findings (checkpoint 1)
| # | Finding | Evidence | Result |
|---|---|---|---|
| a | Normal/Advanced switch must not move | Video 1920 side-by-sides: switch at the same display y≈111 in Normal and Advanced; Music 1920 y≈171 both views; 1366 shots: Video/Music Video switch y≈68, Music y≈100 in both views. Harness (builder) measured window coordinates: Video 1366 [1000,49], 1920 [1334,147]; Music 1366 [887,81], 1920 [1164,237], same in both views. Close X and "?" also stay put. | **fixed** |
| b | Summary line carries ≈ size · time | "MP4 · H.264 + AAC · 1920×1080 · 30 fps · ≈ 1.2 MB · up to 3 s · graphics card" (Video, Music Video, all themes read) | **fixed** (Video, Music Video). Music: no estimate service, recorded decision, not faked |
| c | Estimate is one footer line with "Estimate details" | footer left: "≈ 1.2 MB · up to 3 s · 50.9 GB free ▸ Estimate details" in both views; Video Normal 1366 fits without a body scrollbar | **fixed** |
| d | Advanced Video starts with nav + pane, no Quick choice | Advanced: nav (Format and encoder … Presets) + Format and encoder pane directly under the header; "Before you export" below the nav; no YouTube/Phone/TV row | **fixed** |
| e | Music footer Cancel left of primary | Music Normal and Advanced: "Cancel · Choose file and render…" with the primary rightmost, same order as Video "Cancel · Export" | **fixed** |

## Standing owner rules
| Rule | Result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) | visible above the dialog in every shot, all sizes |
| "Music Video" naming | studio pill "Music Video studio", tab "Music Video"; window title "Export video" (manager decision) |
| Estimate chip before Export in studio bar | Video "Est. export: up to 3 s"; Music "Est. mix: about 1 s" at 1920, shortened to "~1 s" at 1366 |
| Honest UI | not-built controls not rendered; Music shows no fake estimate; "Same as last time" shown disabled when there is no previous export |
| Tokens / shared components | ChoiceCards, SegmentedControl, Select, Button; selected states use accent tokens in every theme |
| All themes | 7/7 read: text readable, selected card and segmented state visible (HC pink border on black, Light pink on pale), focus ring on Music primary visible (Light, Studio, Hardware) |
| Taskbar-safe | dialog inside the window at 1366x768 with footer always visible |

## Board vs app
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Switch position | same place both views | same place both views, all windows/sizes | none | — |
| Summary line | … · ≈ MB · about time · encoder | … · ≈ 1.2 MB · up to 3 s · graphics card | wording "up to" vs "about" (honest upper bound) | — |
| Footer | one estimate line + Add to queue + Export | estimate line + Estimate details + Cancel + Export | Add to queue absent (manager decision 1) | low (decided) |
| Title | "Export · <project>" | "Export video" / "Mix as audio file" | manager decision | low (decided) |
| Video goal cards | 5 in a row | 5 in a row | match | — |
| Music Video goal cards | 8 in 2×4 | 8 in 2×4 | match | — |
| Where / Size / Quality | yes | yes | match | — |
| Save to | path field + Change… | folder text + Change… | full file name not shown (folder only) | low |
| What to export | Whole / Range / Parts | Whole / Part / Each panel | existing scopes | — |
| Before you export (Normal) | bordered box with checks | heading + "No problems found." without box | lighter styling | low |
| Close X | in header row right of "?" | small X in the top-right corner above the row | position | low (carried) |
| Advanced Format and encoder | 3×2 selects | radio list with descriptions + Quality select | controls moved, not re-skinned | low (carried) |
| Advanced "Before you export" | not on board | under the nav in the left column | Flexible-tier placement, keeps checks visible | — |
| Music Normal | Same as last time / My presets, Save to, What to export, checks | absent (file chosen on render) | recorded, no data source | low (carried) |
| Music estimate | "≈ 48 MB · about 20 s · 61 GB free" | mix summary "WAV 24-bit · whole song" | MISSING: no audio estimate service (not faked) | low (recorded) |
| Music Advanced | nav + tech summary | one pane with headed groups, no tech summary | manager decision + missing summary | low (carried) |
| Music window height | compact | fixed 640 px; ~250 px empty below the summary in Normal (1366 and 1920) | wasted space, cost of the fixed height | low |

## UX check (owner philosophy)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | Quick choice gone; goal cards + Where are the only goal pickers | ok |
| Look-alike buttons, different behaviour | Video "Export" vs Music "Choose file and render…": same position now; label differs honestly (a file dialog opens) | ok |
| Priority tier | estimate one line (Primary), breakdown behind Estimate details (Secondary) | ok |
| Unclear labels | "up to 3 s" fine; Music chip "~1 s" at 1366 drops the "Est. mix" label (studio bar, not this window) | low |
| Registry / Ctrl K | entry commands unchanged (file.export, music.exportWav) | ok |
| Next step obvious | primary rightmost in every window | ok |
| Clutter vs wasted space | Video Advanced 1920 and Music windows: large empty body area under the content | low |
| 1366x768 usability | Video Normal fits without scrolling, footer visible, switch reachable | ok |
| Keyboard / focus | focus ring visible on Music primary; not walked by keyboard in this review | low (not verified) |
| View switch same place | yes | ok |

## MISSING items (with reason)
- Music size/time estimate: audio engine has no estimate service; footer shows the mix summary instead (builder decision, honest).
- Add to queue: manager decision 1 (Export already queues).
- Captions / Metadata sections in Video Advanced: not built, not rendered (spec note d).

## Follow-up
- planning/queue-hold/3511c1c-POLISH-export-normal-and-advanced.md (low items only, visual polish v5). No fix task (review-loop cap). No release concern.
