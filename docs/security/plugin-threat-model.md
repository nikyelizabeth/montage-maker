# Plugin, extension and browser-source threat model (RH-2)

Status (2026-11-10, task RH-2-plugin-security): the Windows launcher, broker and policy exist and the hostile probe test passes on the development PC (Windows 11 build 26300, Windows Firewall on), output in planning/reports/RH-2-plugin-security.md. No third-party plugin is hosted yet: DAW-E2/E3 (VST3 scan and hosting) build on this boundary and must wire it in. macOS and Linux containment are designed below but **not implemented and untested**.

Measured on this PC (these shaped the design; the test re-checks them every run):
- A **plain AppContainer** without capabilities still connected to a 127.0.0.1 listener with the firewall on. The launcher therefore uses a **Less-Privileged AppContainer** (LPAC: `PROCESS_CREATION_ALL_APPLICATION_PACKAGES_OPT_OUT`), which blocks it (T3).
- `PROCESS_CREATION_CHILD_PROCESS_RESTRICTED` together with an AppContainer makes the process die at start (STATUS_ACCESS_DENIED). It is off; child processes are blocked by the Job Object's active-process limit (T4). The test prints an INFO line so a future OS change is visible.
- The child's working directory must be its own container-readable folder; an inherited cwd under the user profile kills the start (STATUS_ACCESS_DENIED).
- Strict handle checks terminate the probe with STATUS_INVALID_HANDLE when it uses a leaked handle value (T5).

Source requirement: planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt, RH-2.

## 1. What is untrusted

Everything Mirage did not compile itself is untrusted code:

| Untrusted code | Where it runs (target) | Boundary |
|---|---|---|
| VST3 effect/instrument plugins (DAW-E3) | separate plugin-host process, never the audio service or Electron main | this document |
| OpenFX video plugins (future) | separate host process | same boundary API |
| Extensions / scripts (future) | separate process | same boundary API |
| Browser sources (web pages rendered into video) | Electron renderer with its own session (already sandboxed by Chromium) | same trust/network/grant policy (`src/shared/sandbox/policy.ts`) |

A plugin binary can be malicious from the start, become malicious through an update, or be benign but buggy (crash, memory blow-up, hang). All three are in scope.

## 2. Assets

| Asset | Where | Why it matters |
|---|---|---|
| Profile keys / keyring, PINs, wrapped keys | Mirage user data (`MONTAGE_USER_DATA`) | key theft defeats encryption of protected media |
| Protected media and anything derived from it | encrypted store, staging, memory of main/audio service | owner rule: never on disk unencrypted, never in the shared cache |
| Other profiles' data | Mirage user data | profile isolation |
| Project folders and project files | user's chosen folders | integrity (data loss), privacy |
| The user's other files (Documents, Desktop, browser profiles, SSH keys, ...) | user profile | privacy, credential theft |
| Network | — | exfiltration of anything above; licence-server traffic is the only legitimate use |
| The host processes (Electron main, audio service, renderer) | memory, handles | a plugin that can open them can read keys and protected audio in memory |
| Real-time audio | audio service | a hanging plugin must never stall the RT thread (RT rules, native/audio-service/README.md) |
| The machine | child processes, persistence, UI | spawning droppers, clipboard theft, keylogging via global hooks |

## 3. Attacker capabilities and the control for each

