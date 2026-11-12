# UIREVIEW-UX-undo-in-studio-bars

Agent: claude
Result: done
Verdict: **PASS** (low polish items only; no fix task queued)

Reviewed independently. I Read all 16 evidence PNGs in `planning/app/shots/ux-undo-in-studio-bars/` (all 1366x768) and the builder report. No product code changed.

## Difference table
| element | intent (audit F9) | app | difference | severity |
|---|---|---|---|---|
| Video Quick bar | Primary Undo/Redo beside project name | Present right of `f9-undo-bars • Saved` | none | - |
| Video Advanced bar | same | Present, same position | none | - |
| Music bar | same | Present beside `Saved` | none | - |
| Music Video bar | same | Present beside `Saved`, before transport | none (cluster is tight next to transport at 1366 but not clipped) | - |
| Library / Browser / Jobs / Split / Convert bars | absent (non-editing) | Absent on all five; bar is name + Saved only | none | - |
| Menu row, Music Video naming, AI button | standing owner rules | Menu row File..Help on every shot; tab reads "Music Video"; AI gradient button present | none | - |
| Themes (Mirage, Studio, Hardware, Light, Gray, Pink, HC) on Video Advanced | readable undo cluster | Visible in all 7; disabled (empty history) icons are dim, lowest contrast in Light and Gray but still discernible and correctly look disabled | disabled-state contrast is low in Light/Gray | low |
| Registry honesty | one command = one registry impl | Clicks use `runCommand('edit.undo'/'edit.redo')`; defs in `src/shared/commands.ts:116-117`. `src/shared/commandOrganisation.ts:345-346` still describes the studio-bar surface as `where: 'Quick / page bar'`, which is stale now that Undo is on every studio bar and removed from page bars | stale metadata text only, no behaviour effect | low |
| Small window / scales | 1366 readable | 1366 only shot; no clipping or overlap seen. 1024 and 150% not shot | evidence gap | low |

## MISSING
- Shots at 1024 width and 125/150% scale: not in evidence; the shared qa:ui matrix covers these separately.

## Deferred low items (not queued; review-loop cap)
1. Update `commandOrganisation.ts` surface text from `Quick / page bar` to studio bars.
2. Check disabled Undo/Redo contrast in Light and Gray themes in the next theme-polish pass.

## Follow-ups
None. The manager writes the SIGNOFF line.
