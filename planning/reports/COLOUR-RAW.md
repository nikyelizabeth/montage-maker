# COLOUR-RAW report
Agent: claude
Result: partial (checkpoint 1 only: licence matrix done, decoder deferred; no code changed)

## Journey status
No journey changes. Camera RAW stays rejected with the existing "unsupported" message (`UNSUPPORTED_IMAGE_EXTS` in `src/shared/stillGif.ts:41`). No regression.

## Checkpoint 1: licence matrix

| Candidate | Licence | Fit for proprietary build | Blocker / obligation |
|---|---|---|---|
| LibRaw (C++) | LGPL 2.1 or CDDL 1.0 (dual) | Possible only as a separate, replaceable DLL, with notices | Need a pinned source, our own build (MSVC/MSYS2) and a thin N-API or child-process binding. Not present in the repo. |
| npm `libraw` 0.1.4 (node-libraw) | MIT wrapper over LibRaw | No | Last published 2022-06-19, abandoned, needs a native toolchain build, and it bundles or links LibRaw in a way I could not verify. Electron ABI rebuild untested. Not adopted. |
| Adobe DNG SDK | Adobe's own SDK licence (not an OSI licence) | Unverified | Needs a licence review and an agreement. It covers DNG only, not CR2/NEF/ARW. Agreement/purchase is owner-only, so I did not pursue it. |
| OS decode (Windows WIC + Raw Image Extension) | Microsoft codec, user-installed | Not controllable | Depends on the user's installed codecs. Only works on Windows, and cannot run in a headless render. Not suitable as the engine. |
| dcraw / RawTherapee / darktable libs | GPL | No | GPL is forbidden in product builds (CURRENT-RULES section 9). |
| sharp/libvips | Own build has no RAW loader (libvips needs libraw or ImageMagick) | No | Nothing to enable. |

## Decision (Codex decision, safest option)
The only licence-clean route is a self-built dynamic LibRaw DLL plus our own binding. That is a native build and packaging task with a pinned source and notices, and CURRENT-RULES says to prefer it only when replaceability and notices are met. I can't show that this session, so I **defer the decoder** and keep the interface untouched. No GPL code was added, nothing was purchased, and no legal conclusion is drawn.

Camera RAW patent and licence landscape: **uncertain / untested**. I did not research it, and I make no claim about it.

## Changes
- `planning/roadmap/DEFERRED-FEATURES.md`: row added (see below).
- `planning/queue/0600z0b-COLOUR-RAWb-libraw-dll.md`: follow-up task.
- No code, no tests, no docs/DEPENDENCIES.md change (nothing was adopted).

## Tests
None run, because no code changed.

## Follow-ups
`0600z0b-COLOUR-RAWb-libraw-dll.md`: build LibRaw as a replaceable DLL and decode RAW stills.

## Deviations
Checkpoints 2 and 3 not done, because the task text makes the licence checkpoint a precondition for code.
