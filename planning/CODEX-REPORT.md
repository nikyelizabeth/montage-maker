# CODEX-REPORT: PROTO-live-frame-sharing-spout

Agent: claude-opus
Result: done

Journey status: no journey stage changes (prototype + design only; shipped app untouched).

Clean-room Spout2-protocol sender/receiver prototype (planning/app/checks/spout-proto/, D3D11, separate processes) measured on RTX 4080:
1080p60 and 2160p60, direct and via the Electron NT-handle bridge, 360 frames each, 0 gaps, 0 bad stamps; GPU share copy 0.01 ms (1080p) /
~0.05 ms (4K) per frame; latency median 1.3-1.6 ms (p95 <= 2.8 ms). CPU readback baseline 1.48 ms (1080p) / 7.60 ms (4K) per frame.
Test: spout-bench.test.mjs tests 1 pass 1 fail 0. OBS receive untested (OBS installed without Spout2 plugin; nothing installed).

Design: planning/design/LIVE-FRAME-SHARING.md (helper process `mm-frame-share`, vendor SpoutDX, privacy defaults, audio options, NDI/virtual camera/Syphon relation).
Recommended slot: 1.7.0 Live Studio core. Licence row C9 in docs/legal/LICENCE-ACTIONS.md.
Follow-up (gated, new helper process): planning/queue-gated/3514pb-FEATURE-share-picture-spout.md.
Full report: planning/reports/PROTO-live-frame-sharing-spout.md.
