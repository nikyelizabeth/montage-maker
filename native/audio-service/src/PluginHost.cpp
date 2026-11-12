// DAW-E3 plugin-host child (docs/spec/2026-11-05-plugin-host-design.md sections 2, 3, 5, 8, 12). Started by the service's
// supervisor (src/PluginHostSupervisor.h) under the RH-2 launcher (src/Sandbox.h) for ONE plugin: maps the shared region
// whose handle it inherited, loads the plugin from the path it was given (already validated by main: scanned, not
// quarantined), negotiates the main bus layout, then processes blocks with HandoffServer until the service kills it.
//
// Command line (all values decimal except handles, which are hex handle values in this process's handle table):
//   mm-plugin-host.exe <region> <event> <stateMailbox> <stateReq> <stateRep> <generation> <channels> <blockFrames> <slots>
//                      <maxMidi> <rate> <kind> <uid> "<plugin path>"
// DAW-E4a: the state mailbox + its two events carry get/set state requests (design section 10); served on the main thread.
//   kind: e = effect, i = instrument. uid: the scan record's id (8 hex - 8 hex) or "-" for the first class in the file.
// Status goes back through the region header (`hostReady`): 1 ready, 2 load failed, 3 bus layout refused, 4 region does
// not match, 5 bad arguments. No pipes, no stdout: the plugin's own output goes to NUL. No key material, no other paths.
// Hardening: no current-directory DLL search (SetDefaultDllDirectories), no error dialogs, no crash dialogs; a crash or
// hang ends this process only (the service bypasses the slot, design section 7).
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#include <cstdio>
#include <cwchar>
#include <string>
#include <thread>
#include <vector>

#include <juce_core/juce_core.h>
#include <juce_events/juce_events.h>
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_processors_headless/juce_audio_processors_headless.h>

#include "PluginHandoff.h"

namespace {

enum Status : uint32_t { kReady = 1, kLoadFailed = 2, kLayoutRefused = 3, kBadRegion = 4, kBadArgs = 5 };

bool parseU64(const wchar_t* s, int base, uint64_t& out) {
    if (!s || !*s || std::wcslen(s) > 20) return false;
    wchar_t* end = nullptr;
    out = std::wcstoull(s, &end, base);
    return end && *end == 0;
}

std::string hex8(int v) { char b[12]; std::snprintf(b, sizeof b, "%08X", (unsigned)v); return b; }

void quietStdio() {
    HANDLE nul = CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_EXISTING, 0, nullptr);
    if (nul != INVALID_HANDLE_VALUE) { SetStdHandle(STD_OUTPUT_HANDLE, nul); SetStdHandle(STD_ERROR_HANDLE, nul); }
    FILE* f = nullptr;
    freopen_s(&f, "NUL", "w", stdout);
    freopen_s(&f, "NUL", "w", stderr);
}

juce::AudioChannelSet setFor(uint32_t ch) {
    if (ch == 1) return juce::AudioChannelSet::mono();
    if (ch == 2) return juce::AudioChannelSet::stereo();
    auto canon = juce::AudioChannelSet::canonicalChannelSet((int)ch);
    return canon.size() == (int)ch ? canon : juce::AudioChannelSet::discreteChannels((int)ch);
}

// Main bus in/out = the negotiated channel count (instrument: no input); every auxiliary bus disabled (design section 5:
// unconnected auxiliary buses are disabled and reported by main from the scan record).
bool applyLayout(juce::AudioPluginInstance& p, uint32_t ch, bool instrument) {
    auto layout = p.getBusesLayout();
    const auto set = setFor(ch);
    if (layout.outputBuses.isEmpty()) return false;
    for (int i = 0; i < layout.inputBuses.size(); ++i) layout.inputBuses.getReference(i) = juce::AudioChannelSet::disabled();
    for (int i = 1; i < layout.outputBuses.size(); ++i) layout.outputBuses.getReference(i) = juce::AudioChannelSet::disabled();
    layout.outputBuses.getReference(0) = set;
    if (!instrument) {
        if (layout.inputBuses.isEmpty()) return false;
        layout.inputBuses.getReference(0) = set;
    }
    if (!p.setBusesLayout(layout)) return false;
    return p.getMainBusNumOutputChannels() == (int)ch && (instrument || p.getMainBusNumInputChannels() == (int)ch);
}

}  // namespace

static void processLoop(mmph::HandoffServer& server, mmph::Header* header, HANDLE wake, bool instrument, juce::MidiBuffer& midi,
                        juce::AudioBuffer<float>& scratch, int pluginChannels, juce::AudioPluginInstance& pluginRef);

