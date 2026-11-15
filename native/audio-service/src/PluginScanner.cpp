// DAW-E2 plugin scanner (docs/spec/2026-11-05-plugin-host-design.md section 6). Short-lived child started by Electron
// main (src/main/pluginScanner.ts) for ONE plugin file: loads it with JUCE's headless VST3 format, prints one JSON object
// {"v":1,"plugins":[...]} on the stdout handle it inherited, exits 0. A plugin crash ends this process (main quarantines
// the file); a hang is killed by main's timeout. Main re-validates everything printed here (strict schema, caps).
// Hardening: no current-directory DLL search, no error dialogs, plugin writes to stdout/stderr go to NUL so they cannot
// corrupt the answer. Never started by the audio service, never at app start, never on an audio thread.
//
// DAW-E2b (docs/security/plugin-threat-model.md 5.2) modes:
//   mm-plugin-scanner <plugin>                                   direct scan, answer on stdout (unsandboxed control/tests)
//   mm-plugin-scanner --sandbox <stage dir> <container> <plugin>  LAUNCHER (unsandboxed, loads no plugin): starts the staged
//       copy of itself inside the RH-2 sandbox (LPAC, no capabilities, Job: 1 process, 1024 MB, UI limits, kill on close),
//       relays its answer to stdout and exits with its exit code. Its own failures are reported ONLY on its stderr
//       ("MMSB-LAUNCH-FAILED ...", exit 70), which the sandboxed child cannot reach, so a plugin cannot forge them.
//   mm-plugin-scanner --answer <handle> <plugin>                  the sandboxed child: answer on the inherited pipe only
//   mm-plugin-scanner --trusted <stage dir> <plugin>              DAW-E2c (5.2.1) LAUNCHER for a user-confirmed Trusted scan:
//       same checks/staging/hash lock/pipe, but the child runs with the restricted user token (no container), Job 1 process,
//       1024 MB, kill on close, plus UI limits set right after launch; child mode --answer-trusted waits for those limits and
//       enables the creation-time mitigations itself before the plugin loads. Exit 67 has no special meaning there.
//   mm-plugin-scanner --remove-containers <names...>             deletes scan container profiles ("removed"/"absent" lines)
//   mm-plugin-scanner --formats                                  prints the plugin formats this build reads ("VST3" or "VST3 CLAP")
// R12a-G3-CLAP-native: a .clap file is read through the CLAP ABI (src/ClapScan.h) when built with the CLAP SDK; the
// sandbox, Trusted, hidden-desktop and answer paths are the same as for VST3. Without the SDK a .clap answers no plugins.
// Exit 67 = the plugin module was refused inside the sandbox (Win32 error 5 on load).
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#include <fcntl.h>
#include <io.h>
#include <cstdio>
#include <string>
#include <vector>

#include "Sandbox.h"
#if MM_CLAP
#include "ClapScan.h"
#endif

#include <juce_core/juce_core.h>
#include <juce_events/juce_events.h>
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_processors_headless/juce_audio_processors_headless.h>

