## STATE (updated 2026-11-12 by claude)
Last commit: 500f69ac 1.6.11 native: scanner child runs on a private never-shown desktop
Done: hidden desktop for scan child (sandboxed + Trusted), DESKTOP/DIALOG stubs, test, report
Next action: none (Melda data-folder grant belongs to queue-hold DAW-E2c2, owner-attended)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: 500f69ac
Model: opus
Id: NATIVE-scanner-suppress-plugin-dialogs
Release: 1.6.11
Lane: A
Size: medium
Depends: none
Owns: native/audio-service/src/PluginScanner.cpp, native/audio-service/src/PluginHost.cpp (scan path only), src/main/pluginScanner.ts, test/native/pluginScanNative.test.ts, planning/reports
Must-not-touch: plugin editor windows (the user must still see real plugin UIs when they open them)

# Goal
Third-party plugins can show their own message boxes during a SCAN (e.g. MeldaProduction "plugin kernel not found" when sandboxed). A scan must never pop dialogs on the user's desktop. Run the scanner child on a separate, invisible Win32 desktop (CreateDesktop + STARTUPINFO.lpDesktop, or a hidden window station) so any MessageBox it raises is not shown; the existing timeout/quarantine handles a plugin that blocks waiting on its dialog (mark it "needs its own installer files / failed to load in safe scan", with the reason). Also investigate why Melda fails in the sandbox (kernel location under %ProgramData%/MeldaProduction or Common Files) and whether the sandbox can grant read-only access to the plugin vendor's own data folders so such plugins scan correctly. Tests with the stub plugin (add a stub that calls MessageBox during scan) prove nothing appears on the visible desktop and the scan completes. Report planning/reports/NATIVE-scanner-suppress-plugin-dialogs.md.