| # | Attack by plugin code | Control (Windows, Sandboxed) | Tested by |
|---|---|---|---|
| T1 | Read files outside its grants (profile keys, projects, user files) | Less-Privileged AppContainer token with no capabilities: the user profile, Mirage data and project folders carry no ACE for the container SID, so `CreateFile` fails with access denied. Granted files are opened **by the broker** and handed over as duplicated read-only handles; no ACL on user folders is ever changed | `mm-sandbox-test` probe `read` of the secret and of a granted file (direct read refused: broker only) |
| T2 | Ask the broker for a file outside its grants, via `..`, short names, junctions, symlinks, streams or devices | Syntactic refusal of non-drive paths and `:` streams; open with `FILE_FLAG_OPEN_REPARSE_POINT` and `FILE_SHARE_READ` only; refuse non-disk files, directories and reparse points; resolve the **final** path of the held handle (`GetFinalPathNameByHandle`) and check it against deny roots first, then grant roots (both re-resolved per request; a drive root is never a grant). Mismatch = handle closed, request denied and counted as a violation (`BrokerStats`). Requests arrive on a dedicated length-prefixed control pipe (64 KiB cap), never stdio. Hard links into a granted folder cannot be excluded (needs write access there already) | probe `broker` with secret, `..`, deny root inside a grant, stream, directory, junction; `test/pluginSandboxPolicy.test.ts` |
| T3 | Network (exfiltration, C2) | LPAC with no `internetClient` / `privateNetworkClientServer` capability: the loopback connection fails (plain AppContainer did not stop it here, see Status). Network is a per-plugin, revocable user allow that adds `internetClient` only. **Measured 2026-11-11 (RH-2b, build 26300):** an LPAC token cannot create a socket at all, with or without `internetClient` (probe `socket` refused), so a network-allowed plugin runs as a **plain AppContainer + `internetClient`** (`launchPolicy().lessPrivileged = false` only then). In that mode `socket()` works and **the 127.0.0.1 listener is reached (open gap: loopback services on this PC are reachable by a network-allowed plugin)**; T1 file reads, T4 children and T6 host-process access stay blocked there (asserted). **RH-2c (2026-11-11):** `launch` tries dynamic WFP loopback block filters for the container in that mode (5.1); measured unelevated they are refused (code 5, access denied), so the plugin starts with `loopbackBlocked = false` and the gap stays open, bounded by the network-allow prompt (`NETWORK_ALLOW_WARNING`), which says local services are reachable; `requireLoopbackBlock` refuses the launch instead (asserted). The filter path itself (elevated) is untested here. Offline Sandboxed plugins stay LPAC. Internet egress itself is not probed (the test contacts no outside host) | probes `net` (listener the test opened on 127.0.0.1) and `socket` (no traffic), in LPAC, LPAC + `internetClient` and AppContainer + `internetClient` |
| T4 | Spawn child processes (droppers, licence helpers, shells) | Job Object `ActiveProcessLimit = 1` (the child-process mitigation is unusable with AppContainer here, see Status) | probe `spawn` |
| T5 | Use handles leaked from the host | `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` lists only the explicit IPC pipe handles; nothing else is inherited. The test deliberately creates an inheritable handle to a secret file and passes its value to the probe; the probe must not be able to read through it (control: listing it does work) | probe `handle` |
| T6 | Open the host process (read memory, inject) | AppContainer processes cannot open medium-integrity, non-container processes for `PROCESS_VM_READ` | probe `open-parent` |
| T7 | Memory blow-up | Job Object `ProcessMemoryLimit` (default 2 GiB, 64 MiB–16 GiB) | probe `alloc` (512 MB over a 256 MB cap refused, 64 MB under it works) |
| T8 | Clipboard, global atoms, system parameters, desktops, logoff | Job UI restrictions (`READCLIPBOARD`, `WRITECLIPBOARD`, `GLOBALATOMS`, `SYSTEMPARAMETERS`, `DESKTOP`, `EXITWINDOWS`, `HANDLES`) | configured; not individually probed (see 7) |
| T9 | Crash, hang, policy violation | Process isolation: a crash kills only the host process. `KILL_ON_JOB_CLOSE` + `DIE_ON_UNHANDLED_EXCEPTION`. Policy: a crash or any counted violation moves the plugin to **quarantine** (not loaded again until the user re-enables it) | `test/pluginSandboxPolicy.test.ts` (quarantine rules) |
| T10 | Survive the host / persist | Kill-on-close job; AppContainer cannot write to Run keys or the user profile | job configured; persistence not probed |
| T11 | Stall real-time audio | Out of scope for this boundary: the RT thread never waits on the plugin-host process (DAW-E6b isolation modes; RT rules). Listed so it is not forgotten | DAW-E6b |

## 4. Trust levels

| Level | Meaning | Containment |
|---|---|---|
| **Sandboxed** (default for every newly found plugin) | normal case | LPAC, one container per plugin id + binary hash (no capabilities unless network allowed), Job Object (1 process, memory cap, UI limits, kill on close, die on unhandled exception), strict handle checks / no extension points / no remote images, explicit handle list, brokered files |
| **Trusted** | user elevated it after a warning, because it breaks under the sandbox (copy protection, licence helpers) | user token with privileges removed (`DISABLE_MAX_PRIVILEGE`): it **can read the user's files (including Mirage key files), use the network and open Mirage processes for reading** (control runs prove this). Still a separate process, Job Object with kill-on-close, memory cap and explicit handle list; child processes only when allowed. Refused in protected projects and while any protected profile is unlocked |
| **Blocked** | user or policy refused it | never loaded |
| (quarantined) | state, not a level: set after crash/violation | not loaded until the user re-enables it; the stored level is kept |

