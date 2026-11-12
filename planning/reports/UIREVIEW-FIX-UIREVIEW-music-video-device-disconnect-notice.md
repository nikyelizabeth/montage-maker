# UIREVIEW-FIX-UIREVIEW-music-video-device-disconnect-notice (1.6.9)
Agent: claude-opus (independent reviewer; did not build the change)
Result: done
Verdict: **PASS** (no high, no medium, 3 low). Both medium evidence gaps from the previous review are closed.

## What was reviewed
Every shot was opened and looked at (Read) in this session. All are 1366x768, Music Video studio, Quick view, step 1:
- planning/app/shots/combined-e2e-unplugged-mirage.png
- planning/app/shots/combined-e2e-unplugged-light.png
- planning/app/shots/combined-e2e-unplugged-hc.png
- planning/app/shots/combined-e2e-unplugged-studio.png
- planning/app/shots/combined-e2e-unplugged-hardware.png
- planning/app/shots/combined-e2e-unplugged-gray.png
- planning/app/shots/combined-e2e-unplugged-pink.png
- planning/app/shots/combined-e2e-replugged-mirage.png

Also read: the previous review planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md, the fix report planning/reports/FIX-UIREVIEW-music-video-device-disconnect-notice.md, the harness theme switch planning/app/checks/combined-e2e-journey.mjs:534-542, and the skin tokens in src/renderer/src/styles.css:90-130 (read only). No mockup board shows this state, so the screen was checked against the Music Video studio as it is now.

## Standing owner rules checked
| rule | result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | present in all 8 shots |
| "Music Video" naming | studio pill "Music Video studio", strip "Music Video Studio · E2E music video"; OK |
| Help text out of the way | the notice is one status line, with no explanation paragraph; OK |
| All-themes gate (owner 2026-11-09 15:03) | all 7 themes shot and readable (row 3) |
| Taskbar-safe / 1366x768 fit | strip stays on one line in every shot; CPU, Disk, Ctrl+K "Search everything" and "? Shortcuts" all visible; OK |

## Difference table
| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Wording | `statusLabel(fromDeviceState(...))`, same as before | "⚠ Audio: unavailable. device removed (simulated)" in all 7 themes | none (lowercase raw engine reason is shared with the Music studio, as noted before) | — |
| 2 | Placement / no covering | In the shared bottom strip, covers nothing, moves nothing | After "Music Video Studio · E2E music video"; timeline, transport, stepper and Next button are where they are in the replug shot | none | — |
| 3 | Readable in every theme | Readable amber `--warn` text on the strip | Mirage, Studio, Hardware: amber on near-black, clear. Light: dark amber on white, clear. HC: amber on black, clear. Gray: #f0b94a on #36393f, clear. Pink: #f0b94a on #281723, clear | none | — |
| 4 | Clears after replug | Notice gone, nothing else changes | combined-e2e-replugged-mirage.png: strip shows "Unsaved changes (autosave on)", "Music Video Studio · E2E music video", CPU 22%, Disk 85.0 GB free, Ctrl+K, Shortcuts; no audio notice and no gap left behind | none (closes previous row 5) | — |
| 5 | Recovery bar | Clean state | The "Recovered unsaved changes" popover is gone in all 8 shots; project title "E2E music video" visible | none (closes previous row 7) | — |
| 6 | Studio / Hardware shots look almost the same as Mirage | Visibly different skin | Studio and Hardware only change surface tokens slightly (styles.css:92-106), so the shots look nearly the same as Mirage. The harness sets `data-skin` directly (journey.mjs:537); Gray and Pink shots show the same switch works | Can't tell by eye that the skin took effect; the harness doesn't check `data-skin` after switching | low |
| 7 | Help page image | Help shows the current state | docs/help/music/images/music-video-device-unplugged.png is still the first Mirage shot (154057 bytes, from ab13e153), which shows the old "Recovered unsaved changes" popover over the title | Help image is out of date (it doesn't touch the strip itself) | low |
| 8 | Colour vs Music studio | One colour for "audio unavailable" | `--warn` here, `--muted` in the Music studio | The previous review accepted this (manager decision); it waits for a later consistency pass | low |

Long-reason ellipsis (previous row 8) is handled in CSS as the fix report says. A manager decision says not to inject fake device states, so it is not shown in a shot. Not counted again here.

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)
The notice is a secondary-tier status in the strip where the app's other warnings already appear (e.g. "Library or settings changed" in the same amber with ⚠). It is announced to screen readers (role=status) and goes away on its own. It adds no control and no duplicate command. It is discoverable and consistent with the other strip warnings, and it doesn't add clutter.

## Outcome
PASS, so no fix task is queued. Low rows 6-8 are optional polish for a later pass: assert `data-skin` in the harness, refresh the help image from combined-e2e-unplugged-mirage.png with `npm run help:shot`, and pick one colour for both studios. The manager writes the SIGNOFF line. No product code was changed.
