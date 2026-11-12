# Licence actions checklist (owner)

Generated with DOCS-SBOM-licence-inventory (2026-11-09). **Engineering facts and options only — not legal advice.**  
Companion: [SBOM.md](./SBOM.md), [LEGAL-REVIEW-PACKET.md](./LEGAL-REVIEW-PACKET.md), [../CODEC-LICENSING.md](../CODEC-LICENSING.md).

Sort order = risk for the **next public release** (see `planning/legal/PUBLIC-DISTRIBUTION.md`: drafts until `PUBLIC-RELEASE-OK`).

---

## (a) Must fix / resolve before next public release

| # | Item | Facts | Options (owner/counsel) |
|---|---|---|---|
| A1 | **GPL FFmpeg corresponding source / offer** | Shipped `ffmpeg.exe` is GPL/version3 (6.1.1 gyan essentials). Licence text is present in package notices; **exact corresponding source + build scripts/patches/dependency sources for this static binary are not archived as a verified offer**. Owner already chose option A (2026-11-09): build ffmpeg+ffprobe ourselves from pinned source and publish the source archive with every release (≥3 yrs). Task **3495f2** gates 1.6.9. | Complete 3495f2 before PUBLIC-RELEASE-OK; keep GPL notice + About text accurate. |
| A2 | **ffprobe 4.0.2 provenance gap** | `ffprobe-static` ships a **different older** GPL binary (4.0.2) than ffmpeg 6.1.1. Wrapper is MIT; binary is GPL. Source pointer for 6.1.1 must not be reused as if it covered 4.0.2. | Replace with same self-built ffprobe as A1; or stop shipping ffprobe-static and probe via the new binary; document the chosen path in CODEC-LICENSING + notices. |
| A3 | **H.264 / HEVC / AAC patent posture for distribution** | Product encodes/decodes these today (default export is H.264+AAC; HEVC offered). Via LA / Access Advance published programmes exist (see SBOM patent table). Free/beta downloads still raise distribution questions (owner 2026-11-09). OS/GPU encoders do **not** automatically settle patents. | Counsel review using [LEGAL-REVIEW-PACKET.md](./LEGAL-REVIEW-PACKET.md); decide per codec: licence, geo limit, hide encode until licensed (3514d public profile already planned), or other. **Keep codecs in product plans** until decided — do not silently remove. |
| A4 | **PUBLIC-RELEASE-OK gate** | Releases repo PRIVATE; drafts only until gate file exists. Gate requires A1–A3 (and ASIO off unless ASIO-EXECUTED). | Do not flip releases public until checklist (a) cleared. |
| A5 | **LGPL components in package (libvips / libheif)** | sharp bundles libvips (LGPL); heic-decode pulls libheif (LGPL). Notices mention them; replaceability / dynamic-link story for the asarUnpack layout needs counsel confirmation. | Confirm notices + user-replaceable native bits meet counsel’s LGPL bar, or change packaging. |

---

## (b) Owner / legal decision (not automatic engineering)

