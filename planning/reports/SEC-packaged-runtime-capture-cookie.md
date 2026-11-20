# SEC-packaged-runtime-capture-cookie
Agent: Claude
Result: partial

## What was done
- Cp3 (fuse review): `npm run sec:fuses` on `dist-dev/win-unpacked/Montage Maker Dev.exe` printed (verbatim):
  `RunAsNode is Disabled`, `EnableCookieEncryption is Enabled`, `EnableNodeOptionsEnvironmentVariable is Disabled`, `EnableNodeCliInspectArguments is Disabled`, `EnableEmbeddedAsarIntegrityValidation is Enabled`, `OnlyLoadAppFromAsar is Enabled`, `LoadBrowserProcessSpecificV8Snapshot is Disabled`, `GrantFileProtocolExtraPrivileges is Enabled`.
  Decision: **keep `GrantFileProtocolExtraPrivileges` enabled**. Evidence from source: every window is loaded with `loadFile(.../renderer/index.html)` (src/main/index.ts:1118, playerWindow, workspaceWindows, monitorWindows, pictureOutputWindow, textRender) and `src/renderer/index.html:13` is a `<script type="module">` bundle, which needs the file scheme's fetch/CORS privileges. I did not flip it: there is no way to prove a disabled build still starts (see below), and a blank window would be a worse failure. Recorded in docs/SECURITY.md (Open line). Revisit with a custom app protocol.
- Cp4: docs/SECURITY.md "Open" line updated.

## Not done (cp1, cp2)
- Cp1 (cookie persists across restart, store has no plain value) and cp2 (lock-screen window excluded from a desktop screenshot): not run. The packaged exe has the inspector fuse off and `MM_TEST_HOOKS` / test desktop placement are unpackaged-only (src/shared/testHooks.ts), so none of the existing harnesses can drive it, and a Bash call to the packaged app with my own script was refused in this unattended session. I did not fake a result.
- Follow-up written: planning/queue/3600s2e-SEC-packaged-probe-cookie-capture.md (a packaged-safe `--mm-helper=` probe pattern plus owner-attended screenshot).

## Tests
No code changed; only `npm run sec:fuses` was run (output above). No typecheck/test needed for a docs-only change.

## Journeys
Unchanged.

## Re-run 2026-11-19 (Claude)
Stale re-promotion. cp1 was closed by SEC-packaged-probe-cookie-capture (019d48561); `npm run sec:cookie` re-run: PASS (value survives restart, plain value in no userData file, 44 files scanned). cp3/cp4 done in c26db6fca. cp2 (lock-screen capture screenshot) needs an owner-attended desktop screenshot; no window factory added, no faked result. No code changed.
Agent: Claude
Result: done (cp2 owner-attended)
