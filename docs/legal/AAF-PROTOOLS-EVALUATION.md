# AAF export and "Send to Pro Tools" — evaluation (FEATURE-timeline-interchange, 2026-11-11)

Status: **evaluation only; nothing shipped.** No SDK was downloaded, built or linked; no account was created. This is not a legal conclusion. Every licence statement below is marked **unverified** (from prior knowledge, not checked against the primary source in this session) and must be confirmed from the licence text itself before any use.

## Why AAF

OTIO, FCP 7 XML and EDL (shipped in `src/main/interchange/`) cover Resolve, Premiere and most editors. Pro Tools and Avid Media Composer import AAF (and Pro Tools also OMF). Without AAF, a Pro Tools user gets the mix as audio files or stems (Music Studio export), not an editable session.

## Options

| Option | What it is | Windows build | Licence (unverified) | Fit |
|---|---|---|---|---|
| A. AMWA AAF SDK (C++) | Reference implementation of AAF read/write, maintained by AMWA | CMake; Windows builds exist upstream; not tried here | "AAF SDK Public Source License" (custom, permissive-style, includes attribution/notice terms) — **unverified** | Native DLL to load from main; large API; we would write a thin writer for clips + audio levels. |
| B. pyaaf2 (Python) | Pure-Python AAF reader/writer; used by OpenTimelineIO's AAF adapter | Pure Python | MIT — **unverified** | Needs a Python runtime we do not ship; the OTIO AAF adapter maps OTIO → AAF directly from our `.otio` output. |
| C. Port the AAF subset we need to TypeScript | Write the compound-file (structured storage) + AAF object model subset for sequences of source clips | n/a | Our code; AAF spec terms still to confirm — **unverified** | Most work and most risk (Pro Tools is strict about AAF structure); no external dependency. |
| D. Pro Tools Scripting SDK (PTSL) | Avid's gRPC scripting interface to a running Pro Tools (import files, create tracks, open sessions) | Client is any gRPC language; Pro Tools must be installed and running | Free, but requires an Avid developer account and accepting Avid's agreement — **unverified** | A "Send to Pro Tools" could import our rendered stems + markers into an open session. Needs an account (owner) and a Pro Tools install to test (not on this PC). |

## Recommendation (engineering, not legal)

1. **Short term:** none of A–D ships. For Pro Tools today, the supported path is Music Studio's stem export plus this timeline's markers.
2. **Next step for AAF:** option B as a *spike* outside the product (a script that converts our `.otio` with the OTIO AAF adapter), imported into Pro Tools / Media Composer by someone who has them, to learn which AAF details Pro Tools insists on. If it works, decide between A (native, no Python) and C (own code) with that knowledge.
3. **Pro Tools Scripting SDK (D):** owner decision needed (Avid developer account + agreement). Not started.

## Owner / licence items (see planning/roadmap/DEFERRED-FEATURES.md)

- Confirm the AAF SDK Public Source License text and its notice obligations (option A).
- Confirm pyaaf2 / OTIO AAF adapter licences (option B) and whether a Python runtime may ship.
- Avid developer account and PTSL agreement (option D): owner only.
- No Pro Tools or Media Composer is installed on the test PC, so no AAF import can be verified here.
