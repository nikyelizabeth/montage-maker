## STATE (updated 2026-11-21T01:30-08:00 by claude-opus)
Last commit: e23a7beff 1.6.22 FIX-LAY-pip-review-b: waiting (9th) - PipTemplatesFields.tsx still only on lane-b
Done: none (dependency check only, ten times; lane-b 2754284eb still not integrated; ALERT-A-waiting-loop-FIX-LAY-pip-review-b.md written)
Next action: wait until LAY-pip (lane-b b5aea4847, latest 2754284eb) is integrated on develop, i.e. src/renderer/src/components/PipTemplatesFields.tsx exists, then start cp1.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Overlap-ok: yes
Model: opus
Id: FIX-LAY-pip-review-b
Release: 1.6.22
Lane: A
Size: small
Depends: LAY-pip integrated on develop (src/renderer/src/components/PipTemplatesFields.tsx exists on develop; lane-b commit b5aea4847)
Owns: planning/app/checks/lay-pip.mjs; planning/app/shots (lay-pip-*); docs/help/video (lay-pip images + picture-in-picture.md); planning/reports/FIX-LAY-pip-review-b.md; src/renderer/src/components/PipTemplatesFields.tsx; src/renderer/src/components/LayersPanel.tsx (Place select only); src/renderer/src/store/pipTemplates.ts; src/shared/commands.ts (one PiP command entry); test/layers.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; unrelated Inspector sections; preview toolbar layout
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/layers.test.ts; harness check via planning/hw.ps1 check planning/app/checks/lay-pip.mjs 1366x768
Patent: none

# Goal
Remainder of FIX-LAY-pip-review (0900b21a). That task could not shoot anything: the LAY-pip code was only on lane-b (b5aea4847), not on develop. Check first: if `src/renderer/src/components/PipTemplatesFields.tsx` is still missing on develop, stop with `Result: waiting` (LAY-pip lane B merge).

# Checkpoints
1. Inspector PiP section (Advanced, Selection tab) at 1366x768: scrolled into view (`[data-testid="pip-templates"]`.scrollIntoView), size select focused/open. Write to `lay-pip-inspector-1366x768.png` (do NOT overwrite `lay-pip-1366x768.png`, it is the help image source). Done when the PNG is Read and shows Inset size S/M/L, Add Top left..Bottom right, Side by side, Top/bottom.
2. Layers Place select (`[data-testid="layer-placement"]`) with an overlay layer selected, showing the Basic + "Picture-in-picture (S/M/L)" optgroups (native selects do not render open in a capture: list the option/optgroup labels from the DOM in the check JSON and shoot the select focused). Done when the PNG is Read and the JSON lists the optgroups.
3. Inspector PiP section in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast): `lay-pip-inspector-<theme>-1366x768.png`. Fix any unreadable/invisible control with tokens only. Done when every PNG is Read.
4. Registry gap (found in 0900b21a): Inspector "Add <corner>" calls `addPipPanel` directly, Layers Place calls the layer `set(..., 'Layer: <label>')`, and src/shared/commands.ts has no PiP entry, so Ctrl K finds nothing for "Picture-in-picture". Add ONE registry command (e.g. `video.pip.addCorner`, title "Picture-in-picture: add corner panel", keywords pip/inset/corner) that runs `addPipPanel` for the selected scene with the default size, and route the Inspector buttons through it. Layers Place stays a layer-placement action (it moves an existing overlay layer, it does not add a panel): document that in the report as two different actions, not a duplicate. Record the undo label of each. Done when Ctrl K shot `lay-pip-ctrlk-1366x768.png` is Read and shows the command, and layers.test.ts + typecheck pass.
5. Help: docs/help/video/picture-in-picture.md mentions the Ctrl K entry. Copy the inspector shot with `npm run help:shot`.

# Manager decisions (from 0900b21a, claude-opus)
- Preview-toolbar right-edge clipping at 1366x768 is PRE-EXISTING, not LAY-pip: b5aea4847 touches no preview-toolbar code (only LayersPanel Place select, PanelVisibility mounting PipTemplatesFields, store/pipTemplates, shared/montage/layers, fxPresetBrowser). Do not fix it here.
- Layers Place (moves an existing overlay layer) and Inspector Add corner (adds an empty panel) are different operations; only the Inspector one becomes the registry command.
- Review-loop cap: this is still the one fix round (continuation of 0900b21a). `0900b21b-UIREVIEW-LAY-pip` follows it.


## Runner 2026-11-20T22:31:37: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.



## Moved from lane B (2026-11-20T23:21:36)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.
