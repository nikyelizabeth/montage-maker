# FFmpeg GPL corresponding-source plan (option A)

Engineering plan only — **not legal advice**. Owner decision 2026-11-09 13:15: keep full GPL FFmpeg (incl. libx264/libx265), build `ffmpeg.exe` + `ffprobe.exe` ourselves from pinned source, ship those binaries, and publish the exact corresponding source with every release (retain ≥3 years). Implementation task: **3495f2**.

Companion evidence: [../CODEC-LICENSING.md](../CODEC-LICENSING.md), [SBOM.md](./SBOM.md), [LICENCE-ACTIONS.md](./LICENCE-ACTIONS.md) row A1/A2.

---

## 1. Product use inventory (what the minimal build must cover)

Source: `docs/CODEC-LICENSING.md` “Product encode/decode/container paths” plus `src/main` / `src/shared` encoder and filter usage (2026-11-09).

### 1.1 Encoders the product selects

| Encoder | Where | External lib? |
|---|---|---|
| `libx264` | export, proxies, extract, demo, hardware fallback, split | **x264** |
| `libx265` | HEVC export / HDR / split | **x265** |
| `libvpx-vp9` / `libvpx` | WebM export, alpha proxies, split VP8 | **libvpx** |
| `libsvtav1` | CPU AV1 export (owner decision 2026-11-10; used when `av1_nvenc` is not available) | **SVT-AV1** 1.8.0 (BSD-3-Clause-Clear + AOMedia Patent License 1.0; GPL-compatible) |
| `libaom-av1` | last-resort CPU AV1 export fallback if SVT-AV1 is missing; split CPU AV1 | **libaom** (BSD-2-Clause + AOMedia Patent License 1.0) |
| `prores_ks` | Edit master (MOV) | native |
| `h264_nvenc` / `hevc_nvenc` / `av1_nvenc` | hardware encode | **ffnvcodec** headers + driver |
| `h264_qsv` | Intel Quick Sync | **libvpl** (+ driver) |
| `h264_amf` | AMD AMF | AMF headers (+ driver) |
| `aac` | default audio | native |
| `libopus` | Opus audio | **opus** |
| `libmp3lame` | MP3 | **lame** |
| `flac` / `pcm_*` / `alac` / `ac3` / `eac3` | convert / split / mix intermediates | native |
| `libvorbis` | split re-encode path | **libvorbis** (parity) |
| `mjpeg` / `png` / `gif` / `mpeg4` / `rawvideo` | thumbs, overlays, stills, analysis | native |

### 1.2 Decode / demux / mux

Open-ended imports go through FFmpeg demux/decode (see codec-evidence lists). Prefer **native** demuxers/decoders. Do not pull extra third-party decode libs unless a product path fails without them. Hardware decode interfaces to keep on Windows: `dxva2`, `d3d11va`, `cuvid`/`nvdec` (with ffnvcodec), QSV decode where already probed.

### 1.3 Filters used in product code (must remain enabled)

Built-in filters (no extra lib) observed in `src/main` / `src/shared`:

`scale`, `format`, `setsar`, `setpts`, `settb`, `setparams`, `fps`, `trim`, `tpad`, `crop`, `pad`, `overlay`, `split`, `null`, `blend`, `concat`, `color`, `nullsrc`, `testsrc2`, `hwupload`, `hwdownload`, `tonemap`, `alphamerge` (overlay/alpha paths), `aresample`, `afade`, `volume`, `amix`, `apad`, `atrim`, `asetpts`, `adelay`, `atempo`, `equalizer`, `highpass`, `lowpass`, `alimiter`, `ebur128`, `silencedetect`, `astats`, `anullsrc` / lavfi sources as used in hardware probes.

**External filter dependency:** `zscale` (HDR tone-map / colour in `src/main/hdr.ts`) → **libzimg**.

Not required for product UI paths today (omit from minimal enable list unless parity testing forces them): `libass`/`drawtext` font stack, `librubberband`, `libvmaf`, `libvidstab`, `libsrt`/`libssh`/`libzmq`, AviSynth, SDL2, GME/OpenMPT, AMR/GSM/Speex/Theora/Xvid, OpenJPEG, libwebp (still images go through sharp/libvips for most paths).

### 1.4 Current shipped binaries (to replace)

