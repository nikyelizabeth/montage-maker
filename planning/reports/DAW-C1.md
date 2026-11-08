Task: DAW-C1 · Result: done

Changes:
- `src/shared/music/channelLayout.ts` (new): speaker roles (L, R, C, LFE, Ls/Rs, Lss/Rss/Lrs/Rrs, Lw/Rw, Lsx/Rsx, height Ltf/Rtf/Ltm/Rtm/Ltb/Rtb/Lts/Rts); layouts of kind `speakers` (channel list, role + optional position, or discrete index) or `discrete` (count, safe integer >= 1); `STANDARD_LAYOUTS` for mono, 2.0, 5.1, 5.1.2, 7.1, 7.1.4, 7.1.6, 9.1.4, 9.1.6, 11.1.2, 11.1.8; `defaultLayout()` = stereo (2.0); `defaultRouting(src, dst)` with documented default maps; `parseLayout`, `parseRoutingMatrix`, `parseSampleRate` for project-file input (throw `ChannelLayoutError`); sample rate value 8000..192000 Hz.
- `test/channelLayout.test.ts` (new): 16 tests (standard layouts, stereo default, custom and discrete layouts, validation, routing defaults, sample-rate bounds).
- `docs/spec/2026-11-05-limits-register.md`: new section E with rows L-28..L-34 (model values marked [repo]; WAV masks, codec ceilings, device modes, VST3 layouts marked [doc]/[hyp]/[planned]/[todo]).

Commits: 143de01 "1.6.6 DAW audio: DAW-C1 channel-layout model and routing ..." (3 files; `src/renderer/src/styles.css` and `.vscode/` left unstaged, they were already modified before the task).

Checks:
- `npm run typecheck`: passed (no errors).
- `node --import ./test/ts-hooks.mjs --test test/channelLayout.test.ts`: 16 pass, 0 fail. Two first-run failures were in my own test constants (rounded gain compared with exact √½); fixed in the test, module unchanged.
- Full `npm test` and `npm run build` not run (TASK says they run once in 3398 prep).

Agent findings: none consulted.

Deviations / open questions:
- Role layouts for 11.1.x: the two extra ear-level pair (Lsx/Rsx) and the exact nominal positions of the 9.1/11.1 roles were chosen from the usual naming; verify against ITU-R BS.2051 or the cited standard before a spatial panner uses them. Standard presets carry no nominal positions (position optional, as specified).
- Default folds use √½ (-3 dB) and 0.5 (-6 dB) coefficients; they are defaults, not a certified downmix.
- Discrete-to-discrete routing is one route per channel up to the smaller count, so a very large discrete layout routed to another large one produces a large matrix. Nothing calls it yet; a sparse "identity" form can replace it when the mixer needs it.
- L-03/L-05 (in the register) are unchanged; L-04 (the three copies of the sample-rate list) is not consolidated here.
- No HANDOFF/CHECKLIST update: DAW-C1 is not listed in CHECKLIST and does not complete a stage step.

In-app checks: none (no UI in this task).

Manual checks needed: none.