int main() {
    SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    _set_abort_behavior(0, _WRITE_ABORT_MSG | _CALL_REPORTFAULT);
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
    SetDllDirectoryW(L"");
    quietStdio();

    int argc = 0;
    wchar_t** argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!argv || argc != 15) return 64;
    uint64_t hRegion = 0, hEvent = 0, hState = 0, hReq = 0, hRep = 0, gen = 0, ch = 0, frames = 0, slots = 0, maxMidi = 0, rate = 0;
    const bool parsed = parseU64(argv[1], 16, hRegion) && parseU64(argv[2], 16, hEvent) && parseU64(argv[3], 16, hState)
        && parseU64(argv[4], 16, hReq) && parseU64(argv[5], 16, hRep) && parseU64(argv[6], 10, gen)
        && parseU64(argv[7], 10, ch) && parseU64(argv[8], 10, frames) && parseU64(argv[9], 10, slots)
        && parseU64(argv[10], 10, maxMidi) && parseU64(argv[11], 10, rate);
    const std::wstring kind = argv[12], uid = argv[13], path = argv[14];
    LocalFree(argv);
    if (!parsed || gen == 0 || gen > 0xFFFFFF || rate < 8000 || rate > 192000) return 64;
    if (hState == 0 || hReq == 0 || hRep == 0 || hState > 0xFFFFFFFFull || hReq > 0xFFFFFFFFull || hRep > 0xFFFFFFFFull) return 64;
    if (kind != L"e" && kind != L"i") return 64;
    if (uid.size() > 64) return 64;
    // Absolute drive path ending in .vst3 only (main validated it against the scan cache; this is a second, cheap check).
    if (path.size() < 8 || path.size() > 32767 || !iswalpha(path[0]) || path[1] != L':' || path[2] != L'\\'
        || path.find(L':', 2) != std::wstring::npos || _wcsicmp(path.c_str() + path.size() - 5, L".vst3") != 0) return 64;

    mmph::RegionView view;
    view.lay.channels = (uint32_t)ch; view.lay.blockFrames = (uint32_t)frames; view.lay.slots = (uint32_t)slots;
    view.lay.maxMidi = (uint32_t)maxMidi; view.lay.generation = (uint32_t)gen;
    if (!view.lay.compute()) return 64;
    HANDLE map = (HANDLE)(uintptr_t)hRegion, wake = (HANDLE)(uintptr_t)hEvent;
    view.base = static_cast<uint8_t*>(MapViewOfFile(map, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, view.lay.total));
    if (!view.base) return 65;
    auto* header = view.header();
    if (!view.matches()) { header->hostReady.store(kBadRegion); return 66; }
    // DAW-E4a state mailbox (design section 10): fixed size, the service wrote the header before we started.
    auto* stateBase = static_cast<uint8_t*>(MapViewOfFile((HANDLE)(uintptr_t)hState, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, mmph::stateMailboxBytes()));
    if (!stateBase) { header->hostReady.store(kBadRegion); return 66; }
    {
        const auto* sh = reinterpret_cast<const mmph::StateHeader*>(stateBase);
        if (sh->magic != mmph::kStateMagic || sh->version != mmph::kStateVersion || sh->generation != (uint32_t)gen || sh->window != mmph::kStateWindow) { header->hostReady.store(kBadRegion); return 66; }
    }
    HANDLE stateReq = (HANDLE)(uintptr_t)hReq, stateRep = (HANDLE)(uintptr_t)hRep;

    const bool instrument = kind == L"i";
    std::unique_ptr<juce::AudioPluginInstance> plugin;
    juce::ScopedJuceInitialiser_GUI init;
    {
        juce::VST3PluginFormatHeadless format;
        juce::OwnedArray<juce::PluginDescription> found;
        format.findAllTypesForFile(found, juce::String(path.c_str()));
        const juce::PluginDescription* pick = nullptr;
        for (auto* d : found) {
            const std::string id = hex8(d->uniqueId) + "-" + hex8(d->deprecatedUid);
            if (uid == L"-" || juce::String(uid.c_str()) == juce::String(id)) { pick = d; break; }
        }
        juce::String err;
        if (pick) plugin = format.createInstanceFromDescription(*pick, (double)rate, (int)frames, err);
        if (!plugin) {
            // detail: 10 no plugin class found in the file, 11 no class with this uid, 12 the plugin refused to instantiate
            uint32_t detail = found.isEmpty() ? 10u : (pick ? 12u : 11u);
            if (found.isEmpty()) {
                // Which Win32 error stops the module from loading (high 16 bits): 5 access denied, 126 a dependency not
                // found/readable, 1114 the plugin's DllMain failed. Diagnostics only.
                juce::File f(juce::String(path.c_str()));
                if (f.isDirectory()) f = f.getChildFile("Contents").getChildFile("x86_64-win").getChildFile(f.getFileName());
                HMODULE m = LoadLibraryExW(f.getFullPathName().toWideCharPointer(), nullptr, LOAD_LIBRARY_SEARCH_DEFAULT_DIRS | LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR);
                const DWORD e = m ? 0 : GetLastError();
                if (m) FreeLibrary(m);
                detail |= (e & 0xFFFFu) << 16;
            }
            header->detail.store(detail);
            header->hostReady.store(kLoadFailed);
            return 67;
        }
    }
    if (!applyLayout(*plugin, (uint32_t)ch, instrument)) { header->hostReady.store(kLayoutRefused); return 68; }
    plugin->setRateAndBufferSizeDetails((double)rate, (int)frames);
    plugin->prepareToPlay((double)rate, (int)frames);
    plugin->setNonRealtime(false);
    header->latency.store(plugin->getLatencySamples());

    juce::MidiBuffer midi;
    midi.ensureSize((size_t)(maxMidi ? maxMidi : 1) * 16);
    const int pluginChannels = juce::jmax(plugin->getTotalNumInputChannels(), plugin->getTotalNumOutputChannels());
    juce::AudioBuffer<float> scratch(juce::jmax(pluginChannels, (int)ch), (int)frames);
    mmph::HandoffServer server(view);
    mmph::StateServer stateServer(stateBase, (uint32_t)gen);

    // DAW-E4a: processing runs on a worker thread (same priority this thread had); this main thread is JUCE's message
    // thread, where VST3 requires get/set state (JUCE takes a MessageManagerLock otherwise, which would deadlock here). State
    // calls therefore run concurrently with processBlock, the normal VST3 contract. The heartbeat stays on the worker, so
    // a hang in processBlock is still detected; a plugin stuck in a state call is handled by the service's timeout.
    const int priority = GetThreadPriority(GetCurrentThread());
    std::thread worker([&] {
        SetThreadPriority(GetCurrentThread(), priority);
        processLoop(server, header, wake, instrument, midi, scratch, pluginChannels, *plugin);
    });
    header->hostReady.store(kReady);

    // Control loop: state requests, and Win32/JUCE messages the plugin posts (callAsync, AsyncUpdater) are dispatched here.
    for (;;) {
        MsgWaitForMultipleObjects(1, &stateReq, FALSE, 20, QS_ALLINPUT);
        if (stateServer.serve(
                [&](std::vector<uint8_t>& out) {
                    juce::MemoryBlock mb;
                    plugin->getStateInformation(mb);
                    if (mb.getSize() > mmph::kStateCap) return (uint32_t)mmph::kStTooLarge; // reported, never truncated
                    out.assign(static_cast<const uint8_t*>(mb.getData()), static_cast<const uint8_t*>(mb.getData()) + mb.getSize());
                    return (uint32_t)mmph::kStOk;
                },
                [&](const uint8_t* data, size_t n) {
                    // Not a VST3 host state (JUCE's wrapper format): refused without calling the plugin.
                    if (n == 0 || n > (size_t)mmph::kStateCap || juce::AudioProcessor::getXmlFromBinary(data, (int)n) == nullptr) return false;
                    plugin->setStateInformation(data, (int)n);
                    return true;
                }))
            SetEvent(stateRep);
        MSG m;
        for (int i = 0; i < 64 && PeekMessageW(&m, nullptr, 0, 0, PM_REMOVE); ++i) { TranslateMessage(&m); DispatchMessageW(&m); }
    }
}

