# Capture platform parity

Honest labels for which capture APIs are tested, unverified or deferred. Mirage never shows a control that claims an unbuilt or untested adapter works.

## Matrix

| Platform | API | Status | Note |
|---|---|---|---|
| Windows | Chromium display-media (monitor / window / region) | tested | Path-B recorder + null-device CI; real screen grant still needs owner-present evidence. |
| Windows | Windows Graphics Capture (game) | tested | Stub probes in CI; real-title run not claimed without owner-present evidence. |
| Windows | DXGI desktop duplication (game fallback) | tested | Same owner-present rule as Graphics Capture. |
| macOS | ScreenCaptureKit | deferred | Full native adapter not shipped. No product control claims it works. |
| macOS | Chromium display-media | unverified | Not run in this worktree. |
| Linux | PipeWire portal | deferred | Full native adapter not shipped. No product control claims it works. |
| Linux | Chromium display-media | unverified | Not run in this worktree. |

## Reading the labels
- **tested** — automated or labelled checks exist for that path (still read the note for real-device gaps).
- **unverified** — code may exist elsewhere; this product has no labelled run.
- **deferred** — deliberately not built in this cut (see planning deferred list for ScreenCaptureKit / PipeWire).

Capability register ids look like `capture:win32:wgc` (see `src/shared/captureParity.ts`).

Tests: `test/capture-trim.test.ts` (parity section).
