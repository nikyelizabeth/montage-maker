# VST3 notices and trademark rules (engineering summary)

**Not legal advice.** Source PDF (read 2026-11-09, do not redistribute verbatim):  
`native/third_party/JUCE/modules/juce_audio_processors_headless/format_types/VST3_SDK/VST3_Usage_Guidelines.pdf`  
Header on every page: *Steinberg VST Usage Guidelines (SDK Version "3.8–16.10.2025" or higher)*.

Companion: [../THIRD-PARTY-AUDIO.md](../THIRD-PARTY-AUDIO.md) (pinned SDK row).  
MIT licence text for the vendored SDK: same tree `LICENSE.txt` (Copyright (c) 2025, Steinberg Media Technologies GmbH).

No public-distribution gate is required for the VST3 **SDK** itself (MIT), unlike ASIO. Trademark/logo rules below still apply whenever the product uses or markets “VST”.

---

## 1. SDK pin (this tree)

| Field | Value | Source |
|---|---|---|
| Upstream URL | `https://github.com/steinbergmedia/vst3sdk` | `JUCE_UPSTREAM.txt` (no git tag recorded) |
| SDK version string | **VST 3.8.0** | `pluginterfaces/vst/vsttypes.h` → `kVstVersionString` |
| Guidelines applicability | SDK Version **"3.8–16.10.2025" or higher** | Usage Guidelines header |
| Vendored via | JUCE **9.0.5** at `…/format_types/VST3_SDK` | JUCE tree |
| Licence | **MIT** | `LICENSE.txt` |
| JUCE note | Two clang-tidy suppressions marked `// JUCE MODIFICATION` in stringconvert sources | `JUCE_UPSTREAM.txt` |

**Pin for docs/SBOM:** `VST 3.8.0` (no tag in `JUCE_UPSTREAM.txt`; do not invent a git SHA).

---

## 2. MIT obligations (required when the SDK is redistributed)

From `LICENSE.txt` (summarised):

| Obligation | Required? | Notes |
|---|---|---|
| Keep the copyright notice + permission notice in all copies / substantial portions | **Required** | Ship in About → Licences and third-party software (`src/shared/notices.ts`) when hosting links the SDK |
| No warranty | Stated | Keep “AS IS” sense in the notice licence field |
| Public-release gate for MIT VST3 SDK | **Not required** | Unlike ASIO |

Prepared About / notices entry (apply when VST3 hosting links; see §4):

```text
Name: Steinberg VST 3 SDK
Use: VST3 plug-in hosting (instruments and effects) in the audio service / plugin host
Licence: MIT; Copyright (c) 2025, Steinberg Media Technologies GmbH. Permission notice included below / in docs/legal/VST3-NOTICES.md. VST is a registered trademark of Steinberg Media Technologies GmbH.
Source: https://github.com/steinbergmedia/vst3sdk and the vendored LICENSE.txt under native/third_party/JUCE/…/VST3_SDK/
```

Full MIT text to keep with the distributed notices (from vendored `LICENSE.txt`):

