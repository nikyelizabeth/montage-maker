# UIREVIEW-DAW-E9-fix — Music Studio › Clip › Stretch & pitch (last review round)

Agent: claude-opus · Date: 2026-11-12 · Result: done · **Verdict: FAIL** (all 6 original findings in scope fixed; 1 new medium, 3 new low). Review-loop cap reached, so the remaining items are held in planning/queue-hold/35801c-FIX-DAW-E9-polish.md, not queued.

## Journey status
Music Studio audio-clip editing journey (select clip → Clip tab → Stretch & pitch → Apply stretch → stretched clip; Undo one step) **works** when the audio engine is running (run 2 below). In run 1 the engine was not ready when Apply was pressed: the job failed, nothing changed (no data loss) and the user saw the raw text "engine not ready" (finding N1).

## Evidence (all read by me)
- `npm run build` → ok (`✓ built in 1.44s` renderer).
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs`
  - **Run 1:** `"summary": "PROBLEM: engine not ready"`, `"lengthAfter": "Length 2 s"`, jobs `"Stretch clip"` `"failed"`, `"visible": {... "summary": false ...}`, `"inView": false`, `"labelsOk": true`, 7 themes listed, `"focusOk": true`, `"bigOk": true`, then `"error": "Error: TypeError: Cannot read properties of null (reading 'getBoundingClientRect')"`; no `pass` key.
  - **Run 2 (same build, nothing changed):** `"summary": "Stretched 2.000 s → 4.000 s (192000 samples)."`, `"lengthAfter": "Length 4 s"`, job `"done"`, `"visible": {"open": true, "heading": "Stretch & pitch", "panel": [576, 716], "ratio": true, "pitch": true, "quality": true, "apply": true, "remove": true, "summary": true, "removeLabel": "Remove stretch"}`, `"inView": true`, `"labelsOk": true`, themes mirage/studio/hardware/light/gray/pink/hc all `"applyDisabled": true, "applyOpacity": "0.4", "removeOpacity": "1"`, `"focus": {"focused": true, "visible": true, "outline": "solid 2px"}`, `"focusOk": true`, `"big": {"viewport": [1440, 900]}`, `"bigOk": true`, `"lengthAfterUndo": "Length 2 s"`, `"undoRestored": true`, `"pass": true`.
- Images read: daw-e9-stretch.png, daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e9-stretch-focus-mirage-1366x768.png, daw-e9-stretch-mirage-1440x900.png, docs/help/music/images/clip-stretch.png, planning/designs/concept/MainV3.png.
- Code read: ClipStretchControls.tsx, store/clipStretch.ts (lines 14-54), docs/help/music/time-stretch.md; grep of "engine not ready" in src/main.

## Difference / usability table
| # | Element | Expected | App (run 2 shots) | Difference | Severity / status |
|---|---|---|---|---|---|
| M1 | Input + Apply together at 1366x768 | Stretch value and Apply visible together | Stretch, Pitch, Quality, Apply stretch, Remove stretch on one row inside the lower panel (576–716 px); summary line under it; check asserts all inside the scroller | none | **fixed** |
| M2 | Heading + "Reset" meaning | Titled group; button says what it removes | "▼ Stretch & pitch" shared InspectorGroup heading with the same rule/indent as other groups; "Remove stretch" with tooltip "…play the original audio again (no render)" | none | **fixed** |
| M3 | Help image truthful | Image shows the controls named in the page and alt text | Help image shows heading, all 3 fields, both buttons and "Stretched 2.000 s → 4.000 s (192000 samples)." — matches alt text and steps 1–5 | none | **fixed** |
| M4 | All themes + 1440x900 | 7 themes + large size evidence | 7 theme shots + focus + 1440x900 present; labels readable in all; at 1440x900 the group sits under Reverse/Consolidate/Bounce, one row | none | **fixed** |
| L2 | Quality width | Content width | Select ≈175 px, content width | none | **fixed** |
| L3 | Error tone | Error style for role=alert | Code uses `ui-hint ui-tone-error`; no shot of the error state (run 1 failed before a shot of it) | evidence only | **fixed (code)**, shot → polish N3 |
| U1 | Disabled Apply contrast per theme | Disabled visibly different, still legible | opacity 0.4 vs Remove 1 in all 7; Light: grey label on light button; HC: dimmed, border kept; Pink/Gray/Studio/Hardware: clearly dimmer | none (disabled controls are exempt from text contrast; state readable) | OK |
| U2 | Focus ring | Visible keyboard focus | Pink 2 px ring around the Stretch input (focus shot); `:focus-visible` true | none | OK |
| U3 | a11y | Labels, role=status / alert | TextField/Select carry visible labels (Stretch (× length), Pitch (semitones), Quality); busy + summary `role="status"`; problem `role="alert"` | none | OK |
| U4 | Help text out of the way | No paragraphs in UI | Only labels, tooltips and one summary line | none | OK |
| U5 | Look-alike / duplicate controls | None | Apply stretch vs Remove stretch clearly different; no duplicate stretch control | none | OK |
| U6 | MainV3 styling | Lower panel dark, pink active tab underline, shared buttons | Matches (Clip tab underline, shared Button, dark panel); board has no Stretch block (Flexible tier) | none | OK |
| N1 | Engine not ready on Apply | Plain sentence + next step | Run 1: job failed and the raw internal text "engine not ready" is the problem line (store/clipStretch.ts passes `reply.error` through) | jargon, no next step; nothing changed so no data loss | **medium (new)** → polish |
| N2 | Check robustness | Check survives a failed job | Run 1 threw `TypeError … getBoundingClientRect` and printed no pass; run 2 passed — check does not wait for "Audio: ready" | flaky evidence | low (new) → polish |
| N3 | Error-state shot | Shot of problem line | none | evidence gap for L3 | low (new) → polish |
| N4 | Auto-reveal | Group reachable without hunting | At 1366x768 the group needs a scroll inside the lower panel (check scrolls the heading to top; manager decision allows) | discoverability | low (new, proposal) → polish |
| L1 / L4 / L5 | Old Clip NumberFields, Ctrl K, warp UI | — | unchanged (manager decisions) | — | deferred / 3580b |

Note (not a finding of this feature): in the run-2 shots the status bar reads "Audio: unavailable. engine stopped" after the job finished, while the earlier help image shows "Audio: ready, 48 kHz". The harness PC's audio device changed today (owner unplugged the Scarlett at 18:03), which likely explains both the engine stop and run 1. Engine behaviour is out of this task's scope.

## Standing owner rules checked
All-themes gate (7 themes read, readable), help truthful (yes), help text out of the way (yes), shared components (yes), menu row / brand / Music Video naming unchanged, review-loop cap (this is the last round; remaining items in queue-hold, none in queue/).

## Follow-ups
- planning/queue-hold/35801c-FIX-DAW-E9-polish.md (N1 medium, N2–N4 low). Manager re-queues it.
- L1, L4, L5 unchanged (3580b / later polish).

## Not done / deviations
- No product code changed (review task). The run-1 failure was not reproduced on purpose; one re-run was used to tell a flake from a regression.

## Commits
- this report + polish file + shots (see CODEX-LOG line).
