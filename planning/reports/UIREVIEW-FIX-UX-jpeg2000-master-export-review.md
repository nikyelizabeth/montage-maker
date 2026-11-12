# UIREVIEW-FIX-UX-jpeg2000-master-export-review (3514mb1b)

Agent: claude-opus
Result: done
Verdict: **PASS with polish**: no high. All 9 first-review items are fixed. 2 new medium and 4 new low differences found. Under the review-loop cap (this is the last review), they go to `planning/queue-hold/3514mb1c-POLISH-jpeg2000-master-export.md` (visual polish v5). No new task in planning/queue.

Reason for PASS rather than FAIL: export works, the words are correct, every theme can be read, and the estimate and result are now honest. The two mediums (below) are a scroll-only visibility issue at 1366x768 and a notification-centre button. Neither blocks the journey or loses data.

## Journey status
Video journey, Export stage: Export video › Advanced › JPEG 2000 master › options › Export › Done works. The Done dialog names what was made (`_j2k` folder plus WAV, or `.mxf`). No journey stage regressed.

## What was read (images opened and looked at)
- Reference: `planning/app/shots/ux-export-video-advanced-mirage-1366x768.png`, plus the first review's 9 rows (`UIREVIEW-FEATURE-jpeg2000-master-export.md`). Boards ExportV1/V2 were described in the first review (compact labelled-field grid, no J2K option).
- Options at 1366x768: mirage, studio, hardware, gray, pink. Cinema colour at 1366x768: `xyz`, `xyz-light`, `xyz-hc`. At 1440x900: `xyz`.
- Estimate: `j2k-master-estimate-vl-1366x768.png`.
- Focus: `j2k-focus-quality-mirage-1366`, `j2k-focus-select-hc-1366`, `j2k-focus-export-mirage-1366`.
- Audio: `j2k-audio-pcm-sequence-1366`, `j2k-audio-pcm-mxf-1366`.
- Result: `j2k-result-sequence-1366`, `j2k-result-mxf-1366`, `j2k-result-notifications-1366` and `-1440x900`.
- All evidence files listed in the task exist for both sizes (Glob). None needed re-taking.

## First-review items
| # | Element | Reference | App now | Difference | Status / severity |
|---|---|---|---|---|---|
| 1 | Option field labels | One-line label, aligned controls | Quality / Save as / Bit depth / Colour / Picture files each on one line. All controls start at the same x (≈412 px at 1366). Label column = longest label | none | **fixed** |
| 2 | Locked selects under X′Y′Z′ | Visibly disabled | Bit depth "12-bit" and Picture files ".j2c" are dimmed (0.4) with a dimmed chevron. Colour stays full strength. Readable in mirage, light and hc | none | **fixed** |
| 3 | Segmented controls unlabelled | Every option labelled | "Quality" (Lossless / Visually lossless) and "Save as" (Image sequence / MXF file) are labelled | none | **fixed** |
| 4 | Estimate ignores options | Honest estimate | Lossless ≈ 88.2 MB, Visually lossless ≈ 51.3 MB (0.58×) | none | **fixed** |
| 5 | No result / PCM evidence | Must be shot | Audio: "Uncompressed PCM, 24-bit, 48 kHz, as a WAV file next to the pictures" / "… inside the MXF file". Done dialog names the `_j2k` folder plus WAV, or the `.mxf` file | none | **fixed** |
| 6 | Reason line two sentences | One line | "Cinema colour (X'Y'Z') always uses 12-bit .j2c files (a .jp2 header would label it RGB)." It fits one line at 1366 | none | **fixed** |
| 7 | Full-width selects | Compact grid | One shared grid. Selects are still full width, which matches the Quality select in other formats | consistent | **accepted (low, no change)** |
| 8 | Format row rhythm | — | Two-line description, same as Edit master | none | **no change needed** |
| 9 | Keyboard/focus | Visible focus ring, sensible order | 2px pink ring on the segmented button, the select (hc) and Export. The tooltip appears on focus | none | **fixed** |

## New differences
| # | Element | Reference | App | Difference | Severity |
|---|---|---|---|---|---|
| N1 | Left column "Before you export" at 1366x768 | Existing Advanced view: "Before you export: No problems found." is visible without scrolling | With J2K options it sits below the fold: half-cut in the RGB view, and only the heading is visible with Cinema colour (`j2k-master-xyz-1366x768.png`). It fits at 1440x900 and in the Audio section | Users must scroll to see the pre-export check, so a real problem message would go unseen at the minimum window size | **medium** |
| N2 | Notification-centre card for a J2K **image sequence** | Done dialog deliberately replaces Play with Open folder for a sequence (manager decision) | The "Export finished" card still offers **Play** for the sequence export (`j2k-result-notifications-*`). `src/shared/notifications.ts:144` adds Play for every job with outputs and does not use `j2kResultLine` | The same result has a look-alike Play button that cannot play a folder. This is J2K-specific, separate from the general "Montage video" title decision | **medium** |
| N3 | Focus tooltip on Quality | Tooltips do not cover the next control | On keyboard focus, "Reversible 5/3 wavelet: every pixel comes back exactly" opens below and covers the Save as row | Hides the next control during a keyboard walk, and the text is jargon. Suggest "Every pixel comes back exactly", shown above or to the side | low |
| N4 | Prime marks | Decisions text uses X′Y′Z′ (primes) | UI shows straight apostrophes X'Y'Z' in the Colour option and the reason line | Typography only | low |
| N5 | Sequence result line | Result names what was made | "…plus <name>.wav when the montage has sound" | The app knows whether there is sound, so it should state it: "plus <name>.wav" or omit it | low |
| N6 | Theme evidence studio / hardware | Each theme distinct | The studio and hardware shots look pixel-identical to mirage at 1366 | Either those themes are this close on this surface, or the harness did not apply them. Readability is fine either way. Verify the theme switch in the harness | low (evidence) |

## UX check (owner philosophy 2026-11-08)
| Check | Result | Notes |
|---|---|---|
| Duplicate controls | ok | J2K options replace the Quality list |
| Look-alike buttons with different behaviour | **issue** (N2) | Notification Play on a sequence. In the Done dialog, Open folder and Show in folder are distinct enough |
| Priority tier | ok | Advanced only |
| Labels / tooltips | ok (N3 low) | Never "DCP" / "DCI-compliant" in any shot. Format is "JPEG 2000 master" |
| Next step obvious | ok | Export button bottom right, focus ring visible |
| 1366x768 usability | **partial** (N1) | Everything reachable; pre-export check below the fold |
| Keyboard/focus | ok | mirage + hc rings visible |
| Every theme readable | ok (N6 evidence note) | mirage, studio, hardware, gray, pink, light, hc read; disabled state visible in light/hc |
| Standing rules | ok | Menu row File Edit View Media AI Tools Window Help, AI button, estimate chip in footer, "Video studio" |
| Honest UI | ok (N2, N5) | Estimate follows options; result names folder/file |

## Decisions
- PASS: all first-review mediums are fixed. The new mediums are polish under the review-loop cap and go to queue-hold `3514mb1c` (manager re-queues). Nothing is high, so no "needs manager".
- Manager: delete — none.
