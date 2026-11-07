# Dependency and supply-chain policy (EN-10)

Inventory and advisory log: `docs/DEPENDENCIES.md`. Licensing decision: `planning/roadmap/DECISION-2026-11-06-licensing-split.md`.

## Rules
- Mirage stays distributable as proprietary software: no GPL/AGPL code in product builds without a licensing review and owner-approved agreement; LGPL only dynamically linked and replaceable; MIT/BSD/Apache/ISC fine.
- Versions are pinned by the committed `package-lock.json` (integrity hashes). Refresh within current majors only; a major upgrade is a separate planned task.
- Never auto-accept breaking or security-sensitive upgrades (Electron, FFmpeg, libvips, JUCE, crypto, auth, updater). Review the upstream release notes first and record them in `docs/DEPENDENCIES.md`.
- Install only from the public npm registry. After any change: `npm audit --omit=dev`, typecheck, full tests, build.
- Every new or changed licence is recorded in `docs/DEPENDENCIES.md`.

## Inventory scope
| Area | Where recorded |
|---|---|
| npm packages (prod + dev) | `npm run sbom` (CycloneDX 1.5 from `package-lock.json`) |
| Electron, FFmpeg, libvips | `npm run audit:release` prints versions; table in `docs/DEPENDENCIES.md` |
| Vendored native code (JUCE) | `native/third_party/*/VENDORED.txt`, listed as a component in the SBOM |
| AI model files | When added: file name, SHA-256 and licence in `docs/DEPENDENCIES.md` before first use (none shipped today) |
| Installer components, build tools | electron-builder and NSIS versions in `docs/DEPENDENCIES.md` refresh log |

## Gates
- `npm run sbom -- --check` fails (exit 1) when a production package has a GPL/AGPL or unknown licence that is not in the reviewed allowlist (`LICENCE_ALLOWLIST` / `LICENCE_OVERRIDES` in `scripts/sbom.mjs`; each entry names its reason). Adding an entry requires a review note in `docs/DEPENDENCIES.md`.
- `npm run sbom -- --out docs/sbom/sbom.cdx.json` writes the SBOM; release prep regenerates it and attaches it to the release record.
- `npm run audit:release` blocks on high/critical production advisories (QA blocker).
- Run both at the start of every release (PQ-8) and in each QA gate.

## Verifying a build
1. `git status` clean at the release tag; `npm ci` (not `npm install`) so the lockfile is authoritative.
2. `npm run audit:release` and `npm run sbom -- --check` pass.
3. Build with `npm run build`, then package; compare the installer SHA-256 recorded in the release result. Bit-for-bit reproducibility is not guaranteed on Windows (timestamps, signing); what must match is the dependency set (SBOM diff between builds is empty).
