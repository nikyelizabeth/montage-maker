# Deferred / later (criteria preserved — not dropped)

From PLAN-1.6.14-expand. Manager may create follow-up proposed folders; do not silently delete acceptance.

## Explicitly out of this Shared-colour pack

| Id | Item | Notes |
|---|---|---|
| DOLBY-V | Dolby Vision metadata/trims | Licence + business case; deferred in inventory |
| FMT-1 delivery | 4K/8K / 10–12-bit delivery expansion | **1.8.13** / measured **1.9.0** — this pack = HDR grading integrity only |
| RES-32K | 16K/32K offline | **1.8.14** Extreme resolution |
| Image Studio depth | VDM/layers/masks/brand-kit rounds beyond shared colour ops | **1.7.2+** / studio plans; consume shared colour ops here |
| Live Studio colour UI | Live consumers of shared ops | **1.7.0+** |
| Analysis/UX R14 | PLAN-1.6.12-expand `04-R14-analysis-ux/` | **rename away from 1.6.14** — not Shared colour |
| G-DATA / G-MIGRATE production | Replace project store / convert user data | needs owner/manager gate |
| G-MEDIA / G-GPU production | libav sole path / GPU compositor sole path | E03 never auto-approves; ENG-P gated |
| SDI/HDMI vendor SDKs | Reference monitor cards | Only if licences allow; otherwise list for owner — do not purchase |
| E06 text engine | Prerequisite conflict for CO-model/viewer | Text evaluation before 1.6.15; reconcile at activation |

## Licence / purchase blocks (DEFERRED-FEATURES pattern)

| Item | Reason | Unblocks when |
|---|---|---|
| Lensfun static link / non-replaceable | LGPL-3 proprietary policy | Dynamic+replaceable build + attribution, or own/user profiles only |
| Bundled proprietary lens DB without CC BY-SA credit | Data licence | Attribution path in DEPENDENCIES + notices |
| Unreviewed RAW decode library | Redistribution/patent risk | Owner licence review + DEPENDENCIES row |
| OCIO/ACES configs with incompatible licence | Proprietary build policy | MIT/BSD/Apache (or dynamic LGPL) configs only |
| Purchased colour panels / capture cards | No purchases by agents | Owner provisioning |
| Dolby Vision SDK | Commercial licence | Owner decision |

## Platform gaps (label honestly in tasks)

- HDR display preview: `HDR_PREVIEW_ALLOWED=false` until measured; SDR tone-map fallback remains.
- macOS/Linux keyring + basic_text missing → refuse secrets (no plaintext LUT/profile stores).
- Reference second display: full-screen secondary first; SDI/HDMI unverified until SDK licence.
- Real GPU soaks: QUIET + hw.ps1; contaminated runs invalid.

## Non-goals of this Lane C expand

- No RELEASE-MAP / queue / queue-b / queue-c mutation  
- No product code  
- No builds / npm test / qa:ui / native / GPU  
- Drafts under `planning/roadmap/drafts/1.6.14/` left as read-only source (not deleted)

## Manager: delete

- `planning/replan/proposed-tasks/_gen-1.6.14.mjs` (one-shot generator outside Owns folder; used this session)
