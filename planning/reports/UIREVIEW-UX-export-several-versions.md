# UIREVIEW-UX-export-several-versions (3514nbb1) — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL** (2 medium, no high) → fix task `planning/queue/3514nbb1a-FIX-UIREVIEW-UX-export-several-versions.md`

## What I looked at (Read myself)
- Boards: planning/designs/concept/ExportV1.png, ExportV2.png (INDEX.md "Export + render queue"). ExportV2 shows the "Export several at once" concept (shape cards with ticks).
- App shots (3514nbb): ux-export-versions-mirage-1366x768, -light-1440x900, -hc-1366x768, -pink-1440x900, -hardware-1366x768, -studio-1440x900, -gray-1366x768 (.png) + ux-export-versions-1366x768.json (check results 21/21).
- Side-by-side: planning/reports/fidelity/UIREVIEW-UX-export-several-versions-ExportV2.png (`npm run fidelity:compose`, wrote 2896x900).
- Whole-window layout (preset list left, render queue right) differs from both boards; that is the Export window's own fidelity work (3514l / Normal+Advanced), not this feature. Reviewed here: the "Also make" group, the estimate's per-version rows, the footer and the Export button.

## Journey status
Video export journey: one Export → main + 720p copy + vertical crop works end to end (check JSON: 3 files, 1920x1080 / 1280x720 / 608x1080, 90 frames each, every frame decodes, GPU and CPU paths). No passing stage regressed. Failures below are clarity/honesty of the text around it.

## Differences
| # | Element | Board (ExportV2) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Encoder named in goal summary vs estimate | one encoder label (GPU (NVENC)) used consistently | Summary line says "… ≈ 3.1 MB · 2–6 s · **graphics card**" while the estimate says "CPU (x264)" and every row "Made together" (CPU-only behaviour). The check JSON confirms `encoder: "graphics card…"` in the CPU run. | Contradictory text in one window. With versions, the encoder decides "Made together" vs "Rendered one at a time", so the wrong label now misleads the user about how the files are made. Pre-existing summary bug, made user-relevant by this feature. | **medium** |
| 2 | Estimate "Video length" row | each output card shows its own shape (16:9 / 9:16 / 1:1) | "3 videos · 0:03 each · 1920×1080 · 30 fps · …" | States 1920×1080 for all three files although the copy is 1280×720 and the crop 608×1080. Untruthful detail (honest-UI rule). | **medium** |
| 3 | Footer / summary size "≈ 3.1 MB" | "Estimated size 1.2 GB" | "≈ 3.1 MB · 2–6 s · 22.3 GB free" while button says "Export 3 files" and File size says "1.1 MB – 7.0 MB in total" | Not stated whether the ≈ figure is the total of the 3 files. Make it read "≈ 3.1 MB for 3 files" (or equivalent) when versions are on. | low |
| 4 | "Also make" placement/control | Separate "EXPORT SEVERAL AT ONCE" section with thumbnail cards per shape | Compact row under WHAT TO EXPORT: "Also make (i) ☑ Smaller 720p copy ☑ Vertical 9:16 crop" (shared Checkbox + InfoTip) | Different form; app form is a deliberate secondary-tier reduction and fits 1366x768 without scrolling. Accepted. | low |
| 5 | Group hidden for Part / Each panel | — | Group disappears; no reason shown | A user who ticked versions and then picks Part loses them without a word. Guidelines prefer a disabled reason. Suggest: keep the row visible but disabled with the reason in the "i" (or a one-line muted reason). | low |
| 6 | "How it's made" row | — | "Video: Made together (i) · 720p copy: Made together (i) · Vertical 9:16: Made together (i)" — three identical reasons | Repetitive; when all rows share one strategy, one phrase + one "i" would do. | low |
| 7 | Themes | — | mirage, studio, hardware, gray, pink, light, hc all readable; checkboxes, ticks, "i" and pink primary visible; hc adds borders. hardware/studio look nearly identical to mirage in this dialog (dialog-wide, not this feature). | No feature-specific problem. | low (note) |
| 8 | Menu row, estimate chip, Export button | — | Menu row present; estimate visible in footer; "Export 3 files" counts files | OK | — |
| 9 | Keyboard/focus | — | No focus shot; shared Checkbox used (library focus ring) | Untested here, not a finding. | — |

## MISSING (stated reason)
- ExportV2 shapes 1:1 Instagram, Spotify Canvas, Master ProRes, thumbnail cards, "smart reframe", "Publish after export · connect": not in scope — task offered only 720p copy and vertical 9:16 (parent report "Decisions"); publishing is 3514h.
- Vertical size 608×1080 vs board's 1080×1920 shorts: product decision of 3514nb (crop from the 1080p main, no upscale). Accepted.

## Fix task
`planning/queue/3514nbb1a-FIX-UIREVIEW-UX-export-several-versions.md` — items 1 and 2 (medium), plus low items 3 and 5 as cheap extras. Review-loop cap: this is the one fix round.

## Commits
See CODEX-LOG line.
