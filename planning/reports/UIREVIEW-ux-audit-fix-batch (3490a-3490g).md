# UIREVIEW-ux-audit-fix-batch (3490a-3490g)

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 2 medium, 4 low). Every audit finding in scope (F2–F9, F13) is fixed. The 2 medium findings are usability problems the batch introduced or left on the screens it touched. Fix task `planning/queue/3490z1-FIX-ux-audit-fix-batch (3490a-3490g)-review.md`, then re-review `3490z2-UIREVIEW-...`.

## Why the review ran now (re-check 10)
The earlier re-checks waited on two things. Both are now resolved by content:
- 3490e1a fix landed: d6a83868 (Import MIDI in the Music Media menu). The fresh harness shows Music › Media = Add audio…, Import MIDI…, Library, Media Player, Play a file….
- The lane B integration: `3490a-FIX-integration-header-superset-2` is retired (in planning/_to_delete/), and the runner's validated merge 10094a74 (temp-index merge, so the old lane-b SHAs are not ancestors, `merge-base --is-ancestor 2dca772f HEAD` → exit 1) brought the code onto develop. The code is present on develop: `menuModel.ts:147-148` has music.addAudio/importMidi, `headerLayout.ts:155,266` has the F9 Undo/Redo rule. 3490f1 already passed.
- 3500a9 (the narrow re-review of 3490e1) is still queued. This batch review covers the same screens.

## Evidence (all fresh on develop 910069b5 after `npm run build`, read by me)
| Run | Output |
|---|---|
| `hw.ps1 check planning/app/checks/ux-audit-shots.mjs 1366x768` | 23 stops, `planning/app/shots/ux-audit-1366x768*.png` + `.json`; `duplicates: []` on every bar |
| `hw.ps1 check planning/app/checks/ux-combined-bar-fit.mjs` | `ALL PASS` (combined / video / music: Export text full, AI visible, `clipped: []`, `overflowX: false`) |
| `hw.ps1 check planning/app/checks/arch-b2-slice.mjs` | `ALL PASS`; Music Video with music at 1024/1366/1440/1920; at 1366 the order is `pill, mode-switch(tabs), save-status, header-undo-redo, transport(full), spacer, estimate, export-video-btn, more-btn, assistant-btn` |

Images I read: ux-audit-1366x768-{combined, video-advanced, video-quick, music-arrange, library}.png, ux-combined-bar-fit-musicvideo-{mirage,hc}-1366.png, arch-b2-musicvideo-1366x768.png (fresh), ux-undo-in-studio-bars/video-advanced-pink.png, ux-one-edit-toolbar-video-gray.png.

## Table 1: audit finding vs app
| Finding | Audit (before) | App now (1366×768) | Result |
|---|---|---|---|
| F2 Music Video bar overflow | "Export vi", AI and Quick/Advanced off-screen | "Export video" in full, AI visible, transport full; Quick/Advanced moved into More (recorded Flexible decision) | fixed |
| F3 two Export controls | Export tab + Export video button; Music had none | one primary button per studio: "Export video" (Video, Music Video), "Export mix" (Music); no Edit/Export page tabs | fixed |
| F4 two transports | Preview + timeline-toolbar transports | Video Advanced: Preview transport only. Music Video: bar transport only (Preview has only a scrubber) | fixed |
| F5 two edit toolbars | Preview "Edit tools" + timeline toolbar | timeline Split / Blade all / Blade (Remove/Ripple/Duplicate with a selection); Preview header keeps Focus only | fixed |
| F6 no visible Add audio | Ctrl K only | "Start your song · Add audio… · ?" in the empty arrangement; Music › Media › Add audio…; Music Video empty state "Add audio to a music track…" | fixed |
| F7 Music Edit menu (bonus) | Undo/Redo/Prefs only | adds Music clip ▸ and Arrangement ▸ | fixed |
| F8 commands outside their studio | 18 music commands in Video, video import in Music | Video › Media has no music rows; Music › Media has Add audio / Import MIDI, no video import | fixed |
| F9 Undo/Redo placement | on page bars, missing on studio bars | on Video Quick/Advanced, Music, Music Video bars (also with the transport); absent on Library, Browser, Player, Jobs, Convert | fixed |
| F10 "Edit" three meanings (bonus) | Edit menu + Edit tab + Music Edit tab | Edit menu only; Music tabs Arrange / Mix / Editor | fixed |
| F13 Library first-run error | "Library folder not found…" on a fresh profile | "Create your library" only, no error line | fixed |