| # | Item | Facts | Decision needed |
|---|---|---|---|
| B1 | **Stay on GPL FFmpeg vs switch to LGPL-oriented build** | Current build has x264/x265 and `--enable-gpl`. LGPL build would drop or replace those libraries and needs a full capability matrix (CODEC-LICENSING option A). Owner currently prefers **keep full GPL FFmpeg** and publish source (option A / 3495f2). | Confirm stay-on-GPL + self-build; only reopen LGPL if counsel/product require it. |
| B2 | **Via LA AAC** | Published schedule has **no free unit tier** ($0.98/unit first 500k); initial fee $15k / $1k small entity; PC-software pricing exists if Via LA approves category. | Whether to seek AAC licence, use PC category, restrict AAC encode in public builds, or other — counsel. |
| B3 | **Via LA AVC/H.264** | PC software: first 100k units/yr $0 then $0.20/unit (page read 2026-11-09). | Whether Mirage fits that category; unit definition (install? update?); reporting. |
| B4 | **HEVC pools (Access Advance / others)** | FAQ: free downloads generally need a licence; exceptions exist — contact them. Multiple pools / unpooled holders. | Licence vs hide HEVC encode in public profile (3514d) vs delay HEVC marketing. |
| B5 | **JUCE revenue tier** | Starter free while revenue &lt; US$20,000 over prior 12 months; Indie/Pro paid. Audio service already redistributes JUCE 9.0.5. §2.3 vs GPL FFmpeg aggregation needs counsel. | Confirm Starter still applies; buy Indie before crossing; opt-out publicity (§10.2) if desired; counsel on GPL coexistence. |
| B6 | **Code signing (Windows / Mac)** | Unsigned builds: update checksum is integrity not authenticity (HANDOFF). Cost decision. | Purchase certs when wider distribution starts; not required to finish this inventory. |
| B7 | **EULA + privacy policy** | App needs user-facing licence and privacy text before broad distribution. | Draft/review with counsel; host with installer/About. |
| B8 | **ASIO public builds** | Agreement signed+submitted; countersignature pending. `JUCE_ASIO=0` until `ASIO-EXECUTED`. | Wait for executed PDF; never publish ASIO-enabled build before that. |
| B9 | **Electron ffmpeg.dll proprietary codecs** | Packaged Chromium DLL string-hits suggest H.264/AAC/etc. electron-builder can swap no-proprietary-codecs build (3514e tests). | Whether public builds must swap DLL; decode-only vs encode implications for patents — counsel + 3514e evidence. |
| B10 | **ProRes / Edit master (MOV)** | FFmpeg `prores_ks`; user-facing name already “Edit master (MOV)”. Apple authorization not claimed; `-vendor apl0` removed. | Whether to seek Apple authorization; trademark/display rules. |
| B11 | **Existing ≤1.6.8 public assets** | Older releases may still be visible depending on GitHub state; repo now PRIVATE. | Hide/draft/delete old public assets if any remain. |

---

## (c) Later (tracked, not blocking the inventory)

| # | Item | Notes |
|---|---|---|
| C1 | VST3 host notices + trademark guidelines | MIT SDK when hosting ships; Usage Guidelines for “VST” mark; notices task when E3 lands. |
| C2 | AV1 / VP9 / Opus “royalty-free” messaging | Keep available; never market as patent risk-free; Sisvel AV1 programme unverified in detail. |
| C3 | Demo/sample content pack | No commercial sample library in package today; licence any future pack. |
| C4 | AI/ML weights | None shipped; add SBOM row before packaging. |
| C5 | Backend codec registry / public dist profile | 3514d (1.6.10): build-time profile must not ship disallowed encoders. |
| C6 | Smart remux / OTIO / publishing plans | 3514f/g/h — capability work after legal matrix review. |
| C7 | macOS/Linux binary re-audit | This SBOM probed Windows ffmpeg/ffprobe/Electron DLL; other OS artifacts need the same treatment before those releases. |
| C8 | Refresh `npm run sbom -- --check` + DEPENDENCIES on every PQ-8 | Already a release habit; keep CycloneDX + this legal SBOM in sync. |
| C9 | Live frame sharing: Spout2 / Syphon / NDI (PROTO-live-frame-sharing-spout, 2026-11-11) | Nothing shipped. Prototype is clean-room (no Spout code). Spout2 (Lynn Jarvis, GitHub leadedge/Spout2) is published under BSD-2-Clause per its repository; **verify the licence file of the exact tag before vendoring SpoutDX**, then add a DEPENDENCIES/SBOM row and keep its copyright + licence text in notices. "Spout" name/logo use: no trademark terms found in the repository — check before using the logo. Syphon (macOS, later) is BSD-style; verify the same way. NDI is a proprietary SDK with redistribution, attribution and trademark terms: stays licence-gated (LIVE22-NDI) and is never bundled without that review. See [planning/design/LIVE-FRAME-SHARING.md](../../planning/design/LIVE-FRAME-SHARING.md). |

---

## Explicit non-actions this task

- No purchases, licence executions, or legal conclusions.
- No change to export defaults, FFmpeg binaries, or product code.
- No claim that process-separating FFmpeg from JUCE resolves copyleft interaction.
