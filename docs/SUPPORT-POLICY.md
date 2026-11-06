# Support and compatibility evidence

This is a current evidence register, not an unsupported platform guarantee. Long-term OS/version/deprecation windows are **to decide by owner** from measured QA and dependency support. Published versions and updater compatibility stay fixed.

| Area | Current evidence | Gap / decision |
|---|---|---|
| OS/CPU | Windows x64 development and1.6.6 packaged smoke tested on owner PC | Exact minimum Windows release/CPU and support window to decide by owner; no broader matrix claim |
| macOS/Linux | Source architecture intends adapters; current1.6.6 QA marks these untested; beta artifact work queued1.6.10 | Actual OS/architecture/toolchain matrix/signing remains unverified; no claim of shipping downloads |
| GPU | Existing CPU/FFmpeg/Canvas/WebGL fallback contracts; hardware encoder capabilities detected by hardware service | No mandatory discrete GPU or guaranteed encoder sessions; exact min/recommended hardware from PQ-9 measurements |
| Audio | Native JUCE9.0.5 C++17; Windows real-service tests; WASAPI actual driver constraints documented | ASIO/CoreAudio/ALSA/JACK/PipeWire and physical multichannel/MIDI/device latency require actual platform/hardware validation |
| Plugins | VST3 scan/host/security work queued1.6.10..11; no general production plugin compatibility claim | CLAP/AU/LV2 and vendor sandbox compatibility are future evaluation; licenses/paid plugin tests need owner |
| Project | Current PROJECT_VERSION4; legacy1..3 fixture round trips; newer version refusal; session3; music section1; MIDI format1; protected envelope1/MMENC2 | Open format skeleton is target only; supported downgrade/export windows and30-day retention enforcement depend on PQ-2/RH-1 work |
| Protected data | Existing profile/project/keyring/encrypted-audio boundaries and lock/decoy tests | Preserve all recovery readers; verify each changed media path against current no-plaintext rule; no legal/security certification claim |

Compatibility rules: never overwrite newer unsupported data; show clear refusal/read-only where safe. Migrations keep verified encrypted backups and restore/rollback evidence; a feature flag cannot authorize irreversible conversion. App rollback never automatically downgrades user data. Opaque plugin state remains verbatim. Announce deprecation before removal, record owner/consumers/window and retain a recovery route. Follow API stability policy for interface-specific windows.
