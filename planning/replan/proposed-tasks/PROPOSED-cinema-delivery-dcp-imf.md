# Proposed tasks: cinema delivery (DCP / IMF)

From FEATURE-jpeg2000-and-cinema-delivery (3514m), Part B. Plan: planning/design/CINEMA-DELIVERY.md. Recommended release: 1.6.14 (Shared colour model, PW-2 OCIO/ACES). The manager places these (numbering in the 1.6.14 range, after its OCIO pipeline task). Nothing is bought or installed; validators (ClairMeta, Photon) run only if already present or are fetched by the owner.

Common headers for each: Model: opus, Agents: claude-opus, Lane: A, Must-not-touch: existing export defaults, project format, public-safe allow-list (jpeg2000/openjpeg stay private until counsel answers packet items 38/41).

## P-DCP-1 OpenJPEG cinema codestreams (medium)
Depends: 1.6.14 OCIO output-transform task; 3514mb.
Owns: scripts/ffmpeg (private profile: enable libopenjpeg), docs/DEPENDENCIES.md, docs/legal (notices, SBOM), src/shared/jpeg2000.ts, src/shared/codecBackends.ts (backend `libopenjpeg`), tests.
1. Re-read OpenJPEG LICENSE (BSD-2-Clause) and record it; add to the private build + corresponding-source archive. Done when `ffmpeg -encoders` lists libopenjpeg and `npm run ffmpeg:audit` passes private and public-safe (public-safe must NOT contain it).
2. DCI 2K/4K profile args (`-profile cinema2k|cinema4k`, `-cinema_mode`, rate per frame). Done when a noisy 2048x1080 24 fps X′Y′Z′ test encodes every frame ≤ `dciMaxFrameBytes(24)` and the codestream header shows the cinema Rsiz (ffprobe / byte check in test).
3. X′Y′Z′ from the OCIO output transform. Done when it matches `dciCodeValues` within 1 code on the test colours used in test/jpeg2000.test.ts.

## P-DCP-2 AS-DCP track files (large)
Depends: P-DCP-1; asdcplib licence re-read and verified BSD-3-Clause; manager OK for one new helper executable (it is a new process: if the manager rules it "new architecture", write a decision brief and stop).
1. Build asdcplib as `mm-asdcp` helper (no network), notice in DEPENDENCIES. Done when the helper writes a frame-wrapped JPEG 2000 picture track file from a .j2c sequence.
2. 24-bit 48 kHz PCM sound track file (5.1 channel order L R C LFE Ls Rs; stereo → L/R). Done when both track files have matching edit rate and duration.
3. Validation. Done when ClairMeta (QA-only, if available on this PC) or the asdcplib `asdcp-info` dump shows the expected essence descriptors; otherwise `partial` with what is missing.

## P-DCP-3 Cinema package export (large, UI)
Depends: P-DCP-2. UI task: Platform fit section, help page, harness shots, UIREVIEW after it.
1. CPL/PKL/ASSETMAP/VOLINDEX writer (SMPTE, unsigned, unencrypted; SHA-1 hashes). Done when a 10 s 2K flat 24 fps package is produced and every hash/size in PKL matches the files (test).
2. Advanced export: "Cinema package (DCP)" (container 2K/4K, flat/scope, 24/25/48 fps, title, 5.1/stereo). Wording per legal packet item 41: no "DCI-compliant" claim. Done when the harness exports the 10 s package from a test project.
3. Validation with whatever validator the owner already has (ClairMeta / DCP-o-matic player): no install. Done when a validator reports no errors, or the report lists it as untested.

## P-DCP-4 KDM encryption (gate only)
Needs owner: new encryption policy (CURRENT-RULES "needs owner" list) + counsel item 40. Task writes a decision brief (AES-128 track keys, KDM per projector certificate, signer chain storage in the key vault) and stops.

## P-IMF-1 IMF App 2E (large)
Depends: P-DCP-3; Netflix Photon licence verified (Apache-2.0).
1. ST 2067-5 MXF picture (JPEG 2000, App 2E) + PCM, CPL + OPL. Done when Photon (QA-only, if available) validates a 10 s package; otherwise `partial`.