namespace {

constexpr int kMaxText = 256;
constexpr int kMaxPlugins = 64;

// Printable text only (control and bidi-override characters removed), trimmed, capped.
std::string cleanText(const juce::String& s) {
    juce::String out;
    for (auto c : s) {
        const auto u = (juce::juce_wchar)c;
        if (u < 0x20 || (u >= 0x7f && u <= 0x9f) || u == 0x200e || u == 0x200f || (u >= 0x202a && u <= 0x202e) || (u >= 0x2066 && u <= 0x2069)) continue;
        out += juce::String::charToString(u);
        if (out.length() >= kMaxText) break;
    }
    return out.trim().toStdString();
}

std::string jsonString(const std::string& utf8) {
    std::string o = "\"";
    for (unsigned char c : utf8) {
        if (c == '"' || c == '\\') { o += '\\'; o += (char)c; }
        else if (c < 0x20) { char b[8]; std::snprintf(b, sizeof b, "\\u%04x", c); o += b; }
        else o += (char)c;
    }
    return o + "\"";
}

std::string hex8(int v) { char b[12]; std::snprintf(b, sizeof b, "%08X", (unsigned)v); return b; }

std::string describe(const juce::PluginDescription& d) {
    auto clampCh = [](int n) { return n < 0 ? 0 : n > 64 ? 64 : n; };
    const int in = clampCh(d.numInputChannels), out = clampCh(d.numOutputChannels);
    std::string name = cleanText(d.name);
    if (name.empty()) name = cleanText(d.descriptiveName);
    if (name.empty()) name = "Unnamed plugin";
    std::string j = "{\"uid\":" + jsonString(hex8(d.uniqueId) + "-" + hex8(d.deprecatedUid));
    j += ",\"name\":" + jsonString(name);
    j += ",\"vendor\":" + jsonString(cleanText(d.manufacturerName));
    j += ",\"version\":" + jsonString(cleanText(d.version));
    j += ",\"format\":\"VST3\",\"category\":";
    j += d.isInstrument ? "\"instrument\"" : "\"effect\"";
    j += ",\"layouts\":[{\"inputs\":[" + (in ? std::to_string(in) : std::string()) + "],\"outputs\":[" + (out ? std::to_string(out) : std::string()) + "]}]}";
    return j;
}

#if MM_CLAP
std::string cleanUtf8(const char* s) {
    if (!s) return {};
    return cleanText(juce::String::fromUTF8(s, (int)strnlen(s, 4 * kMaxText)));
}

std::string describeClap(const mmclap::ScannedClass& c) {
    std::string name = c.name.empty() ? "Unnamed plugin" : c.name;
    std::string j = "{\"uid\":" + jsonString(c.uid);
    j += ",\"name\":" + jsonString(name);
    j += ",\"vendor\":" + jsonString(c.vendor);
    j += ",\"version\":" + jsonString(c.version);
    j += ",\"format\":\"CLAP\",\"category\":";
    j += c.instrument ? "\"instrument\"" : "\"effect\"";
    j += ",\"layouts\":[{\"inputs\":[" + (c.inputs ? std::to_string(c.inputs) : std::string()) + "],\"outputs\":[" +
         (c.outputs ? std::to_string(c.outputs) : std::string()) + "]}]}";
    return j;
}
#endif

bool isClapPath(const std::wstring& path) {
    return path.size() > 5 && _wcsicmp(path.c_str() + path.size() - 5, L".clap") == 0;
}

bool writeAll(HANDLE h, const std::string& s) {
    const char* p = s.data();
    DWORD left = (DWORD)s.size();
    while (left) { DWORD n = 0; if (!WriteFile(h, p, left, &n, nullptr) || n == 0) return false; p += n; left -= n; }
    return true;
}

// Points the process's stdout/stderr (Win32 and CRT) at NUL; tolerated to fail (inside the LPAC NUL may be refused:
// then the std handles are cleared instead).
void silenceStdio() {
    HANDLE nul = CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_EXISTING, 0, nullptr);
    HANDLE to = nul != INVALID_HANDLE_VALUE ? nul : nullptr;
    SetStdHandle(STD_OUTPUT_HANDLE, to);
    SetStdHandle(STD_ERROR_HANDLE, to);
    FILE* f = nullptr;
    freopen_s(&f, "NUL", "w", stdout);
    freopen_s(&f, "NUL", "w", stderr);
}

// Direct mode: keeps the inherited stdout for the answer.
HANDLE takeStdoutAnswer() {
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE), answer = nullptr;
    if (out == nullptr || out == INVALID_HANDLE_VALUE) return nullptr;
    if (!DuplicateHandle(GetCurrentProcess(), out, GetCurrentProcess(), &answer, 0, FALSE, DUPLICATE_SAME_ACCESS)) return nullptr;
    silenceStdio();
    return answer;
}

// Sandboxed child: the answer pipe is the only inherited handle; its value comes on the command line and must be a pipe.
HANDLE takePipeAnswer(const std::wstring& value) {
    if (value.empty() || value.size() > 20) return nullptr;
    for (wchar_t c : value) if (c < L'0' || c > L'9') return nullptr;
    HANDLE h = (HANDLE)(uintptr_t)_wcstoui64(value.c_str(), nullptr, 10);
    DWORD flags = 0;
    if (!h || !GetHandleInformation(h, &flags) || GetFileType(h) != FILE_TYPE_PIPE) return nullptr;
    SetHandleInformation(h, HANDLE_FLAG_INHERIT, 0);
    silenceStdio();
    return h;
}

