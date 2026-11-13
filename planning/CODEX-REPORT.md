See planning/reports/NATIVE-builtin-fx-saturation-utility.md

Journey status: no journey change. Saturation and utility are hidden from the insert menu until the 3589h editors. Chains without them send byte-identical requests (protocol 25 is field-level).

Agent: claude-opus
Result: done.
- Saturation (native 10): modes soft clip, tape, tube and hard clip; drive, tone tilt, output, auto gain; 1x/2x/4x oversampling with its own Kaiser half-band FIRs. PDC latency is 0, 43 or 50 frames.
- (a) Drive 0 soft clip residual: 1x bit-exact, 2x -125.9 dBFS, 4x -130.1 dBFS.
- (b) Aliasing at 4x: -63.7 dBc (10 kHz at -18 dBFS, +24 dB drive). Hotter inputs alias more: -46.9 dBc at -12 dBFS and -38.0 dBc at -6 dBFS. An HQ follow-up is proposed.
- (c) Offline == RT: bit-identical.
- Utility (native 11): gain, balance, width, polarity, mono, swap and DC filter. Exact against the 112 shared TS stereo-width vectors; mono + invert R on L = R gives silence.
- 5 presets (version 2, hidden). CPU at 48k/128: saturation 4x 1.16-1.41 %, utility 0.035 %.
- Tests:
  - typecheck clean.
  - Full npm test: 4485 pass, 1 fail, 3 skipped. The failure is a securityVault flake: it passes alone 26/26, it is not in a touched file, and it is listed for the manager.
  - test:native: 119 tests, 0 fail. The new service live == export check passes 3/3 at PDC 0, 43 and 50.
  - build ok; MAP current.
- Deviations: kind/protocol files touched outside Owns, as the G4 note requires (audioGraph, audioProtocol, Main.cpp, InsertStrip names). The chains-newer fixture's unknown type was renamed from saturation to tapeEcho.