| Binary | Today | Problem |
|---|---|---|
| `ffmpeg.exe` | ffmpeg-static 5.3.0 → gyan.dev FFmpeg **6.1.1** essentials | GPL text present; **corresponding source for this exact static binary not archived by us** |
| `ffprobe.exe` | ffprobe-static 3.1.0 → **ffprobe 4.0.2** | Different older build; must not reuse 6.1.1 source pointer |

Target after 3495f2: **one** self-built FFmpeg tree produces both `ffmpeg.exe` and `ffprobe.exe` at the same version/config.

---

## 2. Toolchain feasibility (this PC, 2026-11-09)

| Tool | Status | Notes |
|---|---|---|
| MSYS2 (`C:\msys64`) | **Present** (owner 2026-11-09) | gcc 16.2.0 MINGW64; nasm + pkgconf; cmake/autoconf/libtool/amf-headers/libvpl used for 3495f2 |
| WSL2 | Optional | Not required once MSYS2 works |
| Docker | Optional | Not required once MSYS2 works |

**Verified on this PC (2026-11-09 / 3495f2):** `npm run build:ffmpeg` produced `artifacts/ffmpeg/bin/ffmpeg.exe` + `ffprobe.exe` (`6.1.1-montage-mirage`, GPL v3). Runtime MinGW/`libvpl` DLLs are copied next to the exes and staged under `vendor/ffmpeg/` for packaging.

### Manager: owner action (exact steps — pick one)

**Option 1 — MSYS2 (recommended for Windows product binaries)**

1. Install MSYS2 from https://www.msys2.org/ (no purchase).
2. Open “MSYS2 MINGW64” and run:
   ```
   pacman -Syu
   pacman -S --needed base-devel mingw-w64-x86_64-toolchain mingw-w64-x86_64-nasm mingw-w64-x86_64-pkgconf git
   ```
3. Confirm `C:\msys64\mingw64\bin\gcc.exe` exists.
4. Re-run in the repo: `npm run build:ffmpeg` then `npm run ffmpeg:source`.

**Option 2 — Docker Desktop engine**

1. Start **Docker Desktop** and wait until `docker info` shows a Server section (no `docker_engine` pipe error).
2. Re-run `npm run build:ffmpeg` (script uses a pinned Linux builder image to fetch/compile deps; Windows binary path still prefers MSYS2 — see §3.3).

**Option 3 — WSL2 Ubuntu**

1. In an elevated PowerShell: `wsl --install -d Ubuntu` (reboot if prompted).
2. Inside Ubuntu: install `build-essential`, `nasm`, `pkg-config`, and mingw-w64 if cross-compiling.
3. Prefer switching to Option 1 for shipping Windows `.exe` unless cross-compile is proven in 3495f2.

---

## 3. Chosen build configuration

### 3.1 Pinned versions

Canonical pins live in [`scripts/ffmpeg/versions.json`](../../scripts/ffmpeg/versions.json). Current pin (2026-11-14): **FFmpeg 9.0.2** (`9.0.2-montage-mirage`; previously 6.1.1 / `n6.1.1`). Dependency versions are the minimum set needed for §1; SHA-256 fields are filled on first successful download by the build/archive scripts and recorded in the corresponding-source MANIFEST.

### 3.2 Configure flags (minimal GPL product build)

Intent: `--enable-gpl --enable-version3`, static Windows executables, only the external libs in §1, plus Windows hardware encode/decode hooks the app already probes.

```text
--enable-gpl
--enable-version3
--enable-static
--disable-shared
--disable-autodetect
--disable-doc
--disable-ffplay
--enable-ffprobe
--enable-zlib
--enable-libx264
--enable-libx265
--enable-libvpx
--enable-libaom
--enable-libsvtav1
--enable-libopus
--enable-libmp3lame
--enable-libvorbis
--enable-libzimg
--enable-ffnvcodec
--enable-nvenc
--enable-nvdec
--enable-cuvid
--enable-amf
--enable-libvpl
--enable-dxva2
--enable-d3d11va
--extra-version=montage-mirage
```

Exact argv is emitted into `config.log` / `FFMPEG_CONFIGURATION` and copied into the source archive. 3495f2 may add `--pkg-config-flags=--static` and MinGW `extra-cflags/ldflags` as required for static link; any addition must be reflected in the archive.

