# UIREVIEW-BRANCH-UI-fix (1.8.4) — last review round (cap)

Agent: claude-opus
Result: done
Verdict: **PASS** — every high/medium finding of UIREVIEW-BRANCH-UI (D1-D7, U1) is fixed in the real app; nothing high or medium remains. Low leftovers go to `planning/queue-hold/2100a141c-POLISH-v5-BRANCH-UI-leftovers.md` (visual polish v5). No fix task queued (review-loop cap).

Board-less screen. Judged against docs/spec/ux-guidelines.md, the Variations dialog (same family), the owner UX philosophy addendum and the CURRENT-RULES standing owner rules. I did not build this screen. No product code changed in this task.

## Evidence read (every image Read by me, 1366x768)
- mirage: branch-create, branch-switcher, branch-compare, branch-merge, branch-manager, branch-history, branch-delete, branch-file-menu
- light: branch-create, branch-switcher, branch-compare, branch-merge, branch-manager, branch-history, branch-delete, branch-file-menu
- hc: branch-create, branch-switcher, branch-compare, branch-merge, branch-manager, branch-history, branch-delete, branch-file-menu
- studio, hardware, gray, pink: branch-merge and branch-manager (8 images)
- Total 32 images, all `planning/app/shots/branch-<view>-<theme>-1366x768.png`.
- `planning/app/shots/branch-ui-1366x768.json` (builder run 2026-11-23T04:25Z: 30/30 checks pass, 56 shots).
- Help: `docs/help/video/branches.md`, its 5 images exist in `docs/help/video/images/branches-{create,switcher,compare,merge,manager}.png`, link in `docs/help/README.md:5`.
- Code read for one visual question only: `src/renderer/src/components/BranchesDialog.css` (list overflow, see L1).
- No new harness shot taken (all 56 present).

## Finding table (first review id | expected | app now | resolved | severity now)
| id | expected | app now (what I saw) | resolved | severity |
| --- | --- | --- | --- | --- |
| D1 | help page + real shots + tutorial (HD-1/2) | `video/branches.md`: what a branch is, 6-step tutorial (new, switch, compare, merge with Keep mine/Take theirs, undo), list actions, delete rules, limits; 5 real harness images; README link. Terms match the UI (Branches…, Next branch, "Branch main ▾", Merge N selected) | yes | - |
| D2 | branch picker distinct from actions | compare + merge: "Alt cut" is a radio (ring + dot), not a filled button, in every theme read; harness "picker is a radio group" pass | yes | - |
| D3 | tip closed on open, description visible | merge (7 themes) + compare (3): no popover; "Changes in Alt cut since it started, to bring into main." fully visible; focus on the radio (harness detail `pop:false, focus: ui-radio`) | yes | - |
| D4 | conflict choice state readable | "Keep mine ○ / Take theirs ◉" radios, Take theirs checked; harness "starts unchosen" + "Take theirs is checked" pass; Merge button reads "Merge 2 selected" | yes | - |
| D5 | own Compare tip + truthful action | compare footer: Back · Show this branch · Merge…; harness "tip is about Comparing" pass | yes | - |
| D6 | rename field tied to the branch | manager: label `Rename "Alt cut"`, field + Rename button (disabled until changed) in one row | yes | - |
| D7 | shots of every view x 7 themes | 56 shots in the JSON; the 32 I read are all present and correct | yes | - |
| D8 | long merge list | still only a 2-item list shot; `.branch-items` max-height 18rem + scroll in CSS | no | low (queue-hold) |
| D9 | visible reason for every disabled Delete | harness "delete is disabled for the branch being viewed, with a visible reason" pass; no shot shows that state (manager shots have Alt cut selected and not viewed, so Delete is enabled) | yes (by check) | low: evidence-only gap (queue-hold) |
| U1 | File > Branches 5 entries | file-menu (mirage/light/hc): Branches…, New branch…, Next branch, Compare branches…, Merge branch… | yes | - |
| U2 | "branch" cue on the switcher | "Branch main ▾" with muted "Branch" in all shots; menu: ✓ main, Alt cut, divider, Branches… | yes | - |
| U3 | Delete apart from safe actions | safe row Show this branch · Compare… · Merge…; Rename group; divider; "Delete branch…" danger outline | yes | - |
| U4 | primary footer button (none) | Close primary, New branch… / History secondary — same pattern as Variations | n/a | none |
| U5 | keyboard | focus lands on radio (compare/merge), name field (create), Cancel (delete confirm, visible ring in all 3 themes read); no full Tab walk | partly | low (queue-hold) |

