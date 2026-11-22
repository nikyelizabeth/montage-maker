# UIREVIEW-IMG-sync-edits

Agent: Claude
Release: 1.7.2
Verdict: **PASS** (0 critical, 0 high, 2 medium, 3 low)
Result: done

Evidence read: `planning/app/shots/image-sync-edits-mirage-1366x768.png` (the only harness shot), `src/renderer/src/components/image/ImageWorkspace.tsx` (copy/sync handlers and dialog), `planning/reports/IMG-sync-edits.md`. No approved board exists for Image Studio sync; review is on usability and design intent. I did not re-run the harness (read-only task).

## Acceptance checks
| Check | Result |
|---|---|
| Checklist clear | Code: one checkbox per present group, label plus hint, preselected. Not shown in any shot (see M1). |
| Batch progress visible | Dialog and note both say progress/cancel are in Jobs; no in-studio progress. Acceptable (single existing Jobs path). |
| Cancel safe | Dialog Cancel only closes it; running batch cancel lives in Jobs; originals untouched. OK. |
| No overwrite-original wording | None found. "Originals stay untouched" and "Originals were not changed" are used. OK. |

## Differences (usability table)
| # | Element | Observed | Severity |
|---|---|---|---|
| M1 | Evidence | The only shot is the EMPTY checklist state ("source has no edits"). The populated checklist (Turn/Crop/Adjust/Filter), the picker step and the "Synced edits to N pictures" note were never shot, so the central affordance is unverified visually. | medium |
| M2 | Copy settings | Enabled and says "Settings copied" even when the stack is empty (shot shows exactly this), then Sync opens a dead-end dialog. Should disable Copy (or say "Nothing to copy") when no edits exist. | medium |
| L1 | Error placement | `runSync` sets "Choose at least one other picture" while the dialog stays open (`ImageWorkspace.tsx:160-163`); the error renders in the page behind the overlay and may go unseen. | low |
| L2 | Toolbar 1366x768 | "Remove camera and location data" label runs right up to the "?" button; row is crowded. | low |
| L3 | Picker wait | No busy label between "Choose pictures…" and the native picker. | low |

Duplicate/look-alike controls: none. Dialog uses shared `Dialog`/`Checkbox`/`Button`. Priority tiers fine (Copy/Sync secondary to Export).

## Follow-up
Medium findings: FIX task drafted at `planning/replan/proposed-tasks/1.7.2-next/1400b23a-FIX-IMG-sync-edits-review.md` (manager places). Per review-loop cap, one fix round only; a follow-up review is optional.
