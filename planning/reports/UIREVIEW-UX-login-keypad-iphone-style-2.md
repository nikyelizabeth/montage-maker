# UIREVIEW-UX-login-keypad-iphone-style-2 — second (final) independent UI review
Agent: claude-opus
Result: done
Reviewed commit: 70c827b1 (FIX-UX-login-keypad-iphone-style-review). Review-loop cap: second review, no fix task queued.

## Verdict: PASS (0 high, 0 medium, 9 low)
All 4 medium findings of the first review are fixed and visible in the shots. The keypad reads as the iPhone-style pad the owner asked for in all 7 themes. The lows that remain are spacing and colour polish, plus two places where the app and the Light boards differ because of an earlier recorded decision. They are listed in `planning/queue-hold/3495b1b-POLISH-v5-login-keypad.md` (visual polish v5).

## Images read (all, with the Read tool)
- Boards (16): `planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-{1366x768,1920x1080}.png`.
- App (23): `planning/app/shots/ux-login-keypad-{pad,wrong}-{mirage,light,hc,pink,gray,studio,hardware}-1366.png`, `pad-keyboard-focus-mirage-1366`, `picker-{mirage,light}-1366`, `user-form-{mirage,light}-1366`, `pad-{mirage,light}-1920`, `in-session-{tiles,pad}-mirage-1366`.
- Side-by-side: `planning/reports/fidelity/FIX-login-keypad-wrong-light-1366.png`.

## First-review medium findings
| # | finding | status | evidence |
|---|---|---|---|
| 1 | Wrong-PIN message below keypad | **fixed**: "Wrong PIN." sits between the dots and the keypad, as on the board | wrong-{mirage,light,hc,pink,gray,studio,hardware}-1366 |
| 2 | Always-on focus ring around dots | **fixed**: no ring in any mouse-driven shot; a pink `--focus` ring appears only in the keyboard-focus shot | pad-*-1366 vs pad-keyboard-focus-mirage-1366 |
| 3 | Look-alike pills "Choose another profile" / "Switch user / Home" | **fixed**: "Other profiles" vs "Switch user / Home" are clearly different | all pad shots |
| 4 | No evidence for other themes | **fixed**: HC, Pink, Gray, Studio, Hardware pad + wrong shot; all readable | 10 extra shots |

## Standing rules
| rule | status |
|---|---|
| No menu row on Login/lock (boards show one) | OK: the app has none (owner rule wins over the board) |
| PIN keypad stays (1-9, delete, 0, ✓; dots fill) | OK |
| No Private Browsing before unlock | OK: none on picker, form, pad or in-session lock |
| Hidden profiles never shown | OK: pickers show Ann, Nicole, Guest only |
| Brand lockup A1 + MONTAGE MIRAGE | OK: stacked on pickers/form, inline on pad |
| Login column centred vertically | OK at 1366x768 and 1920x1080 |

## Board vs app
| element | board | app | difference | severity |
|---|---|---|---|---|
| Wrong-PIN message | between dots and keypad | between dots and keypad | none | — |
| Dots at rest | no frame | no frame | none | — |
| ✓ key | large bold ✓ on gradient | digit-size bold ✓ | matches | — |
| Action pills | "Sign in a different way" · "Switch user / Home" | "Other profiles" · "Switch user / Home" (backup-method pill appears only when one exists) | label differs by recorded decision | low (accepted) |
| Keypad → pills gap | ~18 px at 1366 | ~12 px; pills sit close under the bottom row | tighter than board | low |
| Avatar | pink→violet diagonal gradient | flat-looking magenta gradient (ProfileAvatar palette) | colour style | low |
| Name block | name, "Enter your PIN" | lock icon, name, "Protected profile", "Enter your PIN" | extra line (kept by manager decision) | low (accepted) |
| Brand on pad at 1920 | mark only | inline lockup; wordmark ~11 px caps | small wordmark at 1920 | low |
| Light picker + username form | light boards (light background, white tiles, light fields) | always the dark neutral pre-unlock look (decision since FIX-seamless-handoff-review bc4b64fa) | Light boards not followed before unlock | low (recorded decision; polish item asks the manager to confirm) |
| Username form footer + watermark | footer (version · encrypted · theme) + M watermark | neither | missing on this screen only | low |
| Picker "+ Add profile" | not on board | square-cornered button between tiles and the round username pill | two secondary button shapes stacked | low |
| Picker spacing | "Choose a profile" with clear gap under MIRAGE | sits tight under MIRAGE; selected tile pink (board violet) | spacing/colour | low |
| Studio / Hardware lock screen | (no board) | look identical to Mirage (only footer text differs) | lock screen does not reflect those themes' palettes; readable | low |
| Light shots: key "3" | — | darker (hover left by the harness pointer) | evidence artefact, not product | low (harness) |
| Footer version | 1.6.10 | 1.6.8 | board text only | none |

## UX check
| check | finding | severity |
|---|---|---|
| Duplicate controls | none: one ✓, one delete, one route to other profiles, one route out | — |
| Look-alike buttons, different behaviour | "Other profiles" (back to tiles, stay here) vs "Switch user / Home" (leave): labels now predict behaviour. Same pill style is fine since both are secondary | OK |
| Priority tier | Primary: keypad + ✓ (gradient). Secondary: the two pills. Rare: username form behind its own pill on the picker | OK |
| Unclear labels | none; "Protected profile" is a little redundant next to the lock icon | low (accepted earlier) |
| Next step obvious | picker: "Choose a profile"; pad: "Enter your PIN" + dots; wrong PIN: message right under the dots, dots cleared | OK |
| Small window | 1366x768 pad fits with footer and room to spare; picker/form at 1100x700 fit without scrolling | OK |
| Keyboard / focus | ring only after Tab (keyboard-focus shot) and none after mouse use; HC keeps white key borders | OK |
| Every theme readable | Mirage, Light, HC, Pink, Gray, Studio, Hardware: digits, letters, dots, message, pills and ✓ all legible. HC "Wrong PIN." is pink on black, readable but less contrast than HC's white text | low |

## Follow-up
`planning/queue-hold/3495b1b-POLISH-v5-login-keypad.md` (visual polish v5). No fix task queued (review-loop cap). Manager writes the SIGNOFF line.

Also in this commit, as the manager asked: `scripts/ffmpeg/msys2-build.sh` with the one added line `-DCMAKE_POLICY_VERSION_MINIMUM=3.5` for SVT-AV1 (the manager's change, unmodified).

## Tests
Review only; no product code changed, so no tests were run. The one script change is the manager's one-line cmake flag, committed as-is.
