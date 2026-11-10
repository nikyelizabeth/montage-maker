# Deferred / later (criteria preserved — not dropped)

From PLAN-1.6.13-expand. Manager may create follow-up proposed folders; do not silently delete acceptance.

## Explicitly out of this AI-foundation pack

| Id | Item | Notes |
|---|---|---|
| AI-ROUTE | AI routing / multi-provider action planner | RELEASE-MAP / inventory → **1.6.25** / AI-A later |
| AE-7..12 | Interpolation, deflicker, smart reframe, bg removal, voice isolation QA | inventory **1.8.10** |
| SP-1-takes | Alternate take stacks usable in Video/Music | Captions/text-based editing release |
| PW-9-takes | Take-stack editor depth | with captions milestone |
| G-DATA / G-MIGRATE production | Replace project store / convert existing user data | R13f briefs only; needs owner/manager gate |
| G-MEDIA / G-GPU | libav production cutover / GPU compositor as sole path | E02 never approves G-MEDIA; ENG-P gated |
| I01 / I04 | Production migration; colour-milestone deps | unscheduled until scoped |
| Docs core editor | Full Documents studio | later; this pack = ops bridge + helpers only |
| Combined Music Video slice | PLAN-1.6.12-expand `03-R13-combined/` | **rename away from 1.6.13** — not AI foundation |

## Licence / purchase blocks (DEFERRED-FEATURES pattern)

| Item | Reason | Unblocks when |
|---|---|---|
| Bundled proprietary upscale weights | Licence/redistribution not reviewed | Owner licence review + docs/DEPENDENCIES row |
| GPL inference runtime in product process | Proprietary build policy | Separate process + review, or MIT/Apache alternative |
| Purchased cloud quota / API credits | No purchases by agents | Owner provisioning |
| Polyphonic audio-to-MIDI model | Needs verified licence-clean weights | MU8-analyse licence gate passes |

## Platform gaps (label honestly in tasks)

- macOS/Linux keyring + basic_text missing → refuse secrets (do not invent fallbacks that store plaintext).
- DirectML / Windows ML / ncnn-Vulkan: Win-first; other platforms CPU path or explicit unverified.
- Real Scarlett / GPU soaks: QUIET + hw.ps1; contaminated runs invalid.

## Non-goals of this Lane C expand

- No RELEASE-MAP / queue / queue-b / queue-c mutation  
- No product code  
- No builds / npm test / qa:ui / native / GPU  
- Drafts under `planning/roadmap/drafts/1.6.13/` left as read-only source (not deleted)