Changing a plugin to Trusted requires an explicit confirmation carrying the warning text (`elevateToTrusted` refuses without it). Vendor and signature information is recorded where the scanner can read it (`vendor`, `signer` on the plugin record); absence is shown as "unsigned/unknown", never hidden.

## 5. Network allow

Off by default. A plugin asks (or the user opens its settings); the prompt names the plugin, vendor and says it can send data anywhere. The answer is remembered per plugin id **and binary hash** (an updated binary asks again), and is revocable at any time. Allowed + Sandboxed = plain AppContainer (not LPAC: LPAC cannot create sockets, measured) plus `internetClient` only (no `privateNetworkClientServer`). Measured: this mode can still connect to 127.0.0.1 listeners, so the prompt must not claim local services are protected (see T3).

### 5.1 Loopback design (RH-2c, 2026-11-11)

Options: (a) a per-launch WFP block filter for the container's package SID on loopback, (b) leave loopback reachable and say so in the network-allow prompt, (c) both.

**Choice: (c).** (b) is unconditional; (a) is attempted on every network-allowed launch and its outcome is reported, never assumed.
- (a) `Sandbox.h` `blockLoopbackFor(containerSid)`: `FwpmEngineOpen0` with `FWPM_SESSION_FLAG_DYNAMIC` (filters vanish when the session handle closes or the owning process dies; nothing persists, no firewall setting or profile is touched), one transaction adding BLOCK filters at `FWPM_LAYER_ALE_AUTH_CONNECT_V4` (remote address 127.0.0.0/8) and `_V6` (remote `::1`, and `::ffff:127.0.0.0/104` v4-mapped) plus `ALE_AUTH_RECV_ACCEPT_V4/_V6` (same ranges: other local processes cannot reach a listener the plugin opens), each with condition `FWPM_CONDITION_ALE_PACKAGE_ID` = container SID, max weight, in Mirage's own sublayer. Added while the child is still suspended, before `ResumeThread`; the engine handle is owned by `Launched` and closed with the process.
- Failure: if the filters cannot be added (expected: adding WFP filters needs an administrator token; Mirage runs unelevated), `launch` still starts the plugin and sets `Launched.loopbackBlocked = false`; the caller learns it from the result. It never fails silently and never retries elevated. Not failing closed is deliberate: the user already allowed this plugin to "send data anywhere", which is the larger exposure; refusing the launch would make network allow unusable for every unelevated user.
- (b) `policy.ts` exports `NETWORK_ALLOW_WARNING`, the prompt text: the plugin can send data anywhere on the internet **and to services running on this computer**. Shown regardless of (a).
- What loopback exposes: other software's local services, and Mirage's own while they run: the local AI server (`llamaServer.ts`, 127.0.0.1, per-start API key required), the extraction proxy (`extractProxy.ts`, 127.0.0.1, short-lived, refuses local/private addresses: it reaches no more than the internet the plugin already has) and, in isolated test runs only, DevTools ports. The audio service and the profile lock use named pipes.
- Review (senior-engineer, Sonnet, 2026-11-11): **approve with changes**, taken: match the loopback flag (`FWP_CONDITION_FLAG_IS_LOOPBACK`) instead of address ranges, so this PC's own LAN addresses are covered too; `loopbackBlocked` only after the whole transaction commits; a fail-closed option (`LaunchRequest.requireLoopbackBlock`); prompt names local services and the UI shows the real result (`loopbackStatusText`); filters added before `ResumeThread`, engine closed on every failure path, job (kill on close) closed before the filters. Deferred: an elevated test of filter precedence and the own-LAN-address case; host-brokered network.
- Measured (RH-2c, 2026-11-11, build 26300, unelevated): WFP refuses with code 5. Result: **(b) is the effective control**, (a) applies only when Mirage runs elevated.
- Not chosen: making all of Mirage's services loopback-free (bigger change; the exposure that matters is other software on the PC) and the firewall's loopback exemption list (`CheckNetIsolation`: per-machine, persistent, needs admin, owner rule forbids changing firewall settings).