## New observations in this round (all low)
| id | where | observation | severity |
| --- | --- | --- | --- |
| L1 | manager, all 7 themes | The first row ("main · Showing") shows only a pink line under it. `.branch-list` has `overflow: auto` with no padding (`BranchesDialog.css:2-8`), so the focus ring of the focused first row is clipped to its bottom edge; next to the pink "selected" fill on Alt cut it reads as a second, unexplained marker. Fix idea: small inner padding on `.branch-list`. | low |
| L2 | merge + compare conflict row | Conflict sentence "Changed in the master and in this variation" (shared Variations `CONFLICT_TEXT`). For branches the UI and help say "main"/"branch", never "master"/"variation". Manager decision: record as low. Suggest a branch-specific line, e.g. "Changed in main and in Alt cut". | low |
| L3 | manager | The "Merged 2 changes from Alt cut." Notice is inset ~12 px on both sides relative to the list rows and buttons below it (alignment only). | low |
| L4 | file-menu, 3 themes | While the Branches submenu is open, the highlight sits on "Home" (first item), not on "Branches". Likely the harness opening the submenu by hover while keyboard focus stays on the first item; check whether real hover/keyboard does the same. | low |
| L5 | light theme | Timeline body and track headers stay dark in the light theme (app-wide, not part of the branch UI; noted, not counted). | out of scope |

## Usability table
| aspect | result |
| --- | --- |
| Duplicate controls | none on screen: one switcher (studio bar), one manager; File > Branches is an access point to the same commands (5 entries); Rename/Delete/Resolve only in Ctrl K + dialog |
| Look-alike buttons | fixed: selections are radios/checkboxes, actions are buttons; Delete uses the danger style and sits below a divider; one primary per footer (Create / Merge… / Merge N selected / Close) |
| Priority tiers | Primary: switcher chip. Secondary: manager actions. Advanced: compare/merge. Rare: rename/delete/history. Matches the philosophy addendum |
| Labels | clear and consistent with help ("Show this branch", "Branch main", "Merge 2 selected", "Up to 16 branches"); only L2 uses Variations terms |
| Keyboard / focus | initial focus sensible in every view; Escape closes (first review, code); focus ring clipped on the first list row (L1); no Tab walk (U5) |
| Owner standing rules | menu row present in all shots; studio pill stays the only page selector (left); help behind "?" only; dialogs centred inside the work area; no raw colours seen; all 7 themes readable in merge/manager |
| 1366x768 | every dialog fits with margin; no clipping or scroll needed for the shown content |
| Help page (HD-1/2) | present, truthful (states no side-by-side playback, 16-branch limit, what cannot merge, one undo step, media never copied) |

## Leftovers
`planning/queue-hold/2100a141c-POLISH-v5-BRANCH-UI-leftovers.md`: D8, D9 shot, U5 Tab walk, L1-L4. All low; none blocks release or SIGNOFF.

## Notes for the manager
- SIGNOFF line for BRANCH-UI can be written (manager only).
- `planning/queue-hold/2100b21b-UIREVIEW-BRANCH-UI-fix-waiting.md` is superseded by this review (manager deletes it, per task).
- Dirty on entry (not mine, not committed): docs/HEALTH.md, planning/AGENT-PROMPT.md, planning/app/checks/* (several), planning/app/shots/* (non-branch), and others from `git status`. Committed with this report: CODEX-TASK.md (runner promotion + my STATE/Status), CODEX-LOG.md (previous task's line + mine), CODEX-REPORT.md.

## Tests
None run: review-only task, no code changed (task says "Never change product code"). Evidence is the builder's harness JSON (30/30) and the 32 images listed above.
