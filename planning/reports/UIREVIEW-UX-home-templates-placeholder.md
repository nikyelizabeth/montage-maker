# UIREVIEW-UX-home-templates-placeholder

Agent: claude
Result: done
Verdict: **PASS**

Reviewed independently of the builder (cursor, ce09cb28). I Read every evidence PNG in `planning/app/shots/ux-home-templates-placeholder/` (home + home-return at 1366 and 1920; seven themes at 1366: mirage, studio, hardware, light, gray, pink, hc) plus the pre-change `planning/app/shots/qa-ui/home-mirage-1366x768@100.png`. No new shots were needed.

## Difference table (audit F18 intent vs app)
| element | intent | app | difference | severity |
|---|---|---|---|---|
| Templates card ("not built yet (planned)") | absent until templates exist | absent in all 11 shots, all 7 themes | none (pre-change shot had it) | none |
| Jobs / What's new / Library cards | unchanged | present, same copy, each with a working button | none | none |
| Sidebar layout after removal | no hole or odd gap | three cards stack evenly, MONTAGE MIRAGE wordmark below | none | none |
| Create row (Music / Music Video / Video / Open project) | the start path | present and unchanged | none | none |
| Empty-state recent projects | still leads to New project / Open | "New project" + "Open..." present | none | none |
| Home after returning from Library | same as first load | identical, no Templates | none | none |
| 1920x1080 | sidebar still fits | fits, cards aligned right | none | none |
| Menu row | stays on every app screen | File Edit View Media AI Tools Window Help present in all shots | none | none |
| Every-theme readability | readable text, visible borders and focus | Mirage, Studio, Hardware, Light, Gray, Pink and HC all legible; cards, buttons and Home tab focus ring visible | none | none |
| Honest UI (no control that does nothing) | no dead placeholder | none left on the sidebar | none | none |

## Notes (low, pre-existing, outside F18; no fix task)
- Gray and Pink themes render the clock digits in dim pink with lowish contrast. It is not part of this change; the all-themes gate covers it in release QA.
- "Jobs" appears three times on Home (nav tab, sidebar card, Tools tile). This is an existing duplication, not introduced here; the owner's one-command-one-implementation rule allows several access points.

## MISSING
Nothing missing for this review. The builder refreshed only the smoke home baselines (mirage and light at 1366x768@100); the remaining home baselines belong to release QA, as the builder noted.

## Decision
No high or medium differences, so no fix task and no follow-up review were queued. Status set to done; the manager writes the SIGNOFF line.
