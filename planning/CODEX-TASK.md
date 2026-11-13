## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-hardening-...-d cp2)
Done: cp2 (local protocol whitelist + spawn-site test)
Next action: none; cp1 (packaged check) moved to queue/3600s3ga-...-e.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-hardening-electron-ffmpeg-capture-dumps-d
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-hardening-electron-ffmpeg-capture-dumps-c
Owns: tests, docs/SECURITY.md, planning/reports, scripts/ffmpeg-protocol-audit (if added), src/main FFmpeg launch args (protocol whitelist only)
Must-not-touch: encryption formats, key handling, public release/signing (owner), export defaults, FFmpeg build

# Manager decisions (already made)
- cp5 of task -c (FFmpeg children with restricted token + job object + no network) is DEFERRED (row in planning/roadmap/DEFERRED-FEATURES.md): Node cannot create restricted tokens/job objects, so it needs a native launcher design approved by the manager. Do not start it here.
- Capture protection, crash-dump scrub and Windows traces are done in -c (src/main/captureProtection.ts, crashSetup.ts, winTraces.ts); harness never applies capture protection (test hooks).

# Checkpoints
1. Packaged check after the next `dist` (dev channel only, never `dist:stable`): `npx @electron/fuses read` on the built exe (RunAsNode/NODE_OPTIONS/inspect off, asar-only + integrity + cookie encryption on); start the packaged app with an isolated MONTAGE_USER_DATA; confirm Browser session cookie encryption works, guest wipe and the llama watchdog start via `--mm-helper`; confirm the lock screen is excluded from a screenshot (capture protection default on) and that a screenshot of the unlocked app still works. Done when the report has the verbatim `fuses read` output and the helper/capture results.
2. Optional cheap hardening of the no-network goal: audit each FFmpeg launch (src/main/ffmpeg.ts spawn sites) for `-protocol_whitelist file,pipe,crc,subfile,concat` on local-input launches; add only where export/preview/convert regression runs stay green. Done when a test lists every spawn site and the whitelist decision per site, and export/convert tests pass. If any site needs network protocols, record it and skip that site.
Proof: report planning/reports/SEC-hardening-electron-ffmpeg-capture-dumps-d.md; docs/SECURITY.md checklist updated.
