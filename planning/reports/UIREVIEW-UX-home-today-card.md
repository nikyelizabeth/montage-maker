# UIREVIEW-UX-home-today-card

Agent: claude
Result: done
Verdict: **FAIL** (2 medium, 4 low; no high)

Reviewed independently. Read: HomeV3.png, HomeV7.png, reports/fidelity/home-today-v3.png (side-by-side), shots/fixtures/home-today-card.png, home-storage-card.png, UX-home-today-card.md. No shots re-taken (existing evidence sufficient). Product code untouched.
Note: 3554h2 (Round 4) has since landed on develop; items it covers are not counted here.

## Difference table
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Today placement | strip directly under Recent projects, whole card visible at 1440x900 | below the Tools section; at 1440x900 on first load only 2 of 3 rows show (home-today-v3.png), card needs scrolling | Today is the "what next" cue but sits at/below the fold; Tools (static launchers) outrank it. Next-step obviousness suffers at 1366x768 even more | medium |
| 2 | Storage card content | stacked colour bar (media/proxies/cache/renders), one summary line ("Media 1.9 TB · proxies 410 GB…"), one primary "Clean up 298 GB safely..." button | three rows (Preview copies / Cache / Old renders) each with its own Clear button, note line, "Storage details..." button; no proportion bar, no total | Three look-alike Clear buttons + a fourth "Storage details..." action vs one safe-cleanup entry point; more clutter, no at-a-glance picture. Safety copy ("never deletes source media") is good and kept | medium |
| 3 | Disabled Clear buttons | n/a | at 0 B the Clear buttons are very low contrast (almost invisible text) | readable-but-disabled state weak; check HC/Light themes | low |
| 4 | Duplicate/look-alike entries | Library storage card + Create/Recent | "Jobs" side card + "Open Jobs" and a Jobs tool tile; "Library" side card + "Open Library" and a Library tool tile | same command reachable from two on-screen cards each (registry says duplicate on-screen controls are not fine) — pre-existing, not introduced by this task | low |
| 5 | Today row right-hand labels | text only, right aligned | same; rows are buttons, keyboard reachable | none visible; focus ring not shown in evidence | low |
| 6 | Today third row | "export 9:16 size" | "Up to date" (honest fixture) | fixture data difference, intentional (no invented states) | low |

## MISSING (with reason, not failures)
- Mode badges on recents / "Start in a mode" chips / "This week" chip / resume-bar / health badges (HomeV7 round 4): hidden until modes exist (owner), Round 4 tracked in 3554h2.
- Command search dropdown, Customize bar, Continue hero, Templates, What's new on the board: other screens' scope, not this task.
- Board has no menu row / AI button / DEV badge; app keeps them per standing owner rules (menu row, AI button) — correct.

## Standing rules check
Menu row present; "Music Video" naming used; AI button present; tokens used; no fake states; storage clear confirms and never touches source media. Priority tiers: Today = Primary, Storage = Secondary (side card) — consistent with tiers, but Storage's four buttons are heavier than a Secondary card should be.

## Fix task
planning/queue-b/3554h1a-FIX-UIREVIEW-UX-home-today-card.md (items 1–3; 4 left to the registry/dedupe pass). A new review 3554h1b must follow.
