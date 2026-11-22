# Deferred past shipped 1.7.0 Live Studio core first slice (manager places later)

Preserve acceptance from `roadmap/drafts/1.7.0/`, ADDENDUM-LIVE-STUDIO / LIVE-PLUS, and PLAN 4300 backups; do not invent a second capture/live pipeline or embed OBS/libobs when activating.

## Later map rows / Live depth

| Item | Why deferred |
|---|---|
| Real virtual-camera OS adapters (Windows camera-device registration/driver, macOS signed camera extension, Linux loopback module); receiving-app geometry/colour/fps measurement | Needs signed driver/extension, paid SDK or purchase: owner decision. Interface, null sink, safety coupling shipped in LIVE-virtual-cam; platforms report unavailable |
| RTMP/RTMPS broadcasting, platform keys, stream health, adaptive bitrate, private test stream | **1.7.1** Live broadcasting — no network program send in 1.7.0 |
| OBS scene-collection import (G9-LIVE-1); never executes OBS plugins | **1.7.1** |
| RTSP/SRT network sources; NDI receive | Later Live / licence review |
| Live Studio pro: Studio Mode, transitions, ISO, captions, auto-switch, graphics, soundboard, Stream Deck, guests, instant replay | **1.8.6** / PLAN 5040 |
| Live integration: show control, production timeline, post-stream package, optional obs-websocket | **1.8.22** / PLAN 5680 |
| Live setlist / backing-track / radio playout (DEFERRED-FEATURES rows) | Later Live / demand |
| Full PF2-6 network failover / backup ingest | Broadcast side (**1.7.1+**) |
| Dedicated Live process beyond owner-approved addendum scope / new engine programme | Needs recorded process/engine gate if activation exceeds addendum |

## 1.7.0b / activation split candidates

If LIVE-scenes-sources is oversized at activation: keep LIVE-contract + LIVE-scenes-sources (+ UIREVIEW) + LIVE-privacy (+ UIREVIEW) + LIVE-browser (+ UIREVIEW) in 1.7.0; move LIVE-filters, LIVE-templates (± UIREVIEW), LIVE-blur-frame, and/or LIVE-virtual-cam to **1.7.0b** with its own REVIEW/QA/PREP/R. Preserve all acceptance.

Draft mega-pack extras not counted in the map parenthetical (manager may place after core):

| Draft Id | Scope | Proposed |
|---|---|---|
| LIVE70-teleprompter / screen-webcam extras beyond Stage 1 | NF-13 | **1.7.0b** or Documents+Live follow-up |
| LIVE70-rehearsal (LV-13a) | Local rehearsal without going live | **1.7.0b** (local-only; no network) |
| LIVE70-source-watchdogs (PF2-6 core) | Safe-scene / freeze / reconnect | **1.7.0b** if not absorbed into LIVE-scenes-sources |
| LIVE70-send-to-live-video (CX-5) | Send-to Live/Video | After core writer proven |
| LIVE70-PQ8 / hygiene / i18n / demo / benchmark | Support | Fold into PREP/QA or place as soft support tasks — do not inflate feature count past 8 |

## Purchases / signing / drivers / GPL (never work around)

| Item | Why deferred | Owner decision |
|---|---|---|
| Virtual camera **signed kernel driver** / paid driver SDK / code-signing cert purchase | Purchase / signing / driver install | yes |
| Paid cloud hosting / AWS live services | No hosting/AWS/paid services | yes if ever |
| GPL / libobs / AGPL embedding in product builds | Licensing review + owner agreement | yes |
| Anti-cheat bypass / DRM / protected-content bypass | Forbidden | n/a (never) |
| ASIO / AAX on Live audio path | Out; OS/WASAPI + non-blocking DAW tap only | n/a |

**Codex decision (virtual camera):** LIVE-virtual-cam ships a **licence-clean user-mode** adapter where the platform allows it, with honest unavailable messaging otherwise. Kernel-driver / paid-SDK / signing paths stay in this file until the owner decides — never purchase/sign in an agent session; never claim three-platform vcam without evidence.

## Owner-attended real-device (manager → queue-hold)

| Proposed Id | Purpose |
|---|---|
| LIVE-HW-owner | Real camera / mic / screen / multi-monitor / vcam-receiver matrix; `Owner-present: yes`; QUIET when measuring; never change drivers/settings. CI keeps null-device paths from feature tasks. No streaming endpoints required for 1.7.0. |

## Map rows not started this cut

| Map milestone | Proposed ship |
|---|---|
| Live broadcasting | **1.7.1** |
| Live Studio pro | **1.8.6** |
| Live Studio integration | **1.8.22** |

Draft Ids 4305–4349 / LIVE70-* remain reference; do not double-queue under 1200*.
