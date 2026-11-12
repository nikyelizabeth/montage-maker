# UIREVIEW-FIX-seamless-picker-to-keypad-handoff — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 6 medium, 4 low) — fix task queued: planning/queue/3495a21a-FIX-seamless-handoff-review.md (review 3495a21b must follow it).

## Journey status
Profile sign-in (picker -> click profile -> keypad): works, no regression. Window mechanics pass: the builder's harness
(samples.json + report) shows 0 gap samples of 446, profile rect = picker rect (±0 px), 66 ms overlap, max 2 taskbar-eligible
windows under one AppUserModelId only during the overlap. What fails is the *look* of the hand-over: brand, avatar, name, fonts
and background tint change at the swap, so it does not yet read as one screen; and non-Mirage themes, the error path and the way
back have no evidence.

## Evidence read (images opened and compared, not text only)
- Board: planning/designs/concept/Login.png (1440x900).
- App: planning/app/shots/seamless-handoff-after-0-picker.png, -0b-handover.png, -1-keypad.png (all 1100x700 page shots, Mirage).
- planning/reports/FIX-seamless-picker-to-keypad-handoff.md (harness output verbatim), parent task text (git show e5c65513:planning/CODEX-TASK.md).
- Code read only to explain a difference: src/main/pickerRole.ts:192-194 (`nativeTheme.themeSource = nativeThemeSource(getAppearance().theme)`),
  src/main/pickerPage.ts:34/135 (picker page has only a dark palette + a `prefers-color-scheme:light` palette).
- No fresh harness run (Must-not-touch forbids nothing here, but the existing evidence was enough to reach FAIL; the fix task re-runs it).

## Table 1 — hand-over page (0b) vs keypad (1), the swap the user sees
Pixel positions measured on the 1100x700 shots.

| element | board / intent | app (hand-over 0b -> keypad 1) | difference | severity |
|---|---|---|---|---|
| Brand lockup size | one lockup, same in both | 0b: mark ≈30 px, lockup spans x≈449-653; 1: mark ≈44 px, spans x≈430-667, baseline y≈82 vs ≈85 | lockup visibly grows ~45 % at the swap | **medium** |
| Avatar position | avatar already in place, keypad fades in under it (parent cp 2) | 0b centre y≈138; 1 centre y≈155 (same 60 px size) | avatar jumps ~17 px down | **medium** (builder logged it as low; a 17 px jump of the focal element is noticeable) |
| Name | same place, same type | 0b "Nicole" y≈188, system UI font (Segoe-like), no icon; 1 "🔒 Nicole" y≈201, Inter-like bolder, lock icon added | name moves ~13 px, changes font and gains an icon | **medium** |
| Font family (whole page) | one shared login CSS (owner addition 2: "one shared component/CSS, no duplicate styles") | picker + hand-over pages render in the system font; keypad in the app font (Inter-like) — visible in wordmark, captions, footer | font swap at the hand-over | **medium** |
| Background tint | same login background within a small colour tolerance (owner addition 2) | 0b: blue-violet glow centred top, neutral grey-blue field; 1: magenta/red-tinted field, warmer watermark | visible colour shift at the swap (watermark geometry matches) | **medium** |
| Footer | same footer | 0b y≈677 "Version · encrypted"; 1 y≈684 "Version · encrypted · Theme: Mirage", different font | 7 px shift, item appears, font change | low |
| Window rect / state | identical | ±0 px, same max state (harness) | none | pass |
| Window gap / second window | none | 0 gap samples; overlap 66 ms | none | pass |
| Taskbar | one entry | 2 eligible windows for ~66 ms under one AppUserModelId (groups as one button); not screen-recorded | acceptable; unrecorded | low |
| Title bar / caption buttons | same chrome | both integrated title bar per code + report; page shots do not include the caption area | not visible in evidence | low (evidence gap) |

## Table 2 — picker page (0) vs board (Login.png) and owner rules

| element | board / intent | app (0) | difference | severity |
|---|---|---|---|---|
| Keypad hidden until a profile is clicked | owner design (overrides board's always-visible unlock card) | no unlock card on the picker | as intended | pass |
| Private Browsing before unlock | owner 2026-11-08 14:15: never | absent | as intended | pass |
| Hidden profiles | never shown | Ann, Nicole, Guest only; no count/hint | none seen | pass |
| Brand | A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark | A1 mark + stacked wordmark; MIRAGE in thin system font, MONTAGE in heavy system font, large gap between lines | wordmark font/weight differs from board (board: one geometric face, tighter) and from the keypad's inline lockup | **medium** (same root cause as the font row above) |
| Tiles | 4 tiles, selected tile pink border | 3 tiles, selected tile violet border; subtitles "Last used / Profile / Nothing is kept" | border colour differs from board (accent) | low |
| Actions | "+ Add profile" under the card | "+ Add profile" + "Sign in with username and password" pill | extra pill is real function | pass |
| Footer | Version · encrypted · Theme: Mirage | same three items | none | pass |
| All-themes rule (Mirage + Light + High contrast) | picker and keypad shot in each | only Mirage shots exist. Code: picker sets `themeSource` from the appearance theme's light/dark *base*, and its page has only a dark and a light palette — High contrast, Pink, Hardware, Gray, Studio skins would show the Mirage-dark picker, then the skinned keypad | likely theme flash for every non-Mirage/Light skin; unproven either way | **medium** (evidence gap with a concrete likely defect) |

## UX check (owner philosophy 2026-11-08)
| question | finding | severity |
|---|---|---|
| Reads as one screen? | Window mechanics yes; content no — lockup grows, avatar/name jump 13-17 px, font and background tint change in the same frame | medium (see table 1) |
| "Opening…" duration | Hand-over visible from the click to the reveal at +1476 ms (earlier runs +927/+949 ms): long enough to notice, not too long. No progress feedback if a start takes several seconds (20 s picker timeout) | low |
| Error path (profile cannot start: message on tile page, picker stays) | Implemented per report (`notice`, role=alert) but not harness-verified; no shot | **medium** (unverified user-facing path) |
| Way back (Choose another profile / Switch user -> picker in place) | Implemented via `--mm-from`, not harness-verified; no shot or window samples | **medium** (unverified user-facing path; counted with the error path as one evidence item in the fix task) |
| Maximized / fullscreen hand-off | unit-tested only | low |

## Fixes requested (all in 3495a21a)
1. Hand-over page uses the keypad's exact lockup size/position, avatar centre, name position/weight (incl. the lock icon for protected profiles), font and footer — ideally from the same CSS source as the lock screen (owner addition 2), so the only thing that changes at the swap is the keypad fading in.
2. Picker + hand-over page background matches the keypad's login background (tint and glow) within a small colour tolerance; add that tolerance check to fix-seamless-handoff.mjs.
3. Picker page fonts = app font (wordmark included).
4. Theme: picker/hand-over page follow the same skin the keypad will show (or the keypad uses the same neutral pre-unlock skin) — shots in Mirage, Light and High contrast for picker, hand-over and keypad.
5. Harness evidence for the error path and the way back (one shot + window samples each).

## Manager: delete
none.
