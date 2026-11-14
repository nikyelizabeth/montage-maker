# Audio engine licence facts (fetched by the planner, 2026-11-04 15:05 PT)

Fetched from the official pages listed below on 2026-11-04. Unattended tasks cannot reach the network, so the 1.6.5 ADR task uses this file as its source and quotes the clauses copied here.

## JUCE: https://juce.com/legal/juce-9-licence/ (current EULA)

**Version and dates**
- JUCE 9 EULA, published 17 Jun 2026; page metadata shows it modified 20 Aug 2026.
- The JUCE 8 EULA (published 7 May 2024) is listed as "a previous version".

**Tiers (section 1.2).** Revenue limits are "based on revenue received or obtained by the Licensee over the previous 12 months" and include Affiliates.

| Tier | Revenue limit | Subscription | Perpetual, per user |
|---|---|---|---|
| Starter | up to $20,000 | — | free |
| Indie | up to $300,000 | $40/month | $800 |
| Pro | no limit | $175/month, 12-month minimum | $3,500 |
| Educational | — | — | non-commercial only |

**Commercial distribution**
- Section 1.9: "we grant you a worldwide, non-exclusive, non-transferable, licence to Distribute and sell Products" where you are the Owner.
- Section 1.10: if a subscription lapses, "you must immediately cease development and Distribution of a Product unless you purchase" perpetual seats.
- Section 1.17: the Framework itself may not be sold or distributed on its own.
- Section 2.3 forbids putting the Framework under open-source licences that require disclosing source.

**Other terms**
- No splash-screen requirement is stated.
- Section 10.2: RMS may publicise that you use JUCE. You can opt out by emailing info@juce.com.
- The page does not mention an AGPL option. Older JUCE versions were dual-licensed with AGPLv3; this is not confirmed for 9, so don't rely on it.

## Tracktion Engine: https://github.com/Tracktion/tracktion_engine/ (README)

**Licence**
- The README says it is "covered by a GPL/Commercial license". The GPL option is GPL-3.0, which is not usable for a closed-source app.
- There are "multiple commercial licensing tiers". Prices are on the Tracktion Developers page (engine.tracktion.com) and were not fetched.

**JUCE dependency.** The README says: "Although Tracktion Engine utilises JUCE, it is not part of JUCE nor owned by the same company." A commercial product therefore needs both a Tracktion Engine commercial licence and a JUCE licence.

## VST 3 SDK: https://github.com/steinbergmedia/vst3sdk/blob/master/LICENSE.txt

- MIT License, copyright Steinberg Media Technologies GmbH.
- The copyright and permission notice must be included in all copies.
- The VST trademark and logo are not covered by LICENSE.txt. Using the VST name or logo needs Steinberg's separate usage guidelines. This was NOT fetched; treat it as an open item.

## Not fetched (verify before shipping)

These were not fetched. The notes are from memory and must not be used as quoted facts.
- **ASIO SDK** (Steinberg): believed to be dual-licensed, GPLv3 or a proprietary licence agreement with Steinberg.
- **miniaudio:** believed public domain / MIT-0.
- **RtAudio:** believed MIT-like.
- **PortAudio:** believed MIT-like.
- **cpal:** believed Apache-2.0/MIT.
- **CLAP:** believed MIT.
- **LV2:** believed ISC.

## Implications for the ADR (planner's reading, owner decision 9: plan now, buy nothing yet)

**JUCE (+ optionally Tracktion Engine)**
- Development can start on JUCE Starter for free while revenue is under $20,000.
- Commercial sale above $20k needs Indie ($800 perpetual per seat, up to $300k revenue) or Pro ($3,500 perpetual per seat).
- Tracktion Engine adds a separate commercial licence; its price is unknown.

**Permissive stack (no licence fees)**
- miniaudio or RtAudio/PortAudio (I/O), plus our own graph, plus the VST3 SDK (MIT, hosting).
- This needs much more engine code, but has no per-seat fees.
- ASIO support would need Steinberg's ASIO licence agreement; WASAPI needs none.

The ADR must pick one of these and record the cost and the purchase needed before a commercial release under "Commercial release prerequisites".

## Ableton Link (ST4, 2026-11-12, Agent: Claude)
- Link SDK (github.com/Ableton/link): GPLv2 or later, dual licensed with a proprietary licence from Ableton. Not verified online in this session (no web access); recorded from memory of the repository's LICENSE.md/README: confirm before relying on it.
- Ableton's licensing contact per the repository README: link-devs@ableton.com (to be confirmed by the owner). Terms/fees unknown; no financial commitment made.
- Result: incompatible with proprietary distribution without an agreement. The SDK is NOT linked or vendored. **Needs owner**: decide whether to request Ableton's commercial licence. Deferred in planning/roadmap/DEFERRED-FEATURES.md.
- Built instead (our own code, no Link code): the backend interface and simulated-peer convergence model in src/shared/music/tempoSync.ts (off by default, peer count, local-subnet rule, tempo clamp), tested in test/tempoSync.test.ts. A Link adapter would implement TempoSyncBackend.
