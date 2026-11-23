# UIREVIEW-CA-boards-fix — re-review of FIX-CA-boards-review

Agent: claude-opus
Lane: A (task header says B; run from lane A task file)
Release: 1.8.3
Date: 2026-11-22
Depends: FIX-CA-boards-review (523e8119e)
Inputs: `planning/reports/UIREVIEW-CA-boards.md` (M1–M3), `planning/reports/FIX-CA-boards-review.md`
No concept board (judged against ux-guidelines, CURRENT-RULES, the first review)

**Verdict: PASS for the FIX round (M1, M2, M3 resolved).** One carried finding (C1, pre-existing shared Documents tree/tab selection contrast, worst in High contrast) is outside this FIX's scope. Under the review-loop cap it goes to queue-hold. Proposal below; this task's Owns does not allow writing queue files.
Result: done

Independent review. No product code changed. Harness not re-run (the builder's `ALL PASS 19` is cited, not re-verified). Images Read myself this session.

## Journey status
Documents → New storyboard (empty strip) → Add shot ×3 → Move → Link to next (arrow + status) → Undo (arrow, button and status all revert) → themes → protected project with strip open → New mind map still opens the brainstorm editor. No regression vs the first review.

## Evidence Read (this session)
| Shot | What I saw |
|---|---|
| ca-boards-empty.png | Tree `Untitled storyboard · Storyboard`; Name row kind `Storyboard`; Move/Link/Remove disabled; "No shots yet. Add a shot to start the storyboard."; harness hover tooltip "Switch studio or page" overlaps the Documents header (shot artefact) |
| ca-boards-strip.png | One/Two/Three, Three selected; "Shot added."; Move later + Link to next disabled on last shot (correct) |
| ca-boards-linked.png | One/Three/Two, → between Three and Two, button **Unlink from next**, status "Selected shot is linked to the next shot." Consistent |
| ca-boards-link-undo.png | After undo: no →, button **Link to next**, no link status line. Consistent (M1 fixed) |
| ca-boards-mirage / light / hc.png | Same post-undo state in 3 themes; no stale "Linked…" line in any. Strip and cards readable in all 3 |
| ca-boards-protected.png (HC theme) | Header banner "Protected project — documents stay encrypted with the project."; lock icon by project name; strip with 3 shots open; tree shows `Untitled mind map · Mind map` and storyboard `· Storyboard` |
| ca-boards-brainstorm.png (HC) | Mind map editor ("No nodes yet…", Add node / Link next… / Remove node); tree distinguishes `· Mind map` vs `· Storyboard` |

Code spot-checks (read-only): `StoryboardBoardEditor.tsx:176-178` link line derives from `linkedToNext`; `commands.ts:225` `documents.newStoryboard` (View, needs unlocked); handler `App.tsx:2517`; listed in `menuItems.ts:92`. Not in `docs/automation/exposed-commands.json` (held from automation, per rule).

## Required confirmations
| Check | Result | Evidence |
|---|---|---|
| M1 link status follows undo | **PASS** | link-undo + 3 theme shots: no stale "Linked" text; linked shot still shows it |
| M2 empty state shown | **PASS** | ca-boards-empty.png |
| M2 protected state shown | **PASS** | ca-boards-protected.png: banner + lock + strip |
| M2 refuse/error shot | **MISSING, reasoning accepted** | see below |
| M3 tree + Name row read "Storyboard" | **PASS** | every storyboard shot; mind map still "Mind map" |
| M3 `documents.newStoryboard` in Ctrl K | **PASS (code + builder test)** | registry def + menu entry; builder ran `uiReachability.test.ts` 35/35. Not seen in a Ctrl K screenshot |

### Refuse/error shot: judgement
Accepted. Every refusing op in the board ops needs an id the UI never produces (missing card, bad permutation); the buttons that could cause one are disabled at the edges (strip.png: Move later/Link to next disabled on the last shot; empty.png: all disabled). Faking a refusal in the harness would show a state users cannot reach. `test/boardStoryboardOps.test.ts` covers the refusals, and the editor has one generic "Could not …" path. This is honest UI, not a gap.

## Difference table (element | expected | app | severity)
| # | Element | Expected | App | Severity |
|---|---|---|---|---|
| C1 | Selected document in tree + active tab chip | Readable selected item in every theme | Mirage: dark text on dim pink, low contrast (empty/strip/linked/link-undo/mirage). **HC: the active name is nearly invisible** (hc, protected, brainstorm). Light is fine (white on pink). Cause: `DocumentsWorkspace.tsx:435-436, 459-460` give the active item `kind="primary"` **and** `selected`; the selected background overrides primary fill while text keeps the primary foreground. Pre-existing Documents chrome, not storyboard code | **high in HC / medium in Mirage**, out of FIX scope → queue-hold |
| C2 | Tree row kind label | `Name · Storyboard` on one line or neatly wrapped | The "·" separator wraps alone above "Storyboard" in the 220 px tree (all shots) | low |
| C3 | Editor status vs link line | Link line visible when linked | `status \|\| linked` text: a fresh "Moved." hides the link line until the next change | low |
| C4 | Workspace status "Created storyboard." | Inside the workspace panel | Floats under the panel at x=0, outside the content padding (pre-existing) | low |
| C5 | Empty shot tooltip | Clean shot | Harness hover tooltip covers "Documents" header | low (evidence only) |
| — | L10–L13 from first review | optional | unchanged | low (manager decision: optional) |

## Usability (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| Topic | Finding | Severity |
|---|---|---|
| Honest UI | Link state, arrow, button label agree after link/undo | ok |
| Labels | Storyboard vs Mind map now distinct in tree and Name row | ok |
| Discoverability | New storyboard in the registry/menu next to its siblings | ok |
| Readability | C1: current document name unreadable in HC | high (carried) |
| Edge states | Disabled Move/Link at strip ends; empty state copy short | ok |
| Help-text rule | Only short status lines | ok |

## Standing owner rules
Menu row File Edit View Media AI Tools Window Help: PASS. "Music Video" naming: PASS. AI button: PASS. No "incognito": PASS. No fake rough-cut: PASS. Shared Button/TextField only: PASS.

## MISSING (not failures)
| Item | Reason |
|---|---|
| Refuse/error shot | Not reachable from the UI; unit-tested (accepted above) |
| Studio/Hardware/Gray/Pink, 150/200 % | Not shot in either round (low, all-themes gate L10) |
| Ctrl K screenshot | Covered by reachability test, not imaged |

## Queue-hold proposal (manager places; Owns forbids queue files)
**Id:** `FIX-documents-selected-contrast` · Model: opus · Lane: A · Size: small · Depends: UIREVIEW-CA-boards-fix
**Owns:** `src/renderer/src/components/documents/DocumentsWorkspace.tsx` (tree + tab Buttons only), harness `planning/app/checks/ca-boards.mjs`, shots `planning/app/shots/ca-boards-*`, report.
**Done when:**
1. The active tree row and active tab chip use one selection treatment (e.g. `selected` on a secondary/ghost Button, not `primary` + `selected`); text/background contrast ≥ 4.5:1 in Mirage, Light, Gray, Pink, Studio, Hardware and High contrast (all-themes gate).
2. Tree kind label stays on the name's line or wraps as one unit (C2).
3. Re-shoot in all 7 themes, Read each image, compare.
4. `test/ui/qaUi.test.ts`, `test/uiSecurity*.test.ts` pass; full `npm test` before commit (CSS/token rule 2026-11-10).
5. Review-loop cap reached for CA-boards: no further UIREVIEW round. The manager signs off from the shots.

## Manager: delete
none