### 5.2 Scanner (DAW-E2b, 2026-11-11)

DAW-E2 scans each plugin file in its own short-lived `mm-plugin-scanner.exe` child (30 s timeout, 256 KiB answer cap, allow-listed environment, no key material) but with the user's token. DAW-E2b puts that child inside the same boundary as a Sandboxed plugin. Design:
- **Reading the plugin.** The plugin lives in user/system folders that carry no ACE for the container, and LPAC opts out of ALL APPLICATION PACKAGES, so it cannot read the original. Main **copies** it into a per-scan staging folder `<userData>\plugin-scan\<random id>\` (Mirage-owned; never `%TEMP%`, never a profile folder): `mm-plugin-scanner.exe` (copied from the installed one) plus the plugin file, or the whole `*.vst3` bundle folder. The copy refuses links/junctions anywhere in a bundle (the walk uses `lstat`, never follows) and stops at **512 MB** (quarantine reason "too large to scan"; nothing is launched). The staging folder is deleted after each scan, and every leftover is removed at the start of the next scan pass (after a Mirage crash). No ACL on a user or system folder is ever changed.
- **Launcher.** Main starts `mm-plugin-scanner.exe --sandbox <stage dir> <container> <staged plugin>` **unsandboxed** (it loads no plugin). The launcher: checks its arguments (the stage dir must be the parent of the staged plugin and contain the staged scanner, names in the `MontageMirage.Scan.` namespace only); creates the container profile and grants that SID read+execute on the stage dir only (`grantContainerReadExecute`); hashes **its own** image (`sha256File(GetModuleFileName)`) and passes it as `expectedSha256`, so the staged scanner copy is locked and must be bit-identical to the launcher; calls `mmsb::launch` with `sandboxed = true`, `lessPrivileged = true`, no capabilities (never `internetClient`), `memoryLimitMb = 1024`, job UI limits, default mitigations, and a handle list holding only the write end of a new anonymous pipe. It relays the child's bytes to its own stdout, waits for the child, deletes the container profile and exits with the child's exit code. A sandbox that cannot start writes `MMSB-LAUNCH-FAILED <reason>` on **the launcher's own stderr** and exits 70; main treats it as "the plugin sandbox could not start" only when **both** are present (the scan pass stops, the list is kept: never a quarantine, never an unsandboxed retry). The sandboxed child has no handle to that stderr, so a plugin that exits 70 itself is an ordinary "crash" quarantine (review blocker 1).
- **Container.** One **per scan**, with a **random** name `MontageMirage.Scan.<32 hex>` (review blocker 2: a name derived from path + hash would let a retry after a killed launcher reuse the old profile and its `LocalState`); the launcher also deletes any profile with that name before creating it, and deletes it when the child has exited. Not one shared "scanner" container: two concurrent scans (pool of 2) in the same container SID could open each other's process and forge or spoil the other plugin's answer, and a shared profile folder would let one plugin leave files for the next. Nothing a plugin writes in its container profile survives the scan. Stale profiles (launcher killed by the timeout or a cancel, Mirage crash): main appends each name to `<userData>\plugin-scan\containers.json` **before** launching (serialised writes; read back as hostile input: only well-formed `MontageMirage.Scan.` names); after every pass it runs `mm-plugin-scanner.exe --remove-containers <names>` (native `removeStaleContainers`, keep = none; prints `removed`/`absent` per name) and forgets the names that are gone. A changed binary hash or a removed file therefore never leaves a profile behind.
- **Answer channel.** Only the inherited pipe write end (`PROC_THREAD_ATTRIBUTE_HANDLE_LIST`); its handle value is passed as `--answer <n>` and checked (`GetFileType == FILE_TYPE_PIPE`) before use. No stdio handle of the launcher or of main is inherited; the child's own stdout/stderr point at NUL before the plugin loads. Main still validates the relayed JSON with the strict schema and caps (`parseScannerOutput`).
- **Crash, hang, memory.** Crash: the job has `DIE_ON_UNHANDLED_EXCEPTION`, the launcher relays the exception code as its exit code, main quarantines "crash". Hang: main's 30 s timer kills the launcher; its job handle closes and `KILL_ON_JOB_CLOSE` ends the child; main quarantines "timeout". Over 1024 MB: allocation fails inside the child (crash or invalid/empty answer) -> quarantine. Cancel/lock: same kill path as the timeout.
- **Load refused inside LPAC.** DAW-E3 measured that a plugin module may not load inside the LPAC (Win32 error 5; task 3530b investigates). The scanner child first `LoadLibraryExW`s the binary itself; error 5 exits **67**, which main records as quarantine reason `sandbox-refused` ("This plugin could not be read inside the plugin sandbox."). A plugin's `DllMain` could exit 67 itself, so this is an ordinary quarantine (not retried automatically; the user clears it, or a changed file is rescanned) (review answer 5). A file the staging copy cannot read is recorded the same way, with the error code as detail.
- **What stays the same.** T1-T8 controls are those of `mmsb::launch` (mm-sandbox-test unchanged, ALL PASSED). The child's environment is the launcher's, which main already reduced to the allow-list (`scannerEnv`).
- **Review** (senior-engineer, Sonnet, 2026-11-11): **approve with changes**, all taken: (1) exit 70 forgeable by the plugin -> launcher failures are reported out of band on its own stderr; (2) deterministic names reuse stale profiles -> random names + delete-before-create; (3) exit 67 forgeable -> plain quarantine, no endless retries; staging root refused when it is a link/junction, file-count (10 000) and depth (16) caps besides 512 MB, a stage folder is never reused (`mkdir` fails on an existing one) and is removed on every path; std handles cleared instead of relying on NUL inside the LPAC; launcher closes its pipe write end right after `launch`. Deferred: hashing the staged plugin copy (no consumer yet: DAW-E3 must hash the plugin binary it loads, section 7); an explicit environment block built by the launcher (main's allow-list applies already).
- **Measured** (2026-11-11, Windows 11 build 26300, `test/native/pluginScanNative.test.ts`): the launcher starts the staged scanner inside the LPAC; a text file named `.vst3` in the stage is read (not an image, "no plugin found"); the same file reached through a junction into the user profile is **access denied** (T1 for the scanner child); every stub plugin DLL (single file and bundle) is refused at load with Win32 5 (same limit as the host, 3530b), so the crash/hang/secret-reading stubs never run sandboxed (their unsandboxed control does run: the secret stub reads the secret file). A launcher killed while its child runs leaves its profile, the sweep reports it `removed` and its `%LOCALAPPDATA%\Packages` folder is gone; a normal exit leaves nothing (`absent`). Stage folders are gone after every pass.
- Not covered: hard links inside a bundle are copied as content (harmless: the copy is what the scanner reads); scanning still runs the plugin's code (that is the point of the sandbox); no Trusted scan path yet (a plugin that needs Trusted stays quarantined in the list); macOS/Linux scanners are not implemented.

## 6. Protected projects

Plugins only ever receive the audio/MIDI/parameter buffers they process. A project setting `pluginPolicy` restricts protected projects:
- `sandboxed-only` (default for protected projects): Trusted plugins are not loaded (their slots are bypassed and reported as "not allowed in this protected project").
- `built-in-only`: no third-party processors at all.
- `any`: only selectable for non-protected projects.
A Sandboxed plugin in a protected project never gets a network allow, even if it has one elsewhere (exfiltration of protected audio).

## 7. What is not covered / untested (no claims beyond tests)

- **macOS** (design): separate host, `sandbox-exec`-style profile (deny default, allow plugin bundle read, broker for files, deny network), hardened runtime. Not implemented; Mirage ships Windows only.
- **Linux** (design): bubblewrap-style user/mount/net namespaces + seccomp filter. Not implemented.
- **Low-integrity restricted token** profile: considered as a fallback for plugins that break under AppContainer, but low integrity blocks only writes up, not reads or network, so it cannot pass T1/T3. Not offered; such plugins need Trusted.
- T8 UI limits and T10 persistence are configured but not individually probed (a clipboard probe would read the user's live clipboard, so it is not run).
- Host-binary integrity (RH-2b): `LaunchRequest.expectedSha256` makes `launch` open the host exe deny-write/deny-delete, hash it (BCrypt SHA-256, `sha256File`/`sha256Handle`) and keep it locked until the process exists; a mismatch or malformed value refuses the launch (tested with a one-byte-flipped copy). **Not yet wired**: DAW-E2/E3 must pass the registered hash, and must hash the plugin binary itself the same way before the host loads it (the host exe hash does not cover the plugin DLL).
- Stale container profiles (RH-2b): Windows cannot enumerate one app's containers, so the policy store remembers launched names (`rememberContainerNames`, persist before launching); `staleContainerNames` returns names no current subject uses (old binary hash after an update, uninstalled plugin; blocked/quarantined plugins keep theirs) and the native `removeStaleContainers(remembered, keep)` deletes them, only inside the `MontageMirage.` namespace. The scanner uses it for its per-scan containers (5.2, DAW-E2b); the plugin host's per-plugin containers are DAW-E3 wiring.
- Persisted subjects (RH-2b): `normalizeStore`/`normalizeSubjects` read the store as hostile input: bounded (8 MiB text, 4096 subjects, 256 roots each, 1024-char text fields), entries without a usable id/kind/hash dropped, other bad fields fall back to Sandboxed defaults, trust never upgraded (only exact `trusted`; an unreadable quarantine stays quarantined), a network allow kept only for the current binary hash, unknown fields kept, `__proto__` ignored.
- Loopback reachability of network-allowed plugins (measured, see T3) stays open for normal (unelevated) use: the WFP block (5.1) needs an administrator token. Bounded by the prompt text and the reported `loopbackBlocked`. The elevated filter path, its precedence over other sublayers' permit filters and the own-LAN-address case are untested (no elevated test run is allowed here). Closing it for everyone needs a privileged helper (new process/service: owner gate) or host-brokered network for plugins; not done.
- Callers own `Launched.wfpEngine`: release with `closeLaunched` (job first, then filters). `PluginHostSupervisor.h` closes only process/job today; it never sets `internetClient`, so no engine is created there. DAW-E wiring of network allow must switch it to `closeLaunched`.
- Wiring: nothing in the app launches plugins yet; the main-process side (persisting subjects, prompts for network allow and Trusted elevation, the protected-project setting in project files) is DAW-E2/E3/E4 work.
- Real plugins: no third-party plugin is hosted yet; the compatibility matrix in section 9 lists them as untested.
- Kernel/OS exploits that escape AppContainer are out of scope.

## 8. One boundary for every untrusted-code kind

`src/shared/sandbox/policy.ts` is the single policy contract: `SandboxSubject` (`kind`: `vst3` | `ofx` | `extension` | `browser-source`), trust level, network allow (with binary hash), grants, quarantine, protected-project restriction, and `launchPolicy()` which produces the exact native launch request (`container`, `capabilities`, `grantRoots`, `denyRoots`, `memoryLimitMb`, `allowChildProcesses`). The native launcher/broker (`native/audio-service/src/Sandbox.h`) consumes that request. Browser sources map `network`/`grants` onto their Electron session (permission and request handlers) instead of a native launch.

## 9. Compatibility matrix

| Plugin | Format | Available here | Sandboxed | Trusted | Notes |
|---|---|---|---|---|---|
| mm-sandbox-probe (hostile fixture) | test exe | yes | all attacks blocked; brokered read works (see planning/reports/RH-2-plugin-security.md) | attacks work (control) | proves the boundary, not compatibility |
| Scan stubs (crash / hang / secret-reader, test-only DLLs) | VST3 file + bundle | yes | **scan: load refused (Win32 5)** -> quarantined "could not be read inside the plugin sandbox" | scan (unsandboxed control): crash / hang / reads the secret, as designed | DAW-E2b 2026-11-11; LPAC load limit is 3530b |
| MeldaProduction MUtility 15.01 (free) | VST3 bundle | yes | **scan: no answer within 60 s** (timeout, quarantined) | scan ok (1 effect, 2 in / 2 out) | DAW-E2b 2026-11-11; hosting untested |
| IK Multimedia TONEX 1.9.3 | VST3 | yes | **scan: load refused (Win32 5)** | scan ok (1 effect) | DAW-E2b 2026-11-11; hosting untested |
| Free/test VST3 plugins (hosting) | VST3 | DAW-E3 host exists | load refused in LPAC (DAW-E3, 3530b) | untested | |
| Copy-protected commercial plugins (iLok, licence helpers) | VST3 | not available | untested (expected to need Trusted) | untested | |

## 10. Change rules

Any change to the launcher, broker, policy or this document is security-sensitive: senior-engineer review, the hostile probe test must pass (`node --import ./test/ts-hooks.mjs --test test/native/pluginSandboxNative.test.ts` after `npm run build:native`), and it is never quarantined.