```text
MIT License

Copyright (c) 2025, Steinberg Media Technologies GmbH

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 3. Trademark / logo rules (Usage Guidelines summary)

Page numbers refer to the 4-page PDF above. **R** = required when you use the mark/logo as described; **O** = optional / conditional; **X** = prohibited.

### 3.1 Required trademark attribution (p. 4 §15) — **R**

Exact wording from the guidelines:

> VST is a registered trademark of Steinberg Media Technologies GmbH.

Also **R**: the first use of “VST” in any product-related material must include the ® symbol.

**Where it must appear (p. 4 §15):** in **all product credits and documentation**.

**Where the logo or this attribution must appear when you display the logo or refer to the VST trademark (p. 1 §1):**

| Surface | Rule | Req |
|---|---|---|
| Physical packaging | VST Compatible Logo clearly on packaging | **R** if shipping physical packs |
| Websites promoting a product using/created with the SDK | Logo on **every** such page (footer/imprint alone is **not** enough) | **R** |
| Documentation & manuals (PDF, print, data sheets, online help) | Logo in all forms; if space prohibits, the §15 attribution instead | **R** (logo or attribution) |
| Marketing / advertising | Logo unless spatial limits → attribution | **R** |
| Product UI About Box / equivalent (help menu, splash) | Logo **should** appear; if space insufficient → attribution notice | **R** (logo preferred, attribution fallback) |
| Legal / imprint pages referencing VST | Logo or trademark notice | **R** |
| Spatial limits (banners, gadgets) | Text “VST” + copyright/attribution may be used | Exception |

### 3.2 “VST Compatible” logo (pp. 1–4) — **O** to choose; **R** rules if used

- Choosing to display the logo **or** refer to the VST trademark triggers §1 placement rules (**R**).
- Official logos only (p. 3–4 §14). **Do not alter** them.
- Minimum print sizes (**R** if logo used): **20 × 18.7 mm** and **15 × 10 mm** variants as provided; respect in digital and print.
- Using the word “VST” in a standard font to denote compatibility is allowed (packaging, websites, product names) **if** the Compatible Logo appears in relevant adjacent context (p. 1 §2) — **R** for that adjacency when claiming compatibility this way.

### 3.3 Compatibility claims (p. 1–2 §3) — **R** if claimed

Statements such as “Compatible with 64-bit VST” only if:

- the product is actually compatible and was developed using the VST SDK, and  
- the VST Compatible Logo is shown near the claim on the same page/surface.

### 3.4 UI / marketing wording (allowed vs not)

| Topic | Guidance | Pages | Req |
|---|---|---|---|
| Say **“VST3 plug-ins”** / compatibility in plain text | Allowed; do not imply Steinberg endorsement beyond compatibility | §2–3, §6 | OK |
| Product names | Plain text e.g. “… for VST”; logo in immediate proximity; do not stylize “VST” into the brand mark | §6 | **R** if used |
| Company name containing “VST” | **Prohibited** | §7 | **X** |
| Company logos containing “VST” | **Prohibited** | §10 | **X** |
| Product logos | Only per §6 | §10 | conditional |
| Modified terms (“VSTi”, blends, derivatives) | **Prohibited** | §13 | **X** |
| Domains / social / categories / videos | Allowed only with compatibility sense + logo rules on the channel/pages/frames | §8–9, §11–12 | conditional |

**Product rule of thumb for Montage Mirage:** prefer user-facing “VST3 plug-ins” (compatibility), never suggest Steinberg makes or endorses Mirage; always keep the §15 attribution in About/credits and help when VST is mentioned.

---

## 4. About / credits text source (VST line)

**Status 2026-11-09:** VST3 hosting is **not** linked in the shipping audio-service graph yet (`test/notices.test.ts` still asserts no VST notice). Prepared copy below is the About/credits source for builds that host VST3.

### 4.1 Trademark line (About box / Licences panel) — apply when hosting ships

```text
VST® is a registered trademark of Steinberg Media Technologies GmbH.
```

(First on-screen “VST” in product material uses ®; the full sentence above matches §15 and may omit repeating ® on later mentions.)

### 4.2 `notices.ts` entry (paste when hosting links; flip the “no VST” test the same change)

```ts
{
  name: 'Steinberg VST 3 SDK',
  use: 'VST3 plug-in hosting (instruments and effects)',
  licence:
    'MIT; Copyright (c) 2025, Steinberg Media Technologies GmbH. VST is a registered trademark of Steinberg Media Technologies GmbH.',
  source:
    'https://github.com/steinbergmedia/vst3sdk (vendored LICENSE.txt under native/third_party/JUCE/…/VST3_SDK/; see docs/legal/VST3-NOTICES.md)',
}
```

Do **not** add this entry while the host is unlinked: that would claim redistribution the binary does not perform. Wire it in the hosting task (Owns must include `src/shared/notices.ts` and `test/notices.test.ts`).

### 4.3 Optional logo in About

**O** preferred by Steinberg in About; if space is tight, the §15 attribution alone meets the fallback (**R**). Logo assets are Steinberg-provided; do not invent or redraw. Shipping the logo is a separate UI asset task.

---

## 5. Checklist when VST3 hosting lands

1. Add the §4.2 notice to `src/shared/notices.ts` and include the MIT block (or a clear pointer that the About UI shows full licence text).
2. Update `test/notices.test.ts` to **require** the VST3 notice (replace the current “no VST” assertion).
3. Show the §4.1 trademark line in About / credits for builds with hosting enabled.
4. Help pages that say “VST” include the attribution once (this file + [plugins help](../help/music/plugins.md)).
5. Marketing/site pages: logo or attribution per §1; no company-name misuse.
6. Refresh `docs/THIRD-PARTY-AUDIO.md` Redistributed cell to **Yes** when the binary links the SDK.