// Absolute drive path ending in .vst3 or .clap only (main already sanitised it; this is a second, cheap check).
bool validPluginPath(const std::wstring& path) {
    if (path.size() < 8 || path.size() > 32767 || path.find(L'\0') != std::wstring::npos) return false;
    if (!iswalpha(path[0]) || path[1] != L':' || path[2] != L'\\' || path.find(L':', 2) != std::wstring::npos) return false;
    return _wcsicmp(path.c_str() + path.size() - 5, L".vst3") == 0 || isClapPath(path);
}

// The Windows binary JUCE loads: the file itself, or Contents\<arch>-win\<name> inside a bundle folder.
std::wstring pluginBinary(const std::wstring& path) {
    const DWORD a = GetFileAttributesW(path.c_str());
    if (a == INVALID_FILE_ATTRIBUTES || !(a & FILE_ATTRIBUTE_DIRECTORY)) return path;
    const std::wstring name = path.substr(path.find_last_of(L'\\') + 1);
#if defined(_M_ARM64)
    return path + L"\\Contents\\arm64x-win\\" + name;
#else
    return path + L"\\Contents\\x86_64-win\\" + name;
#endif
}

void writeErr(const std::wstring& w) {
    HANDLE e = GetStdHandle(STD_ERROR_HANDLE);
    if (!e || e == INVALID_HANDLE_VALUE) return;
    std::string s = "MMSB-LAUNCH-FAILED ";
    for (wchar_t c : w) s += (c >= 0x20 && c < 0x7f) ? (char)c : '?';
    s += "\n";
    writeAll(e, s);
}

constexpr DWORD kTrustedUiLimits = JOB_OBJECT_UILIMIT_HANDLES | JOB_OBJECT_UILIMIT_READCLIPBOARD | JOB_OBJECT_UILIMIT_WRITECLIPBOARD |
    JOB_OBJECT_UILIMIT_GLOBALATOMS | JOB_OBJECT_UILIMIT_SYSTEMPARAMETERS | JOB_OBJECT_UILIMIT_DESKTOP | JOB_OBJECT_UILIMIT_EXITWINDOWS;

// Trusted child (DAW-E2c, threat model 5.2.1), before the plugin loads: waits (max 5 s) until the launcher has put the
// job's UI limits in place (mmsb::launch applies them only to sandboxed jobs, and resumes the child before returning),
// then turns on the mitigations a sandboxed child gets at creation (strict handle checks, no extension points, no
// remote images). Any failure: exit 65, the plugin never loads.
bool hardenTrustedChild() {
    for (int i = 0;; ++i) {
        JOBOBJECT_BASIC_UI_RESTRICTIONS ui{};
        if (QueryInformationJobObject(nullptr, JobObjectBasicUIRestrictions, &ui, sizeof ui, nullptr) &&
            (ui.UIRestrictionsClass & kTrustedUiLimits) == kTrustedUiLimits)
            break;
        if (i >= 500) return false;
        Sleep(10);
    }
    PROCESS_MITIGATION_STRICT_HANDLE_CHECK_POLICY strict{};
    strict.RaiseExceptionOnInvalidHandleReference = 1;
    strict.HandleExceptionsPermanentlyEnabled = 1;
    PROCESS_MITIGATION_EXTENSION_POINT_DISABLE_POLICY ext{};
    ext.DisableExtensionPoints = 1;
    PROCESS_MITIGATION_IMAGE_LOAD_POLICY img{};
    img.NoRemoteImages = 1;
    return SetProcessMitigationPolicy(ProcessStrictHandleCheckPolicy, &strict, sizeof strict) &&
           SetProcessMitigationPolicy(ProcessExtensionPointDisablePolicy, &ext, sizeof ext) &&
           SetProcessMitigationPolicy(ProcessImageLoadPolicy, &img, sizeof img);
}

