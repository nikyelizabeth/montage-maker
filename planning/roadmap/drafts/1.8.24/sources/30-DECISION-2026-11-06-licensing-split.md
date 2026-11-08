# Owner decisions 2026-11-06 20:54 PT (recorded by the manager)

## 1. Split 1.6.12 into three releases (owner: "I agree")
- 1.6.12 = foundation + mastering (draft tasks 3601-3618 + gates)
- 1.6.13 = Combined music+video (3619-3625) + onboarding basics
- 1.6.14 = analysis/creative tools, UI/quality, rest of onboarding (3626-3644, 3680-3685)
- Every later planned release shifts up by two (old 1.6.13 AI foundation -> 1.6.15, etc.). Applied by PLAN-1.6.12 at activation (it renumbers RELEASE-MAP and the later PLAN files); nothing published changes. Keep all features; nothing is dropped by the split.

## 2. Licensing policy (owner undecided free vs paid; preserve proprietary distribution either way)
- Product builds must stay distributable as proprietary software: no GPL/AGPL code linked or bundled into the product without a licensing review AND an owner-approved agreement. LGPL only as a dynamically linked, user-replaceable library with its notices and relinking terms met. MIT/BSD/Apache/zlib fine with notices. Record every third-party licence in docs/DEPENDENCIES.md.
- Never purchase or sign anything without the owner. Agents may identify licensing contacts and required terms (from official sources) and write them in the report; no financial commitments.
- Deferral rule: a feature that cannot ship under this policy is DEFERRED, never silently removed: keep its architecture/interface, add it to planning/roadmap/DEFERRED-FEATURES.md (feature, reason, what unblocks it, owner decision needed), and say so in the report. The manager reports new deferrals to the owner.

## 3. E9 time-stretch / pitch (task 3580)
- Implement a REPLACEABLE time-stretch backend interface (one engine-side interface; backends selectable at build/run time; project data independent of backend).
- Before choosing, write a technical comparison (docs/spec/time-stretch-comparison.md) of: Signalsmith Stretch (MIT), SoundTouch (LGPL 2.1), Rubber Band (GPL v2+ / commercial licence). Criteria: audio quality (speech, music, transients, polyphonic; at 0.5x, 0.8x, 1.25x, 2x and pitch +-12 st), CPU usage, latency, usable stretch range, realtime behaviour (RT-safe, no alloc in callback), offline quality mode, future web compatibility (WASM build, size), licence fit with section 2. Use real measurements on this PC with the existing benchmark tooling; listening checks are done by objective metrics + saved comparison files, never owner by-eye/ear checks.
- Default choice must satisfy section 2 (expected: Signalsmith Stretch MIT, or SoundTouch only if dynamically linked per LGPL rules). Rubber Band is NOT bundled; keep the backend slot so it can be commercially licensed later if the comparison shows a meaningful quality advantage - write that finding and the licence contact/terms for the owner. No purchase.

## 4. Ableton Link (task 3587)
- Keep the sync integration architecture (a tempo/phase sync interface shared with MIDI clock/MTC).
- Do NOT link Ableton Link's GPL-covered code into a proprietary build without a licensing review and an appropriate agreement. Build the Link adapter behind an off-by-default build option (not in shipped builds), or defer it per the deferral rule. Identify Ableton's official licensing contact and required terms from the official Link repository/website and record them for the owner. No financial commitment.
