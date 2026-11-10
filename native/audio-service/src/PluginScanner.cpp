// DAW-E2 plugin scanner (docs/spec/2026-11-05-plugin-host-design.md section 6). Short-lived child started by Electron
// main (src/main/pluginScanner.ts) for ONE plugin file: loads it with JUCE's headless VST3 format, prints one JSON object
// {"v":1,"plugins":[...]} on the stdout handle it inherited, exits 0. A plugin crash ends this process (main quarantines
// the file); a hang is killed by main's timeout. Main re-validates everything printed here (strict schema, caps).
// Hardening: no current-directory DLL search, no error dialogs, plugin writes to stdout/stderr go to NUL so they cannot
// corrupt the answer. Never started by the audio service, never at app start, never on an audio thread.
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

bool writeAll(HANDLE h, const std::string& s) {
    const char* p = s.data();
    DWORD left = (DWORD)s.size();
    while (left) { DWORD n = 0; if (!WriteFile(h, p, left, &n, nullptr) || n == 0) return false; p += n; left -= n; }
    return true;
}

// Keeps the inherited stdout for the answer and points the process's stdout/stderr (Win32 and CRT) at NUL.
HANDLE takeAnswerChannel() {
    HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE), answer = nullptr;
    if (out == nullptr || out == INVALID_HANDLE_VALUE) return nullptr;
    if (!DuplicateHandle(GetCurrentProcess(), out, GetCurrentProcess(), &answer, 0, FALSE, DUPLICATE_SAME_ACCESS)) return nullptr;
    HANDLE nul = CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_EXISTING, 0, nullptr);
    if (nul != INVALID_HANDLE_VALUE) { SetStdHandle(STD_OUTPUT_HANDLE, nul); SetStdHandle(STD_ERROR_HANDLE, nul); }
    FILE* f = nullptr;
    freopen_s(&f, "NUL", "w", stdout);
    freopen_s(&f, "NUL", "w", stderr);
    return answer;
}

}  // namespace

int main() {
    // Crashes end the process with their exception code (no WER/abort dialog that would hang until the timeout).
    SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    _set_abort_behavior(0, _WRITE_ABORT_MSG | _CALL_REPORTFAULT);
    SetDllDirectoryW(L"");  // the current directory is never searched for DLLs
    int argc = 0;
    wchar_t** argv = CommandLineToArgvW(GetCommandLineW(), &argc);  // UTF-16 path, whatever the code page
    if (!argv || argc != 2) return 64;
    const std::wstring path = argv[1];
    LocalFree(argv);
    if (path.size() < 8 || path.size() > 32767 || path.find(L'\0') != std::wstring::npos) return 64;
    // Absolute drive path ending in .vst3 only (main already sanitised it; this is a second, cheap check).
    if (!iswalpha(path[0]) || path[1] != L':' || path[2] != L'\\' || path.find(L':', 2) != std::wstring::npos) return 64;
    if (_wcsicmp(path.c_str() + path.size() - 5, L".vst3") != 0) return 64;

    HANDLE answer = takeAnswerChannel();
    if (!answer) return 65;

    std::string body;
    int count = 0;
    {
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
