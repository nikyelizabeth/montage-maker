# Future plans (owner-approved backlog, NOT scheduled)
Owner 2026-11-06 02:19 PT. Kept for after 1.0 (or when the owner schedules them). Never delete; planners may reference them but must not schedule them without owner approval.

| Id | Idea | Notes |
|---|---|---|
| FP-22 | Phone companion app | Phone as a camera for Live Studio, remote, send clips to the PC. Needs mobile apps (store accounts are owner purchases). |
| FP-23 | Remote control from phone/tablet | Transport, markers, mixer faders; pairs with FP-22; local network, explicit pairing. |
| FP-32 | Marketplace | Share/sell templates, presets, loops. Commercial: needs licensing, payments, moderation; after 1.9. |
| FP-33 | Plugin/extension gallery | Browse community extensions built on the 1.6.26 API; needs signing/review policy. |
| FP-34 | Web-hosted edition, DIRECTION DECIDED 2026-11-06 03:49: "web based plus desktop" (one product, two front doors: a hosted web app and the full desktop app, sharing one core, projects and account; the desktop app also acts as an optional local companion that gives the web app native powers) | Not scheduled; target after 1.0 (2.x). Desktop stays the primary product for 1.x. Readiness rules are recorded now in ARCHITECTURE-READINESS.md ("Web readiness") so desktop work does not block it. Decision work (architecture ADR + cost model) is planned in 1.9; hosting costs are owner decisions, never bought. |
| FP-35 | 3D compositing (owner 2026-11-06 04:06, "future expansion") | Import glTF/USD/OBJ objects, cameras and lights; simple 3D scene animation composited with footage; builds on shared compositing and the GPU decision; not a full 3D package. Not scheduled. |
| FP-36 | Immersive and spatial video (owner 2026-11-06 04:17, "future expansion, design compatibility early") | 180/360 equirectangular and stereoscopic projects, spatial video metadata, viewport preview, synchronized spatial audio (with immersive audio). Not scheduled; architecture keeps projection/stereo metadata and GPU-op support possible now. |
| FP-37 | Standalone Montage Runtime / headless render CLI / SDK | Owner 2026-11-09 15:23–16:20. Desktop app stays primary; Runtime = Core+Fabric with no Electron/UI/studio dependency. First proof: headless Combined render. SDK publication only after reliability + creator preference + revenue. Licensing questions in LEGAL-REVIEW-PACKET §6. Not scheduled. |
| FP-38 | Render network across the user's machines | Local multi-machine render (OpenCue as reference philosophy only). Preserve job manifests + portable project refs now; no farm product. Not scheduled. |
| FP-39 | Distributed workstation | Split UI / project service / engines across machines. Preserve global IDs, revisions, conflict detection hooks only — no CRDTs/consensus now. Not scheduled. |
| FP-40 | Universal app-connection layer | Adapters toward Blender / Resolve / Ableton / OBS (OpenAssetIO philosophy). Not a commitment to those products. Not scheduled. |
| FP-41 | Developer ecosystem / marketplace | Third-party studios/extensions via versioned platform SDK. Only after product traction (pairs with FP-32/33). Not scheduled. |
| FP-42 | SMPTE ST 2110 | Broadcast IP essence. Preserve clock-conversion boundaries in time architecture; no implementation. Not scheduled. |
| FP-43 | Open production-interchange standard (research) | Long-term research toward portable creative graphs; study only. Not scheduled. |
| FP-44 | Performance capture → offline full-quality re-render | North-star stage (c); proposed **after 1.8.22** Live integration. Per-source recording + append-only event journal + checkpoints. Not scheduled until manager/owner place it. |