Standing owner rules checked: menu row File Edit View Media AI Tools Window Help on every shot; "Music Video" naming everywhere; AI button in brand gradient where available; estimate chip right before Export in every studio bar; Undo/Redo icons and tokens consistent.

## Table 2: usability (owner philosophy) — differences found
| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| U1 | Quick / Advanced switch, Video studio bar | one fixed place (same gestures/positions across modes) | Quick mode: left of the estimate chip, after the tool icons (`video-quick.png`). Advanced mode: right of "Export video", before AI (`video-advanced.png`, also pink/gray). Music Video: in More at 1366, after Export at 1920 | the switch jumps to another place when you click it, so the next click lands on the estimate chip or on Export; Export is no longer the last primary action in Advanced | **medium** |
| U2 | Music Studio › File menu | one clear export entry per output | "Export…" (opens the VIDEO export dialog, `file.export`) directly above "Export ▸" (Mix as audio file…, Export MIDI…) | two look-alike "Export" rows with different behaviour; the bar says "Export mix" but File "Export…" exports video | **medium** |
| L1 | ux-combined-bar-fit.mjs evidence | shot shows what it asserts | reports `transport: true, transportMode: "full"` while the Music Video shot (project without music) shows only the "No music yet" card and no transport | harness asserts DOM that is not visible; the bar-fit claim is only truly shown by arch-b2-slice | low |
| L2 | ux-audit-shots.mjs Split stop | page reachable from the pill | `"r": "no-item:Split"` (pill has no item named "Split" after the Media Tools merge) | harness label stale; not a product finding | low |
| L3 | Library first run | create card centred with its controls | "Libraries ▾" button floats alone at the top-left of the empty area, not aligned to the card | placement | low |
| L4 | Music Video empty state | — | project with 3 photos shows only "No music yet" (no Preview/timeline) | next step is clear (Add audio), so acceptable; noted for the Music Video journey | low |

MISSING (not failures): none claimed by the builders.

## Outside this batch (for the manager, not in the fix task)
- **F1 / owner OP-1 not done:** fresh harness `searchKeys: { ctrlK: false, ctrlShiftP: true }`, and `src/shared/commands.ts:236` still binds `timeline.bladeSelected` to Mod+K. The UI advertises "Ctrl K" in the menu row and status bar. OP-1 (2026-11-09 04:46, G4 approved) says Ctrl K opens Command Search everywhere and Blade moves to Ctrl+B. I found no queued task for it (queue, queue-hold, queue-gated, queue-b). This is HIGH for honest UI; the manager should queue it (shortcut change with migration of user keymaps).

## Themes
Batch shots in 7 themes exist (3490c ux-one-edit-toolbar-video-*, 3490e music-media-*-1366, 3490f video-advanced-*). Pink and gray read: text, Undo/Redo, Export, switch and the edit toolbar are readable; hc Music Video bar readable with visible outlines. No theme-specific defect seen in the sample.

## Follow-ups
- `planning/queue/3490z1-FIX-ux-audit-fix-batch (3490a-3490g)-review.md` (U1, U2, L1, L2, L3)
- `planning/queue/3490z2-UIREVIEW-ux-audit-fix-batch (3490a-3490g)-2.md` (re-review after z1)

## Dirty tree on entry
Many planning/* files (app shots, CODEX-LOG-C, CODEX-TASK-C, CURRENT-RULES, adr, MANAGER-DECISIONS), docs/MAP.md and test/fixtures/ui-feature-inventory.json were already modified. Not committed by me. My harness runs re-wrote some planning/app/shots/*.png; those are not committed either.