// NATIVE-scanner-suppress-plugin-dialogs: a private desktop for the scan child. It is created in the launcher's window
// station, never switched to (so it is never visible and gets no input), and its DACL grants only this user and, when the
// child is sandboxed, the scan container. A plugin's own MessageBox during a scan lands here, not on the user's screen;
// a plugin that then waits for an answer nobody can give is cut off by the existing scan timeout.
HDESK createHiddenDesktop(const std::wstring& name, PSID containerSid, std::wstring& err) {
    HANDLE token = nullptr;
    if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &token)) { err = mmsb::lastErr(L"OpenProcessToken"); return nullptr; }
    std::vector<BYTE> tu(256);
    DWORD need = 0;
    if (!GetTokenInformation(token, TokenUser, tu.data(), (DWORD)tu.size(), &need)) {
        tu.resize(need);
        if (!GetTokenInformation(token, TokenUser, tu.data(), (DWORD)tu.size(), &need)) { CloseHandle(token); err = mmsb::lastErr(L"GetTokenInformation"); return nullptr; }
    }
    CloseHandle(token);
    EXPLICIT_ACCESSW ea[2]{};
    ea[0].grfAccessPermissions = GENERIC_ALL;
    ea[0].grfAccessMode = SET_ACCESS;
    ea[0].Trustee.TrusteeForm = TRUSTEE_IS_SID;
    ea[0].Trustee.ptstrName = (LPWSTR)((TOKEN_USER*)tu.data())->User.Sid;
    DWORD n = 1;
    if (containerSid) {
        ea[1].grfAccessPermissions = DESKTOP_READOBJECTS | DESKTOP_WRITEOBJECTS | DESKTOP_CREATEWINDOW | DESKTOP_CREATEMENU | DESKTOP_ENUMERATE;
        ea[1].grfAccessMode = SET_ACCESS;
        ea[1].Trustee.TrusteeForm = TRUSTEE_IS_SID;
        ea[1].Trustee.TrusteeType = TRUSTEE_IS_UNKNOWN;
        ea[1].Trustee.ptstrName = (LPWSTR)containerSid;
        n = 2;
    }
    PACL acl = nullptr;
    if (SetEntriesInAclW(n, ea, nullptr, &acl) != ERROR_SUCCESS) { err = mmsb::lastErr(L"SetEntriesInAcl (desktop)"); return nullptr; }
    SECURITY_DESCRIPTOR sd;
    HDESK desk = nullptr;
    if (!InitializeSecurityDescriptor(&sd, SECURITY_DESCRIPTOR_REVISION) || !SetSecurityDescriptorDacl(&sd, TRUE, acl, FALSE)) {
        err = mmsb::lastErr(L"security descriptor (desktop)");
    } else {
        SECURITY_ATTRIBUTES sa{sizeof sa, &sd, FALSE};
        desk = CreateDesktopW(name.c_str(), nullptr, nullptr, 0, GENERIC_ALL, &sa);
        if (!desk) err = mmsb::lastErr(L"CreateDesktop (hidden scan desktop)");
    }
    LocalFree(acl);
    return desk;
}

