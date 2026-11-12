# UIREVIEW-FIX-music-video-device-disconnect-notice (1.6.9)
Agent: claude-opus (independent reviewer; did not build the change)
Result: done
Verdict: **FAIL** (no high, 2 medium, 4 low). The medium items are missing evidence that the owner gates require. The notice itself looks right in the three themes that were shot.

## What was reviewed
- Shots (Read): planning/app/shots/combined-e2e-unplugged-mirage.png, -light.png, -hc.png (1366x768, Music Video studio, Quick view, device disconnected).
- Code (read only): src/renderer/src/components/music/CombinedAudioStatus.tsx, src/shared/music/engineStatus.ts (`statusLabel`, `lostDeviceStatus`), Music studio status line src/renderer/src/components/music/MusicWorkspace.tsx:289-290, styles.css `.status-strip .strip-audio` (l.423-429) and `.music-status` (l.573-581), `--warn` per theme (l.29, 76, 117, 128).
- Builder evidence: planning/reports/FIX-music-video-device-disconnect-notice.md (harness 63/63 real device; step 10 `afterState.status: null`).
- No mockup board shows this state (as the task says). The layout was checked against the Music Video studio as it stands.

## Standing owner rules checked
| rule | result |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) on every screen | present in all 3 shots |
| "Music Video" naming (never "Combined") | studio pill "Music Video studio", strip "Music Video Studio · E2E music video"; OK |
| Help text out of the way (no explanation paragraph) | one-line status only; OK |
| All-themes gate (Mirage, Studio, Hardware, Light, Gray, Pink, HC) | **only 3 of 7 shot** (see row 6) |
| Taskbar-safe / 1366x768 fit | strip fits on one line; CPU, Disk, Ctrl+K and Shortcuts still visible; OK |

## Difference table
| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Wording | Same text as the Music studio status line | "Audio: unavailable. device removed (simulated)" from the same `statusLabel(fromDeviceState(...))` | none (the lowercase "device" after the full stop is the engine's raw reason; the Music studio shows it the same way) | low (shared wording issue, not this screen) |
| 2 | Placement / no covering | Visible and does not cover the timeline or preview, and nothing moves | In the shared bottom status strip after the studio line; timeline, toolbar and stepper sit where they did before | none | — |
| 3 | Component / tokens vs Music studio | Same component/tokens as the Music studio status line | Music studio: `.music-status` bar, unavailable text in `--muted`, no icon. Music Video: `.strip-audio` in the shared StatusStrip, `--warn`, weight 600, "⚠ " prefix | Different element and colour: grey there, amber here. The builder chose this on purpose (a `.music-status` bar would add a row and shift the layout; the strip already uses `--warn` + ⚠ for its other warnings, e.g. "Library or settings changed"). Accepted as a reasoned placement decision. Follow-up: one colour for "audio unavailable" in both studios, recorded for a later consistency pass. | low |
| 4 | Contrast Mirage / Light / HC | Readable | Mirage amber #e0a030 on near-black: readable. Light `--warn` #9a5b00 on light strip: readable. HC amber on black: readable | none | — |
| 5 | Clears on reconnect | Notice gone after replug, shown visually | Harness JSON `afterState: {state: open, status: null}` only; **no after-replug screenshot** | Clearing is proven in code and JSON, not by an image of the strip | medium (evidence) |
| 6 | Studio, Hardware, Gray, Pink themes | Screenshot review in every theme before SIGNOFF (owner 2026-11-09 15:03) | Not shot. Studio/Hardware inherit `--warn` #e0a030; Gray/Pink have their own `--warn` #f0b94a (l.117/128). Contrast against the strip background in Pink is not verified | 4 of 7 themes have no evidence | medium (gate) |
| 7 | Recovery toast in shots | Clean state for review | "Recovered unsaved changes…" popover covers the project title in all shots | Harness state, not caused by this change; it hides nothing in the strip | low |
| 8 | Long reasons | Ellipsis, strip stays on one line | `min-width:0; overflow:hidden` + ellipsis and `title` tooltip in CSS; only a short reason was shot | Not shown with a long reason (e.g. "The audio device was disconnected." fallback + 1366 width) | low |

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
Discoverable: yes, it is in the bottom strip where the app's other warnings already are, and screen readers hear it (`role=status`, `aria-live=polite`). It is a secondary-tier status, which suits a transient device state. It adds no new control and no duplicate command. Priority tier and placement are sound. The only gaps are evidence (rows 5, 6).

## Outcome
Fix task queued: planning/queue/3462ic11a-FIX-UIREVIEW-music-video-device-disconnect-notice.md (evidence for rows 5 and 6, optionally 7 and 8). A new review 3462ic11b-UIREVIEW-… follows it. The manager writes any SIGNOFF line. No product code was changed in this task.
