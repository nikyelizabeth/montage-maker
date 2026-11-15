# CODEX-REPORT: R12a-G3-CLAP-native

Agent: claude-opus | Result: partial (remainder queued as planning/queue/3710b1a-R12a-G3-CLAP-native-modes-gui.md) | Journey status: no journey stage changed or regressed; CLAP stays dark in the app (no .clap discovery, CLAP rows not offered for slots). VST3 scan/host/group native tests pass unchanged.

cp1 done (609cfd0d7): CLAP SDK 1.2.10 wired (MM_CLAP_HOSTING=AUTO: built when the verified SDK is present, VST3-only otherwise), mm-plugin-scanner reads .clap (ClapScan.h, ClapUid.h, `--formats`), test-only CLAP fixtures, main checks answer format vs file, opt-in .clap listing, CLAP MIT notice + DEPENDENCIES row. clapScanNative 3/3 (direct/sandboxed/Trusted; crash/hang/non-plugin quarantined).
cp2 core done (88afbca76): ClapInstance.h runs a CLAP class as a juce::AudioPluginInstance inside mm-plugin-host (thread rules, events, state, latency/PDC, embedded gui editor). mm-clap-host-test ALL PASSED trusted + LPAC (uid select, gain 0.5 bit-exact, latency 64, state byte-exact, foreign state refused, crash -> restart with state).
Not done → 3710b1a: CLAP in group modes + paced real time, event and editor tests with richer fixtures, service Main.cpp .clap path, G4 request for cp3. cp3 (project format, slots, help) waits for G4 approval.
Not run: full npm test / npm run build / full test:native (partial task; follow-up runs them before its last commit).
Details: planning/reports/R12a-G3-CLAP-native.md