**Explicitly not enabled** in the minimal plan (shrink published source): fontconfig/freetype/fribidi/harfbuzz/libass, librubberband, libvmaf, libvidstab, libsrt/libssh/libzmq, avisynth, sdl2, libwebp, libopenjpeg, libxvid, libtheora, libspeex, libgme, libopenmpt, opencore-amr*, libgsm, gnutls/libxml2 network extras unless a later parity failure requires them. Broad demux/decode stays on FFmpeg natives.

### 3.3 Build driver

- Entry: `npm run build:ffmpeg` → `scripts/ffmpeg/build.mjs`
- Downloads pinned tarballs into `artifacts/ffmpeg/src/` (gitignored working tree; not shipped in the app).
- Invokes `scripts/ffmpeg/msys2-build.sh` under MSYS2 MINGW64 when available.
- Outputs `artifacts/ffmpeg/bin/ffmpeg.exe` and `ffprobe.exe` plus `buildconf.txt` / `encoders.txt` snapshots for 3495f2 parity diffs.
- **Not wired into packaging yet** (Must-not-touch until 3495f2).

### 3.4 Corresponding-source archive

- Entry: `npm run ffmpeg:source` → `scripts/ffmpeg/source-archive.mjs`
- Contents:
  - Exact FFmpeg + dependency sources at pinned versions (verified SHA-256)
  - `msys2-build.sh`, `versions.json`, configure flag list, and the build’s `config.log` / configuration line when a build exists
  - `MANIFEST.txt` (paths + SHA-256) and `README.txt` (how to rebuild)
- Output: `artifacts/ffmpeg/source/montage-mirage-ffmpeg-<ffmpegVersion>-corresponding-source.tar.gz` (+ `.sha256`)
- **Publish:** attach that tarball as a GitHub **release asset** next to the Windows installer for every release that ships these binaries; retain **≥3 years**. Path + hash for 1.6.9: `planning/reports/LEGAL-ffmpeg-source-asset.md` (written by 3495f2). Manager wires upload into release-auto (agents must not edit `release-auto.ps1`).

### 3.5 Written-offer fallback (text for About / notices — engineering draft)

Use when the release asset URL is the primary distribution method; keep as fallback wording in About/notices (3495f2 updates `notices.ts`):

> Montage Mirage includes FFmpeg and ffprobe built from source under the GNU General Public License version 3 (or later, as enabled in this build). The complete corresponding source code for the FFmpeg/ffprobe binaries in this version — including all linked libraries at the exact versions used, build scripts, and configuration — is available as a downloadable archive attached to this app version’s GitHub release, and on written request to the copyright holder at the support address listed in About, for at least three years after that version’s publication. This notice is an engineering placement aid, not a legal opinion.

### 3.6 About / notices updates (3495f2)

- Replace any implication that ffprobe matches the ffmpeg-static/gyan 6.1.1 tree.
- State **self-built** FFmpeg/ffprobe version + `extra-version=montage-mirage`.
- Ship GPLv3 text (already present for ffmpeg-static; keep for the new binaries).
- Point to the release asset URL / written offer above.
- Refresh `docs/CODEC-LICENSING.md` binary identity table after swap.

---

## 4. Scripts scaffold (this task)

| Path | Role |
|---|---|
| `scripts/ffmpeg/versions.json` | Pinned versions + source URLs (+ SHA-256 when known) |
| `scripts/ffmpeg/build.mjs` | `npm run build:ffmpeg` — toolchain gate + download + MSYS2 build hook |
| `scripts/ffmpeg/source-archive.mjs` | `npm run ffmpeg:source` — corresponding-source tarball + SHA-256 |
| `scripts/ffmpeg/msys2-build.sh` | Configure/make inside MINGW64 |
| `package.json` | `build:ffmpeg`, `ffmpeg:source` only |

First successful end-to-end build + archive + packaging swap is **3495f2** (already in `planning/queue-b/`).

---

## 5. Non-goals / boundaries

- No change to codecs offered to users, export defaults, or shipped binaries in this plan task.
- No legal conclusions beyond documenting GPL **source-availability mechanics** the owner already chose.
- Patent / Via LA / Access Advance questions remain in LICENCE-ACTIONS / LEGAL-REVIEW-PACKET (separate from corresponding source).
- JUCE ↔ GPL aggregation remains counsel’s question; process separation alone is not a conclusion.
