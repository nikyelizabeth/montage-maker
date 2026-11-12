# SIGNOFF — Export Normal + Advanced (3511b)

**Boards:** `planning/mockups/export-normal-advanced/01-normal.html`, `02-advanced.html` · **Spec:** `planning/design/EXPORT-DIALOG.md`

## Acceptance checklist

| # | Criterion | Board | Pass? |
|---|---|---|---|
| 1 | One window; Normal / Advanced switch in the same header place in both views | 01, 02 | |
| 2 | Goal cards per studio: Video 5 (+ Audio only reason line), Music 3, Music Video 8 | 01 | |
| 3 | Same as last time + My presets quick picks | 01 | |
| 4 | Where / Size (Length in Music) / Quality, Size defaults to "Same as project" | 01 | |
| 5 | Summary: format · size · fps · estimate · encoder place + "Tested on this PC" + Why this? popover (no paragraph text) | 01 (variant Why) | |
| 6 | Unverified goal removed with one-line reason + re-test link; "Checking this PC…" while testing | 01 (variants) | |
| 7 | Custom settings chip + Reset to recommended, true summary of custom settings | 01 (variant Custom) | |
| 8 | Save to, What to export, Before you export (existing checks) + Add to queue / Export | 01 | |
| 9 | Advanced: 10 sections (Music 5); every control maps to an existing field; not-built ones hidden | 02 | |
| 10 | Technical summary read-only, no command editing | 02 (variant) | |
| 11 | All 7 themes readable; selected card + focus ring visible (HC too); 1280 and 1920 fit | 01, 02 | |

## Manager SIGNOFF

| Field | Value |
|---|---|
| Verdict | PASS-with-notes |
| Date | 2026-11-11 00:45 |
| Reviewer | Manager (Claude), boards rendered in Chrome: Normal Video/Mirage, Music Video/High contrast, Music/Light "Nothing verified", Advanced Video/Mirage |
| Notes | Criteria 1-4, 8-11 pass on the boards reviewed. Build must also fix: (a) Music "Nothing verified for a goal" variant shows no removed goal + one-line reason (criterion 6) — show it in every studio; (b) Music footer says "WAV 24-bit" while the summary says "32-bit float" — footer and summary must come from the same settings; (c) at 1280x800 with 8 Music Video cards the dialog reaches the studio top bar — keep a top/bottom margin and let the body scroll; (d) dashed "not built" controls stay hidden in the app (never shown disabled). |

**Agent:** claude-opus — boards + spec + exportGoals.ts delivered 2026-11-10; awaiting manager.