// Block processing (worker thread). The service never waits on it; it kills the process to stop it.
static void processLoop(mmph::HandoffServer& server, mmph::Header* header, HANDLE wake, bool instrument, juce::MidiBuffer& midi,
                        juce::AudioBuffer<float>& scratch, int pluginChannels, juce::AudioPluginInstance& pluginRef) {
    auto* plugin = &pluginRef;
    for (;;) {
        WaitForSingleObject(wake, 50);
        header->heartbeat.fetch_add(1, std::memory_order_relaxed);
        server.pump([&](float* const* io, int nch, int n, const mmph::MidiEvt* ev, int mc) {
            midi.clear();
            // DAW-E3b: blocks were skipped (this host was too slow) and their MIDI is lost, possibly a note-off: release
            // every note (CC 123 all notes off, CC 120 all sound off, every channel) before this block's events.
            if (server.gap() && instrument) {
                for (int c = 1; c <= 16; ++c) {
                    midi.addEvent(juce::MidiMessage::allNotesOff(c), 0);
                    midi.addEvent(juce::MidiMessage::allSoundOff(c), 0);
                }
            }
            for (int i = 0; i < mc; ++i) {
                const int size = ev[i].data[3] >= 1 && ev[i].data[3] <= 3 ? ev[i].data[3] : 3;
                midi.addEvent(ev[i].data, size, (int)ev[i].offset);
            }
            // The plugin may want more channels than the bus (e.g. disabled aux buses still counted): process in a
            // scratch buffer sized at prepare time, copy the main bus back.
            if (pluginChannels <= nch) {
                juce::AudioBuffer<float> buf(io, nch, n);
                plugin->processBlock(buf, midi);
            } else {
                scratch.clear();
                for (int c = 0; c < nch; ++c) scratch.copyFrom(c, 0, io[c], n);
                juce::AudioBuffer<float> buf(scratch.getArrayOfWritePointers(), pluginChannels, n);
                plugin->processBlock(buf, midi);
                for (int c = 0; c < nch; ++c) std::memcpy(io[c], scratch.getReadPointer(c), sizeof(float) * (size_t)n);
            }
        });
    }
}
