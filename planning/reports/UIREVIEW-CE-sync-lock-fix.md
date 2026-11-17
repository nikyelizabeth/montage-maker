# UIREVIEW-CE-sync-lock-fix

Agent: claude-opus
Lane: A
Verdict: **PASS** (0 blocking, 0 major/medium, 3 low → queue-hold)
Result: done

Second and last review round (review-loop cap). Inputs: findings in planning/reports/UIREVIEW-CE-sync-lock.md, fix report planning/reports/FIX-CE-sync-lock-review.md (lane B, merged in c74f59978).

Shots Read (all five): `planning/app/shots/lane-lock-headers-{mirage,light,hc}-1366x768.png`, `lane-lock-refusal-1366x768.png`, `lane-lock-ctrlk-1366x768.png`. No mockup board exists; judged against the first-round findings, ux-guidelines and CURRENT-RULES §6. No commands run (review only, no code changed).

## Status of the first-round findings

| # | First-round finding (sev) | Seen in the fix shots | Status |
|---|---|---|---|
| 1 | Lane "L"/"Y" chips look like toolbar S M L; "Y" cryptic (medium) | Main and Music headers show a padlock and a chain icon chip; toolbar S M L stays letters. Distinct in Mirage, Light and HC. Ctrl K command reads "Sync lock" (Timeline) and help article "Lane lock and sync lock" | **Resolved** |
| 2 | Locked lane not visible on the lane (medium) | Locked Main: accent-tinted header (clear in Light and Mirage, visible in HC) plus a small padlock glyph before "Main"; both chips lit. Clip bodies are dimmed/hatched in code (`drawTimelineRowClipBars`, TimelineView.tsx:4065-4075) but the thumbnails drawn over them stay full colour, so the hatch only shows as slivers at clip gaps | **Resolved** (tint + glyph meet the "glyph, dim/hatch or tint" bar); clip dimming under thumbnails → L1 |
| 3 | Chips ~12 px, inactive ink too dim (low) | Chips now ~18 px; inactive padlock/chain on the Music row legible in all three themes | Resolved |
| 4 | Titles/Captions have no chips (low) | Still none; fix report records the decision (lock/sync lock apply to video panel lanes and the Music row only) and the help page documents it | Accepted (documented decision) |
| 5 | Missing evidence: refusal, Ctrl K, focus, 150 % (low) | Refusal shot: status pill "PANEL 1 IS LOCKED. UNLOCK IT FIRST." after Lift; Ctrl K shot shows the command; harness output `hasLock:true, hasSync:true`. Keyboard focus ring and 150 % scale still not shot | Mostly resolved; remainder → L3 |

## New / remaining findings (all low)

| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| L1 | Clips on a locked video lane | Clips read as locked (dimmed or hatched) | Thumbnails cover the dimmed+hatched clip body; clips look the same as unlocked ones | Lane state carried by header only | low |
| L2 | Refusal wording | Message names the lane the user sees | Header says "Main", refusal says "Panel 1 is locked" | Name mismatch; status pill is upper-case | low |
| L3 | Evidence | Focus ring on the lock chips; 150 % scale | Not shot | Unverified | low |

Themes: Mirage, Light, HC all readable; HC lit vs unlit chip differs by fill plus icon, acceptable. Menu row present in every shot, brand mark/wordmark intact, no regressions seen in the library, preview, properties or status bar.

## Follow-ups
- planning/queue-hold/3799a061c-FIX-CE-sync-lock-polish.md (L1–L3, one combined task, held under the review-loop cap).

## Manager: delete
None.
