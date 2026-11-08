Task: K1d-visual-keyframes-preview · Result: partial (see planning/REPORT.md for the full report)

Commit 46ed8b9: Preview draws position/scale/rotation/opacity/crop keyframes (docked + detached monitor) with the shared sampler. typecheck clean; npm test 1708/1709 pass, 0 fail.
Parity vs export: mean diff 2.76-4.23 over 5 times (baseline 1.15); excess is a uniform ~3-level colour shift from the keyed export's yuv->rgba->yuv round trip (K1c), geometry matches. TASK.md body mentions speed/reverse/freeze, which does not match its Goal; not done.
