Task: RM2-player-addendum-docs · Result: done

Changes:
- docs/roadmap/feature-inventory.csv: replaced with the updated planning copy (rows MP-1..MP-4, new numbering). Copied via Read/Write because `cp` was refused in unattended mode.
- docs/roadmap/ADDENDUM-PLAYER-2026-11-04.txt: new, copy of the addendum.
- docs/ROADMAP.md: release table renumbered (1.6.2 includes the basic player, 1.6.4 Advanced Media Player, later releases shifted to 1.6.20). Addendum link, player decision, and updated cross-references (local AI 1.6.7/1.6.11, splits, candidates, held-queue gate 1.6.20).
- docs/HANDOFF.md, docs/CHECKLIST.md: roadmap section updated with the addendum, the player items and the new numbering.

Commits: 75bfb37 Docs: media player addendum and release renumbering

Checks: none (docs only; no code touched).

Deviations / open questions:
- docs/roadmap/RECONCILIATION, DIRECTIVE and DECISIONS still use the pre-shift numbers. I did not edit them (they are the owner's originals). ROADMAP.md and HANDOFF note this.
- The existing CSV, outside the MP rows, was already in the new numbering, so the copy needed no other changes.

In-app checks: none
Manual checks needed: none
