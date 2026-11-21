# UIREVIEW-LIVE-privacy

Agent: Claude
Result: done
Verdict: **FAIL (0 critical, 0 high, 4 medium, 2 low)** -> one FIX (1200b22a) + re-review (1200b22b).

Reviewed independently: Read all three harness shots (`planning/app/shots/live-privacy-{mirage,light,hc}-1366x768.png`), `planning/reports/LIVE-privacy.md`, and the `LiveWorkspace.tsx` diff of `e2c2e4d1b`. No board exists for Live (no mockup PNG); judged against ux-guidelines, CURRENT-RULES (help text out of the way, honest UI, all-themes gate) and the task acceptance. No product code changed. I did not re-run the harness.

## Acceptance checks
| Check | Result |
|---|---|
| Curtain visibly replaces program content | PARTIAL. Preview switches to the "Privacy" scene and compose gate is tested, but the slate is an empty dark box with a tiny "Privacy" label (Mirage/HC); in Light the label is effectively invisible (see M1). |
| Stop one-click while curtain on | Code OK (curtain never disables Stop; Stop replaces Record when recording). NOT shown in any shot: all shots are `Not recording`, so only Record program is visible (M3). |
| No faux "broadcast live" chrome | PASS. Only neutral `Not recording` badge and `Curtain on` warn badge. |
| Hotkey discoverability | Button carries `shortcut="Mod+Shift+H"` and Ctrl K `live.privacyCurtain`, but no shot shows the hint/tooltip (M2). |
| Safe-scene confirmation | None. The safe scene is created silently and appended to the user's scene list (M4, L1). |
| Notification-warn state | Code path exists (`live-notify-warn` ErrorNotice after Record) but no shot of it (M3). |

## Difference table (visual / behaviour)
| # | Element | Expected | App | Severity |
|---|---|---|---|---|
| M1 | Safe slate in preview | Clearly reads as a deliberate privacy/BRB slate in every theme | Mirage/HC: blank dark rectangle, 11px "Privacy" top-left, pink border. Light: dark rectangle, label dark-on-dark, unreadable. Fails the all-themes gate for the one element the feature exists for. | medium |
| M2 | Curtain button | Hotkey discoverable | Label `Privacy curtain` / `Lift curtain`; shortcut not visible in any shot, not proven in tooltip. | medium |
| M3 | Evidence gaps | Shots of off-state, curtain + recording (Stop visible), notification-warn notice | Only curtain-on, not-recording shots exist. Stop-reachable and warn states are asserted by code/report only. | medium |
| M4 | Activation feedback | Confirms which safe scene is live and that the previous scene is restored on lift | Silent scene switch; user must notice the highlighted "Privacy" row. No "returns to <scene>" cue. | medium |
| L1 | Scene list | Safe scene distinguishable (system scene) | "Privacy" is an ordinary editable/deletable scene, marks project unsaved; deleting it while curtain active is not guarded in UI. | low |
| L2 | Button colour | Curtain-on state distinct from Record | `Lift curtain` is danger-red beside pink primary `Record program`; two similar loud hues, risk of confusion at a glance. Tone only; behaviour clear from label + `Curtain on` badge. | low |

## UX table (second check)
| Concern | Finding |
|---|---|
| Duplicate controls | None: one button, one command (`live.privacyCurtain`), one hotkey. Good. |
| Look-alike buttons | `Lift curtain` vs `Record program` (L2). |
| Priority tier | Curtain is Primary on Live toolbar: appropriate for a privacy panic control. |
| Registry / Ctrl K / shortcut | Registered in `commands.ts`, in ui-command-map; not in exposed-commands.json (as required). |
| 1366x768 | Toolbar wraps (flexWrap added) and fits; no clipping seen. |
| Keyboard/focus | Not evidenced; hotkey is Mod+Shift+H only when Live is mounted. |
| Honest UI | Notification quiet-mode is honestly reported as unavailable (code); not shown in a shot (M3). |

## Missing items (not failures)
- Real-device OS notification quiet-mode evidence: reason stated (no `OWNER-PRESENT`); accepted.
- Virtual-camera sink coupling: lands with LIVE-virtual-cam; accepted.

## Follow-ups
- FIX: `planning/queue/1200b22a-FIX-LIVE-privacy-review.md`
- Re-review: `planning/queue/1200b22b-UIREVIEW-LIVE-privacy.md` (cap: this is the one fix round; remaining differences go to queue-hold).
