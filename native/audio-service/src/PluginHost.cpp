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
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_gui_basics/juce_gui_basics.h>

#include "PluginHandoff.h"

namespace {

// ---- DAW-E5a: the plugin's editor window (design section 15) ------------------------------------------------------------
// A top-level native window of this process (never parented into an Electron window). No owner and no taskbar style, so
// JUCE gives it WS_EX_TOOLWINDOW: not in the taskbar or Alt-Tab. Shown with SW_SHOWNA (JUCE's setVisible), so restoring it
// never steals focus; only an explicit user "Show" asks for activation. Bounds are physical pixels of the outer window
// (this process is per-monitor DPI v2 aware; JUCE scales the editor's content per monitor). The window's close button
// closes the editor (the plugin keeps running) and is reported as closed by the user.
class EditorWindow final : public juce::DocumentWindow
{
public:
    explicit EditorWindow (std::function<void()> onClose)
        : juce::DocumentWindow ("Plugin editor", juce::Colours::black, juce::DocumentWindow::closeButton, false), closed (std::move (onClose))
    {
        setUsingNativeTitleBar (true);
    }
    void closeButtonPressed() override { if (closed) closed(); }
    // TopLevelWindow adds windowAppearsOnTaskbar by default (also when JUCE recreates the peer): never for an editor.
    int getDesktopWindowStyleFlags() const override
    {
        return juce::DocumentWindow::getDesktopWindowStyleFlags() & ~juce::ComponentPeer::windowAppearsOnTaskbar;
    }

private:
    std::function<void()> closed;
};

class EditorHost
{
public:
    EditorHost (juce::AudioPluginInstance& p, mmph::EditorServer& s) : plugin (p), server (s) {}
    ~EditorHost() { destroy(); }

    // Message thread, every loop iteration: newest command first, then what the window looks like now.
    void pump()
    {
        mmph::EditorDesired d; uint32_t n = 0; bool valid = false;
        if (server.take (d, n, valid))
        {
            ackSeq = n;
            if (! valid) { ++refused; ackStatus = mmph::kAckRefused; dirty = true; }
            else apply (d);
        }
        if (userClosed) { userClosed = false; destroy(); state = mmph::kEdStateClosed; reason = mmph::kEdReasonUser; dirty = true; }
        mmph::EditorRect r = rect;
        if (window)
        {
            RECT w {};
            if (auto* h = (HWND) window->getWindowHandle(); h && GetWindowRect (h, &w))
                r = clampRect ({ (int32_t) w.left, (int32_t) w.top, (int32_t) (w.right - w.left), (int32_t) (w.bottom - w.top) });
        }
        if (dirty || r.x != rect.x || r.y != rect.y || r.w != rect.w || r.h != rect.h)
        {
            rect = r; dirty = false;
            server.report (ackSeq, ackStatus, state, reason, flags, refused, rect);
        }
    }

private:
    juce::AudioPluginInstance& plugin;
    mmph::EditorServer& server;
    std::unique_ptr<EditorWindow> window;
    juce::AudioProcessorEditor* editor = nullptr; // owned by the window's content
    uint32_t ackSeq = 0, ackStatus = 0, state = mmph::kEdStateNone, reason = 0, flags = 0, refused = 0;
    mmph::EditorRect rect;
    bool dirty = false, userClosed = false;

    static mmph::EditorRect clampRect (mmph::EditorRect r)
    {
        auto c = [] (int32_t v, int32_t lo, int32_t hi) { return v < lo ? lo : (v > hi ? hi : v); };
        return { c (r.x, -mmph::kEditorCoordMax, mmph::kEditorCoordMax), c (r.y, -mmph::kEditorCoordMax, mmph::kEditorCoordMax),
                 c (r.w, 0, mmph::kEditorSizeMax), c (r.h, 0, mmph::kEditorSizeMax) };
    }

    void destroy()
    {
        if (window) { window->setVisible (false); window->clearContentComponent(); window.reset(); }
        if (editor) { delete editor; editor = nullptr; }
        flags = 0;
    }

    bool create()
    {
        if (! plugin.hasEditor()) { state = mmph::kEdStateUnavailable; reason = mmph::kEdReasonNoEditor; return false; }
        editor = plugin.createEditorIfNeeded();
        if (! editor) { state = mmph::kEdStateUnavailable; reason = mmph::kEdReasonCreateFailed; return false; }
        window = std::make_unique<EditorWindow> ([this] { userClosed = true; });
        const bool resizable = editor->isResizable();
        window->setContentNonOwned (editor, true); // the window's size follows the editor's (and the editor's limits)
        window->setResizable (resizable, false);
        if (resizable)
            if (auto* k = editor->getConstrainer())
            {
                const auto b = window->getContentComponentBorder();
                window->setResizeLimits (k->getMinimumWidth() + b.getLeftAndRight(), k->getMinimumHeight() + b.getTopAndBottom(),
                                         k->getMaximumWidth() + b.getLeftAndRight(), k->getMaximumHeight() + b.getTopAndBottom());
            }
        flags = resizable ? mmph::kEdFlagResizable : 0u;
        // No windowAppearsOnTaskbar (see EditorWindow): JUCE then creates the window with WS_EX_TOOLWINDOW.
        window->addToDesktop (window->getDesktopWindowStyleFlags());
        if (! window->getWindowHandle()) { destroy(); state = mmph::kEdStateUnavailable; reason = mmph::kEdReasonCreateFailed; return false; }
        return true;
    }