// Launcher (unsandboxed): see the header comment. Returns the child's exit code, or 70 with a stderr line on its own failure.
// trusted (DAW-E2c --trusted): no container; the child runs with the restricted user token (mmsb::launch sandboxed = false),
// Job 1 process / 1024 MB / kill on close plus the UI limits set here; everything else (checks, hash lock, pipe) is shared.
int runLauncher(const std::wstring& stage, const std::wstring& container, const std::wstring& plugin, bool trusted) {
    auto fail = [&](const std::wstring& why) { writeErr(why); if (!trusted) mmsb::removeContainer(container); return 70; };
    if (stage.size() < 4 || stage.size() > 1024 || !iswalpha(stage[0]) || stage[1] != L':' || stage[2] != L'\\' ||
        stage.find(L':', 2) != std::wstring::npos || stage.find(L'"') != std::wstring::npos || stage.back() == L'\\')
        return fail(L"bad stage folder");
    if (!trusted && (container.rfind(L"MontageMirage.Scan.", 0) != 0 || container.size() > 64)) return fail(L"bad container name");
    if (!validPluginPath(plugin) || plugin.rfind(stage + L"\\", 0) != 0 || plugin.find(L'"') != std::wstring::npos ||
        plugin.find(L"\\..") != std::wstring::npos)
        return fail(L"staged plugin is not inside the stage folder");
    const DWORD sa = GetFileAttributesW(stage.c_str());
    if (sa == INVALID_FILE_ATTRIBUTES || !(sa & FILE_ATTRIBUTE_DIRECTORY) || (sa & FILE_ATTRIBUTE_REPARSE_POINT)) return fail(L"stage folder missing or a link");
    const std::wstring staged = stage + L"\\mm-plugin-scanner.exe";
    // The staged copy must be bit-identical to this (installed) binary: launch() hashes it under a deny-write lock.
    std::vector<wchar_t> self(32768);
    const DWORD n = GetModuleFileNameW(nullptr, self.data(), (DWORD)self.size());
    if (n == 0 || n >= self.size()) return fail(L"own path unknown");
    const std::wstring ownHash = mmsb::sha256File(std::wstring(self.data(), n));
    if (ownHash.empty()) return fail(L"hashing the scanner failed");

    std::wstring err;
    PSID csid = nullptr;
    if (!trusted) {
        // A fresh profile per scan: delete any leftover with this name first (nothing a plugin wrote earlier is reused).
        mmsb::removeContainer(container);
        csid = mmsb::containerSid(container, err);
        if (!csid) return fail(err);
        const bool granted = mmsb::grantContainerReadExecute(stage, csid, err);
        if (!granted) { FreeSid(csid); return fail(err); }
    }
    // Hidden desktop for the child (fails closed: without it a plugin dialog could reach the user's screen).
    // Name: launcher pid + tick count (unique per launcher; the desktop dies with its last handle).
    const std::wstring deskName = L"MMScan" + std::to_wstring(GetCurrentProcessId()) + L"_" + std::to_wstring(GetTickCount64());
    HDESK desk = createHiddenDesktop(deskName, csid, err);
    if (csid) FreeSid(csid);
    if (!desk) return fail(err);
    auto closeDesk = [&] { if (desk) { CloseDesktop(desk); desk = nullptr; } };

    SECURITY_ATTRIBUTES inheritable{sizeof(SECURITY_ATTRIBUTES), nullptr, TRUE};
    HANDLE rd = nullptr, wr = nullptr;
    if (!CreatePipe(&rd, &wr, &inheritable, 0)) { closeDesk(); return fail(mmsb::lastErr(L"CreatePipe")); }
    SetHandleInformation(rd, HANDLE_FLAG_INHERIT, 0);

    mmsb::LaunchRequest r;
    r.exePath = staged;
    r.commandLine = L"\"" + staged + (trusted ? L"\" --answer-trusted " : L"\" --answer ") + std::to_wstring((uint64_t)(uintptr_t)wr) + L" \"" + plugin + L"\"";
    r.sandboxed = !trusted;
    if (!trusted) r.containerName = container;
    r.internetClient = false;
    r.lessPrivileged = true;
    // DAW-E3c2 (threat model 5.3): a plugin DLL with an embedded manifest makes the loader read HKLM SideBySide; an LPAC
    // needs registryRead for that (same allow-listed capability as the plugin host). Sandboxed mode only; never Trusted.
    if (!trusted) r.lpacCapabilities = { L"registryRead" };
    r.allowChildProcesses = false;  // trusted: the job keeps ActiveProcessLimit = 1
    r.memoryLimitMb = 1024;
    r.inherit = {wr};
    r.expectedSha256 = ownHash;
    r.desktopName = deskName;
    mmsb::Launched l;
    const bool ok = mmsb::launch(r, l, err);
    CloseHandle(wr);  // only the child holds the write end now: EOF when it exits
    if (!ok) { CloseHandle(rd); closeDesk(); return fail(err); }
    if (trusted) {
        // launch() gives unsandboxed jobs no UI limits; the child waits for these before it loads the plugin.
        JOBOBJECT_BASIC_UI_RESTRICTIONS ui{};
        ui.UIRestrictionsClass = kTrustedUiLimits;
        if (!SetInformationJobObject(l.job, JobObjectBasicUIRestrictions, &ui, sizeof ui)) {
            const std::wstring why = mmsb::lastErr(L"SetInformationJobObject (UI limits)");
            CloseHandle(rd);
            mmsb::closeLaunched(l);  // kill on close ends the child
            closeDesk();
            return fail(why);
        }
    }

    // Relay (main enforces the 256 KiB cap and the timeout; past the cap this keeps draining so the child never blocks).
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
    std::vector<char> buf(1 << 16);
    size_t relayed = 0;
    for (;;) {
        DWORD got = 0;
        if (!ReadFile(rd, buf.data(), (DWORD)buf.size(), &got, nullptr) || got == 0) break;
        if (relayed <= (size_t)(256 * 1024) && out && out != INVALID_HANDLE_VALUE) writeAll(out, std::string(buf.data(), got));
        relayed += got;
    }
    CloseHandle(rd);
    WaitForSingleObject(l.process, INFINITE);
    DWORD code = 71;
    GetExitCodeProcess(l.process, &code);
    mmsb::closeLaunched(l);
    closeDesk();
    if (!trusted) mmsb::removeContainer(container);
    return (int)code;
}

