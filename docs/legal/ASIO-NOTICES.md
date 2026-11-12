# ASIO branding, trademark and notice requirements

Status: **prepared, not shipped.** Nothing in this file appears in any build until `planning/legal/ASIO-EXECUTED` exists (owner confirms the Steinberg countersignature) and the build has `JUCE_ASIO=1`. Default and public builds keep "ASIO: not available in this build" and show none of the text below.

Sources read (SDK folder, git-ignored, never committed): `Steinberg ASIO Usage Guidelines.pdf` (SDK 2.3.4, 16.10.2025, 4 pages; read in full). `Steinberg ASIO Licensing Agreement.pdf` could **not** be rendered in this environment (no PDF page renderer), so the agreement's own in-product credit terms are **TODO: owner or a session with a PDF renderer must read it and fill the "Agreement" section**. This file is a summary, not legal advice; the PDFs govern.

## Required wording (guidelines p4, section 15)
- Attribution, exactly: `ASIO is a registered trademark of Steinberg Media Technologies GmbH.` Required in **all product credits and documentation** (REQUIRED).
- The **first use** of "ASIO" in any product-related material carries the ® symbol: `ASIO®` (REQUIRED).
- Never create variants or blends ("ASIOd", abbreviations), never stylise "ASIO" or merge it into our brand or logo (sections 6, 10, 13). "ASIO" in a company name or company logo is prohibited (7, 10). Plain-text "for ASIO" style compatibility wording is allowed with the logo nearby (6).

## Where the logo / attribution must appear (guidelines section 1, p1-2)
| Surface | Rule | Level | Our plan |
|---|---|---|---|
| Product UI (About box or equivalent) | Logo **should** appear; if space is insufficient the attribution text is used | should | About credit line (below), ASIO-enabled builds only |
| Digital distribution, ASIO activated manually (our case: user picks the ASIO driver) | Logo must appear in **every dialog that enables/configures ASIO** | must | Settings > Audio device setup (Driver list and ASIO rows) shows the logo or, if too small, the attribution |
| Digital distribution, ASIO on by default | Logo in About box and/or splash | must | Not our case; ASIO stays opt-in |
| Documentation, online help | Logo included in all forms of documentation; if space prohibits, the section 15 attribution | must | Help pages that mention ASIO carry the attribution line (below) |
| Websites | Logo on **every** page referencing or promoting the product using ASIO (a footer or imprint alone is not enough) | must | Applies when a public site exists; none now |
| Marketing / advertising | Logo, or attribution where space is limited | must | Applies when any exists |
| Legal / imprint pages | Logo or trademark notice | must | Add to the legal/credits page when ASIO ships |
| Packaging | Logo on physical packaging | must | Not applicable (download only) |
| Videos (titles, on-screen mentions) | Logo in the video and on the hosting page | must | Applies to tutorial/marketing videos naming ASIO |
| Compatibility claims ("Compatible with 64-bit ASIO") | Product must really be built with the SDK; logo on the same page/surface | must | No such claim until ASIO ships |

## Logo rules
- Official logo is the black "ASIO COMPATIBLE" tile with the line "ASIO is a registered trademark of Steinberg Media Technologies GmbH", in three allowed forms: with the line under the tile, with the line to its right, or the logo box on its own (p3-4; the text may be in any common font).
- Use it **unaltered**. The guidelines give no sizes or clear-space values (TODO: ask `reception@steinberg.de` (section 16) if exact minimum size or clear space is needed; do not invent numbers).
- Logo files ship in the SDK folder: `native\third_party\ASIO-SDK_2.3.4_2025-10-15\ASIOSDK\Steinberg ASIO Logo Artwork\` (seen: `ASIO-compatible-logo-Steinberg-TM-BW.pdf`). **Path recorded only; not copied into the repo.**

## Prepared text (OFF until the release checklist passes)
- About box / credits line: `ASIO® is a registered trademark of Steinberg Media Technologies GmbH.` (plus the logo where there is room).
- Help footer for pages that name ASIO (for example `docs/help/music/devices.md`): the same line.
- Wording rule for UI and help: write "ASIO" in plain text, never "ASIO driver pack" style product names that merge it into our brand; the Mirage name is never combined with ASIO.
- Gating: the strings must be compiled or loaded only when the build reports ASIO as available (the same flag that turns on the ASIO entry in the Driver list). Default builds show "ASIO: not available in this build". No About box source file exists yet in `src/`; when one is added, the ASIO line goes behind that flag.

## Agreement
TODO: summarise any in-product credit, notice, version-reporting or distribution obligations from `Steinberg ASIO Licensing Agreement.pdf` (not readable in this session). Status of signature: `planning/legal/ASIO-STATUS.md`.

## Release checklist for the first build that ships ASIO (all must be true)
1. `planning/legal/ASIO-EXECUTED` exists (owner confirmed countersignature).
2. Agreement section above completed and any extra notice obligations implemented.
3. About/credits line with ® first use and the section 15 attribution shown in the ASIO-enabled build only.
4. Logo (or attribution where space is short) shown in every dialog that enables or configures ASIO.
5. Every help page, tutorial and video that names ASIO carries the logo or attribution.
6. `docs/THIRD-PARTY-AUDIO.md` ASIO row updated from "pending" to the executed agreement, and the installer/notices include the attribution.
7. Release build compiled with `JUCE_ASIO=1`; the SDK files are not in the repository or the source archive.

## Manager: owner decision
- May the logo artwork be redistributed inside our repository or installer (needed to display it)? The guidelines do not say; confirm with Steinberg or the agreement before copying any artwork.
- Owner to provide a read of the Licensing Agreement (or confirm a session can render PDFs) to complete the Agreement section.