    void place (const mmph::EditorDesired& d)
    {
        auto* h = (HWND) window->getWindowHandle();
        if (! h) return;
        UINT f = SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER;
        const bool size = (flags & mmph::kEdFlagResizable) && d.r.w > 0 && d.r.h > 0; // fixed-size editors keep their size
        if (! size) f |= SWP_NOSIZE;
        SetWindowPos (h, nullptr, d.r.x, d.r.y, d.r.w, d.r.h, f); // the size passes through the window's constrainer
    }

    void apply (const mmph::EditorDesired& d)
    {
        ackStatus = mmph::kAckApplied; dirty = true;
        if (d.mode == mmph::kModeClosed)
        {
            const bool had = window != nullptr;
            destroy();
            if (state != mmph::kEdStateUnavailable || had) { state = mmph::kEdStateClosed; reason = mmph::kEdReasonCommand; }
            return;
        }
        if (! window && d.mode == mmph::kModeHidden) return; // parking an editor that is not open: nothing to do
        if (! window && ! create()) { ackStatus = mmph::kAckUnavailable; return; }
        // Title: main already stripped control/bidi characters and cut it; the same rule is applied again (untrusted).
        std::wstring t;
        for (uint32_t i = 0; i < d.titleLen; ++i) if (mmph::editorTitleChar (d.title[i])) t.push_back ((wchar_t) d.title[i]);
        window->setName (t.empty() ? juce::String ("Plugin editor") : juce::String (t.c_str()));
        place (d);
        if (d.mode == mmph::kModeShown)
        {
            window->setVisible (true);  // SW_SHOWNA: no focus steal
            if (d.activate) window->toFront (true);
            state = mmph::kEdStateShown;
        }
        else { window->setVisible (false); state = mmph::kEdStateHidden; }
        reason = 0;
    }
};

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
                        juce::AudioBuffer<float>& scratch, int pluginChannels, juce::AudioPluginInstance& pluginRef, double rate);

int main() {
    SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    _set_abort_behavior(0, _WRITE_ABORT_MSG | _CALL_REPORTFAULT);
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_DEFAULT_DIRS);
    SetDllDirectoryW(L"");
    // DAW-E5a: per-monitor DPI v2 before any window exists (editor bounds are physical pixels, design section 15).
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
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
        juce::VST3PluginFormat format; // DAW-E5a: the GUI format (editors); processing and state are unchanged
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
    mmph::EditorServer editorServer(stateBase, (uint32_t)gen);
    EditorHost editorHost(*plugin, editorServer);

    // DAW-E4a: processing runs on a worker thread (same priority this thread had); this main thread is JUCE's message
    // thread, where VST3 requires get/set state (JUCE takes a MessageManagerLock otherwise, which would deadlock here). State
    // calls therefore run concurrently with processBlock, the normal VST3 contract. The heartbeat stays on the worker, so
    // a hang in processBlock is still detected; a plugin stuck in a state call is handled by the service's timeout.
    const int priority = GetThreadPriority(GetCurrentThread());
    std::thread worker([&] {
        SetThreadPriority(GetCurrentThread(), priority);
        processLoop(server, header, wake, instrument, midi, scratch, pluginChannels, *plugin, (double)rate);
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
        editorHost.pump(); // DAW-E5a: editor commands (same wake event) and the window's current bounds
        // DAW-E6-2: a plugin that changes its latency (restartComponent kLatencyChanged, handled by JUCE on this thread)
        // is re-published here; the service re-plans its delay compensation (untrusted value, clamped by the reader).
        header->latency.store(plugin->getLatencySamples());
    }
}

// Block processing (worker thread). The service never waits on it; it kills the process to stop it.
static void processLoop(mmph::HandoffServer& server, mmph::Header* header, HANDLE wake, bool instrument, juce::MidiBuffer& midi,
                        juce::AudioBuffer<float>& scratch, int pluginChannels, juce::AudioPluginInstance& pluginRef, double rate) {
    auto* plugin = &pluginRef;
    for (;;) {
        WaitForSingleObject(wake, 50);
        header->heartbeat.fetch_add(1, std::memory_order_relaxed);
        server.pump([&](float* const* io, int nch, int n, const mmph::MidiEvt* ev, int mc) {
            mmph::CpuMeter meter(*header, n, rate); // DAW-E6-2: this block's processing time against its budget (n / rate)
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
