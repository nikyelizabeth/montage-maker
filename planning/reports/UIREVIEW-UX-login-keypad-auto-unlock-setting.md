# UIREVIEW-UX-login-keypad-auto-unlock-setting

Agent: claude-opus
Result: done
Verdict: **FAIL (2 medium, 3 low)** — behaviour is honest and the keypad did not regress; the new settings row breaks two written design-system rules. One fix task queued: `planning/queue/3495b1c1a-FIX-UX-login-keypad-auto-unlock-setting-review.md`.

Journey status: unlock journey (lock screen PIN + in-session lock + picker + username form) complete, no regression: in-app check **RESULT: all 32 passed** (28 builder checks unchanged + 4 new Security-tab checks).

## What I did
- Extended `planning/app/checks/ux-login-keypad.mjs` (shots only, no product code): after the ON/OFF runs it answers the throw-away profile's first-run name prompt, opens Settings › Security (`mm-open-security` event → Lock tab), unlocks the gated settings with the PIN, scrolls to the switch and shoots it in Mirage, Light and High contrast at 1366x768; in Mirage it clicks the switch OFF (shot) and back ON and reads the saved option.
- `npm run build` ok; `node planning/app/checks/ux-login-keypad.mjs` → `RESULT: all 32 passed`. New lines (verbatim):
  - `PASS Security › Lock (mirage): one "PIN keypad" switch, ON by default, inside the dialog {"found":true,"text":"Unlock automatically when the PIN is complete",...,"role":"switch","checked":"true","inside":true,"headings":["Auto-lock","PIN keypad"],"switches":1}`
  - `PASS Security › Lock: clicking the switch saves OFF, clicking again saves ON {"off":false,"on":true}`
  - `PASS Security › Lock (light): ...` / `PASS Security › Lock (hc): ...` (same values)
- First run of my extension: the profile's "What should we call you?" prompt covered the dialog (harness artifact, fresh profile) → script answers it first; re-run, re-shot, re-read.

## Shots read (all Read as images)
New: `planning/app/shots/ux-login-keypad-security-lock-switch-mirage-1366.png`, `-off-mirage-1366.png`, `-light-1366.png`, `-hc-1366.png`.
Builder's: `ux-login-keypad-auto-on-3digits-mirage-1366.png` (3 dots filled, ✓ shown), `ux-login-keypad-auto-off-full-mirage-1366.png` (4 dots filled, ✓ shown, still locked), `ux-login-keypad-pad-light-1366.png`, `ux-login-keypad-pad-hc-1366.png`. Board: `planning/designs/concept/Login.png`.

## Difference table
| # | Element | Target | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Lock tab on/off controls | design-system README:49 "Use `Switch` for immediate settings … don't mix them in one list" | "Lock when the window is minimized" is a raw `<input type=checkbox>` (immediate setting); the new row directly below is the shared `Switch` | Two different on/off controls for the same kind of immediate setting on one tab (visible in every Security-tab shot) | **medium** |
| 2 | Switch tooltip | design-system README:50 "Don't use `title=` alone as the tooltip for a new control; use `Tooltip`" | New switch explains itself only through `title=` (SecurityDialog.tsx:344); not shown on keyboard focus | Rule for new controls broken; keyboard users never see the explanation | **medium** |
| 3 | Switch OFF state (Mirage dark) | All-themes gate: controls clearly visible | OFF track is a dark grey pill on the dark dialog surface (`-off-mirage-1366.png`): visible but faint | Low contrast of the shared `ui-switch` OFF state (shared component, not introduced here) | low |
| 4 | Tooltip wording | Truthful | "…A PIN set by an older version works this way after its next unlock" | True, but "works this way" is vague (it means: needs ✓ once, then unlocks automatically) | low |
| 5 | Help image of the setting | HD-1: help page + real shot | Help (`docs/help/settings/accessibility.md`) has the text and a keypad image, no image of the Security › Lock row | Missing screenshot of where the setting lives | low |
| — | Keypad look (Login.png + owner keypad decision) | Signed-off pad: round keys, dots, ✓ bottom-right, pills | Unchanged in Mirage/Light/HC; ✓ visible with setting ON and OFF | none | — |
| — | Placement / tier | Secondary (Settings) | Settings › Security › Lock, own "PIN keypad" heading in the same style as "AUTO-LOCK", shown only for PIN locks | none | — |
| — | Duplicate control | One control | `switches: 1`; not in the lock screen, not in Browser settings | none | — |
| — | Behaviour honesty | ON unlocks at last digit; OFF waits for ✓/Enter | harness: ON unlocked after 4 mouse presses without ✓; OFF stayed locked with 4 dots until ✓ | none | — |
| — | Label | Clear | "Unlock automatically when the PIN is complete" | none | — |
| — | Help text in the working UI (owner 02:29) | No explanation paragraphs | Explanation only in tooltip/help | none (the pre-existing auto-lock hint line above is not part of this feature) | — |
| — | Themes | Mirage / Light / HC readable | Switch ON pink track readable in all three; label readable | none | — |

## Fix task
`planning/queue/3495b1c1a-FIX-UX-login-keypad-auto-unlock-setting-review.md` (items 1, 2 required; 3–5 cheap, included). Review-loop cap: no second UIREVIEW; anything left after it goes to queue-hold.

## Commits
- this commit: review report, check-script extension, new shots, fix task (sha in CODEX-LOG).

## Deviations
- Task said shots only in Mirage/Light/HC; I also added one OFF shot and a save round-trip (cheap, proves the row is honest).
- Many unrelated planning/app/shots files were dirty on entry (other runs); not committed.