int removeContainers(int argc, wchar_t** argv) {
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
    for (int i = 2; i < argc; ++i) {
        const std::wstring name = argv[i];
        if (name.rfind(L"MontageMirage.Scan.", 0) != 0 || name.size() > 64) continue;
        const bool existed = mmsb::containerExists(name);
        const auto gone = mmsb::removeStaleContainers({name}, {});
        std::string line = gone.empty() ? "kept " : existed ? "removed " : "absent ";
        for (wchar_t c : name) line += (char)c;  // namespace check above: ASCII letters, digits and dots only
        writeAll(out, line + "\n");
    }
    return 0;
}

}  // namespace

int main() {
    // Crashes end the process with their exception code (no WER/abort dialog that would hang until the timeout).
    SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    _set_abort_behavior(0, _WRITE_ABORT_MSG | _CALL_REPORTFAULT);
    SetDllDirectoryW(L"");  // the current directory is never searched for DLLs
    int argc = 0;
    wchar_t** argv = CommandLineToArgvW(GetCommandLineW(), &argc);  // UTF-16 path, whatever the code page
    if (!argv || argc < 2) return 64;
    const std::wstring mode = argv[1];
    if (mode == L"--remove-containers") { const int rc = removeContainers(argc, argv); LocalFree(argv); return rc; }
    if (mode == L"--formats") {
        LocalFree(argv);
        return writeAll(GetStdHandle(STD_OUTPUT_HANDLE), MM_CLAP ? "VST3 CLAP\n" : "VST3\n") ? 0 : 66;
    }
    if (mode == L"--sandbox") {
        if (argc != 5) { LocalFree(argv); return 64; }
        const std::wstring stage = argv[2], container = argv[3], plugin = argv[4];
        LocalFree(argv);
        const int rc = runLauncher(stage, container, plugin, false);
        ExitProcess((UINT)rc);
    }
    if (mode == L"--trusted") {
        if (argc != 4) { LocalFree(argv); return 64; }
        const std::wstring stage = argv[2], plugin = argv[3];
        LocalFree(argv);
        const int rc = runLauncher(stage, L"", plugin, true);
        ExitProcess((UINT)rc);
    }
    const bool trustedChild = mode == L"--answer-trusted";
    const bool sandboxChild = mode == L"--answer" || trustedChild;
    if (sandboxChild ? argc != 4 : argc != 2) { LocalFree(argv); return 64; }
    const std::wstring path = sandboxChild ? argv[3] : argv[1];
    const std::wstring answerArg = sandboxChild ? argv[2] : L"";
    LocalFree(argv);
    if (!validPluginPath(path)) return 64;

    HANDLE answer = sandboxChild ? takePipeAnswer(answerArg) : takeStdoutAnswer();
    if (!answer) return 65;

    if (trustedChild && !hardenTrustedChild()) { CloseHandle(answer); TerminateProcess(GetCurrentProcess(), 65); return 65; }
    if (sandboxChild && !trustedChild) {
        // Inside the LPAC a module load can be refused (Win32 5, measured in DAW-E3 for the host): report it apart
        // from "no plugin found". A plugin could also exit 67 itself: main only quarantines it (never retried, never trusted).
        HMODULE m = LoadLibraryExW(pluginBinary(path).c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);
        if (!m && GetLastError() == ERROR_ACCESS_DENIED) { CloseHandle(answer); TerminateProcess(GetCurrentProcess(), 67); return 67; }
    }

    std::string body;
    int count = 0;
    if (isClapPath(path)) {
#if MM_CLAP
        const std::string utf8 = juce::String(path.c_str()).toStdString();
        for (const auto& c : mmclap::scanClapFile(pluginBinary(path), utf8, kMaxPlugins, cleanUtf8))
            body += (count++ ? "," : "") + describeClap(c);
#endif
    } else {
        juce::ScopedJuceInitialiser_GUI init;
        juce::VST3PluginFormatHeadless format;
        juce::OwnedArray<juce::PluginDescription> found;
        format.findAllTypesForFile(found, juce::String(path.c_str()));
        for (auto* d : found) {
            if (count == kMaxPlugins) break;
            body += (count++ ? "," : "") + describe(*d);
        }
    }
    const bool ok = writeAll(answer, "{\"v\":1,\"plugins\":[" + body + "]}");
    CloseHandle(answer);
    // Skip static destructors of whatever the plugin left behind: they are not ours to trust.
    TerminateProcess(GetCurrentProcess(), ok ? 0 : 66);
    return ok ? 0 : 66;
}
