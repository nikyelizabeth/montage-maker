// DAW-E3 plugin-host child (docs/spec/2026-11-05-plugin-host-design.md sections 2, 3, 5, 8, 12, 16). Started by the
// service's supervisor (src/PluginHostSupervisor.h) under the RH-2 launcher (src/Sandbox.h) for ONE plugin (alone) or, in
// group mode (DAW-E6b, section 16), for up to kGroupMaxUnits plugins loaded and unloaded over a control mailbox. For every
// plugin ("unit") it maps the shared region whose handle it got, loads the plugin from the path it was given (already
// validated by main: scanned, not quarantined), negotiates the main bus layout, then processes blocks with HandoffServer on
// the unit's own thread until the service unloads the unit or kills the process.
//
// Command lines (all values decimal except handles, which are hex handle values in this process's handle table):
//   alone: mm-plugin-host.exe <region> <event> <stateMailbox> <stateReq> <stateRep> <generation> <channels> <blockFrames>
//                             <slots> <maxMidi> <rate> <kind> <uid> "<plugin path>"
//   group: mm-plugin-host.exe --group <controlMailbox> <controlReq> <controlRep>   (units: GroupCtl load requests)
// DAW-E4a: the state mailbox + its two events carry get/set state requests (design section 10); served on the main thread.
//   kind: e = effect, i = instrument. uid: the scan record's id (8 hex - 8 hex) or "-" for the first class in the file.
//   A .clap path (CLAP SDK builds only) loads through src/ClapInstance.h with uid CLAP- + 32 hex (src/ClapUid.h); its
//   state is the plugin's own bytes (no JUCE wrapper), everything else is the same unit code.
// Status goes back through the region header (`hostReady`): 1 ready, 2 load failed, 3 bus layout refused, 4 region does
// not match, 5 bad arguments (group mode: also the control reply). No pipes, no stdout: the plugin's own output goes to NUL.
// No key material, no other paths. Hardening: no current-directory DLL search (SetDefaultDllDirectories), no error dialogs,
// no crash dialogs; a crash or hang ends this process only (the service bypasses the blamed slot, design sections 7, 16).
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <shellapi.h>
#include <psapi.h>
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cwchar>
#include <limits>
#include <memory>
#include <string>
#include <thread>
#include <vector>

#include <juce_core/juce_core.h>
#include <juce_events/juce_events.h>
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_gui_basics/juce_gui_basics.h>

#include "PluginHandoff.h"
#if MM_CLAP
#include "ClapInstance.h"  // R12a-G3-CLAP-native: a .clap unit runs as a juce::AudioPluginInstance over the CLAP ABI
#endif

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
    // JUCE's TopLevelWindow::visibilityChanged calls toFront (true) (SetForegroundWindow) on every show, so SW_SHOWNA alone
    // would keep the focus only while the Windows foreground lock refuses that request. Skipped for every editor (VST3 and
    // CLAP): an explicit user "Show" activates through toFront in EditorHost::apply. ResizableWindow's other step here
    // (remembering the last position) is not needed: bounds are read from GetWindowRect every pump.
    void visibilityChanged() override {}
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
// DAW-G2: an instrument slot with ch = 2 x N (N > 1) asks for its first N output buses, each stereo (region channels 2b and
// 2b + 1 = bus b, the order JUCE lays enabled buses out in the process buffer). A plugin that refuses that layout runs with its
// main bus only; the extra channels are then silent (the service shows the outputs the plugin really enabled, `outputs`).
int applyMultiOutLayout(juce::AudioPluginInstance& p, uint32_t ch) {
    const int want = (int)ch / 2;
    auto layout = p.getBusesLayout();
    if (want < 2 || (ch % 2) != 0 || layout.outputBuses.size() < 2) return 0;
    const int use = juce::jmin(want, layout.outputBuses.size());
    for (int i = 0; i < layout.inputBuses.size(); ++i) layout.inputBuses.getReference(i) = juce::AudioChannelSet::disabled();
    for (int i = 0; i < layout.outputBuses.size(); ++i)
        layout.outputBuses.getReference(i) = i < use ? juce::AudioChannelSet::stereo() : juce::AudioChannelSet::disabled();
    if (!p.setBusesLayout(layout)) return 0;
    for (int i = 0; i < use; ++i)
        if (p.getChannelCountOfBus(false, i) != 2) return 0;
    return use;
}

bool applyLayout(juce::AudioPluginInstance& p, uint32_t ch, bool instrument, int& outputs) {
    outputs = 1;
    if (instrument && ch > 2) {
        if (const int n = applyMultiOutLayout(p, ch); n > 0) { outputs = n; return true; }
        ch = 2; // fall back to the main bus (stereo); the region's extra channels stay silent
    }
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

// ---- one hosted plugin ("unit") ---------------------------------------------------------------------------------------------
struct UnitArgs {
    uint64_t hRegion = 0, hEvent = 0, hState = 0, hReq = 0, hRep = 0, gen = 0, ch = 0, frames = 0, slots = 0, maxMidi = 0, rate = 0;
    bool instrument = false;
    std::wstring uid, path;
};

bool argsValid(const UnitArgs& a) {
    if (a.gen == 0 || a.gen > 0xFFFFFF || a.rate < 8000 || a.rate > 192000) return false;
    if (a.hRegion == 0 || a.hEvent == 0 || a.hRegion > 0xFFFFFFFFull || a.hEvent > 0xFFFFFFFFull) return false;
    if (a.hState == 0 || a.hReq == 0 || a.hRep == 0 || a.hState > 0xFFFFFFFFull || a.hReq > 0xFFFFFFFFull || a.hRep > 0xFFFFFFFFull) return false;
    if (a.uid.empty() || a.uid.size() > 64) return false;
    for (wchar_t c : a.uid) if (!(iswalnum(c) || c == L'-')) return false;
    // Absolute drive path ending in .vst3 (or .clap in a CLAP build) only (main validated it against the scan cache; this
    // is a second, cheap check).
    const auto& p = a.path;
    return p.size() >= 8 && p.size() <= mmph::kGroupPathMax && iswalpha(p[0]) && p[1] == L':' && p[2] == L'\\'
        && p.find(L':', 2) == std::wstring::npos && p.find(L'"') == std::wstring::npos
        && (_wcsicmp(p.c_str() + p.size() - 5, L".vst3") == 0 || (MM_CLAP && _wcsicmp(p.c_str() + p.size() - 5, L".clap") == 0));
}

bool isClap(const UnitArgs& a) { return a.path.size() > 5 && _wcsicmp(a.path.c_str() + a.path.size() - 5, L".clap") == 0; }

// DAW-E6b blame (design section 16): module address ranges loaded with each unit's plugin, and where to report. The table is
// written on the message thread at load/unload and read by the unhandled-exception filter on the crashing thread.
struct ModRange { std::atomic<uintptr_t> lo { 0 }, hi { 0 }; std::atomic<uint32_t> unit { 0 }; };
ModRange gMods[256];
mmph::GroupCtl* gCtl = nullptr;

void modsAdd(uintptr_t lo, uintptr_t hi, uint32_t unit) {
    for (auto& m : gMods)
        if (m.unit.load() == 0) { m.lo.store(lo); m.hi.store(hi); m.unit.store(unit); return; }
}
void modsDrop(uint32_t unit) { for (auto& m : gMods) if (m.unit.load() == unit) m.unit.store(0); }

std::vector<HMODULE> modules() {
    std::vector<HMODULE> v(1024);
    DWORD need = 0;
    if (!K32EnumProcessModules(GetCurrentProcess(), v.data(), (DWORD)(v.size() * sizeof(HMODULE)), &need)) return {};
    v.resize(std::min<size_t>(v.size(), need / sizeof(HMODULE)));
    return v;
}

LONG WINAPI blameFilter(EXCEPTION_POINTERS* e) {
    if (gCtl && e && e->ExceptionRecord && mmph::groupFatalCode(e->ExceptionRecord->ExceptionCode)) {
        const auto at = (uintptr_t)e->ExceptionRecord->ExceptionAddress;
        for (auto& m : gMods) {
            const uint32_t u = m.unit.load();
            if (u && at >= m.lo.load() && at < m.hi.load()) { uint32_t z = 0; gCtl->faultUnit.compare_exchange_strong(z, u); break; }
        }
    }
    return EXCEPTION_CONTINUE_SEARCH; // the process ends (no dialog: SetErrorMode)
}

struct Unit {
    uint32_t id = 0;
    UnitArgs a;
    bool owned = false; // group mode: the handles were duplicated for this unit and are closed on unload
    mmph::RegionView view;
    uint8_t* stateBase = nullptr;
    std::unique_ptr<juce::AudioPluginInstance> plugin;
    juce::MidiBuffer midi;
    juce::AudioBuffer<float> scratch;
    int pluginChannels = 0;
    int outChannels = 0; // DAW-G2: the plugin's enabled output channels (region channels past them are silent)
    // DAW-E7c2: automatable parameters by VST3 ParamID (sorted, built at load) and the value this host last set on each.
    std::vector<std::pair<uint32_t, juce::AudioProcessorParameter*>> params;
    std::vector<float> paramLast;
    juce::AudioProcessorParameter* grParam = nullptr; // MX5d: the plugin's read-only gain-reduction meter parameter, if it has one
    uint64_t paramsUnknown = 0;
    std::unique_ptr<mmph::HandoffServer> server;
    std::unique_ptr<mmph::StateServer> stateServer;
    std::unique_ptr<mmph::EditorServer> editorServer;
    std::unique_ptr<EditorHost> editorHost;
    std::thread worker;
    std::atomic<bool> stop { false };

    HANDLE wake() const { return (HANDLE)(uintptr_t)a.hEvent; }
    HANDLE stateReq() const { return (HANDLE)(uintptr_t)a.hReq; }
    HANDLE stateRep() const { return (HANDLE)(uintptr_t)a.hRep; }
    mmph::Header* header() const { return view.header(); }

    ~Unit() {
        if (stateBase) UnmapViewOfFile(stateBase);
        if (view.base) UnmapViewOfFile(view.base);
        if (owned)
            for (uint64_t h : { a.hRegion, a.hEvent, a.hState, a.hReq, a.hRep }) if (h) CloseHandle((HANDLE)(uintptr_t)h);
    }
};

void processLoop(Unit& u);

// Message thread. Maps the unit's region + state mailbox, loads the plugin, prepares it. Returns a Status; the region header
// carries the same status (`hostReady` is set to kReady only once the worker runs: startUnit).
uint32_t loadUnit(Unit& u) {
    const auto& a = u.a;
    u.view.lay.channels = (uint32_t)a.ch; u.view.lay.blockFrames = (uint32_t)a.frames; u.view.lay.slots = (uint32_t)a.slots;
    u.view.lay.maxMidi = (uint32_t)a.maxMidi; u.view.lay.generation = (uint32_t)a.gen;
    if (!u.view.lay.compute()) return kBadArgs;
    u.view.base = static_cast<uint8_t*>(MapViewOfFile((HANDLE)(uintptr_t)a.hRegion, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, u.view.lay.total));
    if (!u.view.base) return kBadRegion;
    auto* header = u.header();
    if (!u.view.matches()) { header->hostReady.store(kBadRegion); return kBadRegion; }
    // DAW-E4a state mailbox (design section 10): fixed size, the service wrote the header before we started.
    u.stateBase = static_cast<uint8_t*>(MapViewOfFile((HANDLE)(uintptr_t)a.hState, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, mmph::stateMailboxBytes()));
    if (!u.stateBase) { header->hostReady.store(kBadRegion); return kBadRegion; }
    {
        const auto* sh = reinterpret_cast<const mmph::StateHeader*>(u.stateBase);
        if (sh->magic != mmph::kStateMagic || sh->version != mmph::kStateVersion || sh->generation != (uint32_t)a.gen || sh->window != mmph::kStateWindow) { header->hostReady.store(kBadRegion); return kBadRegion; }
    }
    const auto before = modules();
    if (isClap(a)) {
#if MM_CLAP
        uint32_t detail = 10;
        u.plugin = mmclap::ClapInstance::create(a.path, a.uid, detail);
        if (!u.plugin) { header->detail.store(detail); header->hostReady.store(kLoadFailed); return kLoadFailed; }
#else
        header->detail.store(10u);
        header->hostReady.store(kLoadFailed);
        return kLoadFailed;
#endif
    } else {
        juce::VST3PluginFormat format; // DAW-E5a: the GUI format (editors); processing and state are unchanged
        juce::OwnedArray<juce::PluginDescription> found;
        format.findAllTypesForFile(found, juce::String(a.path.c_str()));
        const juce::PluginDescription* pick = nullptr;
        for (auto* d : found) {
            const std::string id = hex8(d->uniqueId) + "-" + hex8(d->deprecatedUid);
            if (a.uid == L"-" || juce::String(a.uid.c_str()) == juce::String(id)) { pick = d; break; }
        }
        juce::String err;
        if (pick) u.plugin = format.createInstanceFromDescription(*pick, (double)a.rate, (int)a.frames, err);
        if (!u.plugin) {
            // detail: 10 no plugin class found in the file, 11 no class with this uid, 12 the plugin refused to instantiate
            uint32_t detail = found.isEmpty() ? 10u : (pick ? 12u : 11u);
            if (found.isEmpty()) {
                // Which Win32 error stops the module from loading (high 16 bits): 5 access denied, 126 a dependency not
                // found/readable, 1114 the plugin's DllMain failed. Diagnostics only.
                juce::File f(juce::String(a.path.c_str()));
                if (f.isDirectory()) f = f.getChildFile("Contents").getChildFile("x86_64-win").getChildFile(f.getFileName());
                HMODULE m = LoadLibraryExW(f.getFullPathName().toWideCharPointer(), nullptr, LOAD_LIBRARY_SEARCH_DEFAULT_DIRS | LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR);
                const DWORD e = m ? 0 : GetLastError();
                if (m) FreeLibrary(m);
                detail |= (e & 0xFFFFu) << 16;
            }
            header->detail.store(detail);
            header->hostReady.store(kLoadFailed);
            return kLoadFailed;
        }
    }
    if (gCtl) {
        // DAW-E6b blame: every module this load brought in belongs to the unit; a second instance of an already loaded
        // binary is matched by the binary's own module (bundle: Contents\x86_64-win\<name>).
        const auto after = modules();
        auto add = [&](HMODULE h) {
            MODULEINFO mi {};
            if (K32GetModuleInformation(GetCurrentProcess(), h, &mi, sizeof mi)) modsAdd((uintptr_t)mi.lpBaseOfDll, (uintptr_t)mi.lpBaseOfDll + mi.SizeOfImage, u.id);
        };
        for (HMODULE h : after) if (std::find(before.begin(), before.end(), h) == before.end()) add(h);
        juce::File f(juce::String(a.path.c_str()));
        if (f.isDirectory()) f = f.getChildFile("Contents").getChildFile("x86_64-win").getChildFile(f.getFileName());
        if (HMODULE own = GetModuleHandleW(f.getFullPathName().toWideCharPointer())) add(own);
    }
    int outputs = 1;
    if (!applyLayout(*u.plugin, (uint32_t)a.ch, a.instrument, outputs)) { header->hostReady.store(kLayoutRefused); return kLayoutRefused; }
    header->outputs.store((uint32_t)outputs); // DAW-G2
    if (a.instrument) header->outputBuses.store((uint32_t)juce::jlimit(1, 8, u.plugin->getBusCount(false)));
    u.plugin->setRateAndBufferSizeDetails((double)a.rate, (int)a.frames);
    u.plugin->prepareToPlay((double)a.rate, (int)a.frames);
    u.plugin->setNonRealtime(false);
    header->latency.store(u.plugin->getLatencySamples());

    u.midi.ensureSize((size_t)(a.maxMidi ? a.maxMidi : 1) * 16);
    u.pluginChannels = juce::jmax(u.plugin->getTotalNumInputChannels(), u.plugin->getTotalNumOutputChannels());
    u.outChannels = u.plugin->getTotalNumOutputChannels();
    u.scratch.setSize(juce::jmax(u.pluginChannels, (int)a.ch), (int)a.frames);
    // DAW-E7c2: hosted VST3 parameters report their ParamID as the decimal parameter id string.
    for (auto* p : u.plugin->getParameters())
        if (auto* hp = dynamic_cast<juce::HostedAudioProcessorParameter*>(p)) {
            const auto s = hp->getParameterID();
            if (s.isNotEmpty() && s.containsOnly("0123456789")) {
                const auto id = s.getLargeIntValue();
                if (id >= 0 && id <= 0xFFFFFFFFll) u.params.emplace_back((uint32_t)id, p);
            }
        }
    // MX5d: the plugin's gain-reduction meter: a read-only (not automatable) parameter, either categorised as one or named
    // "gain reduction" / "GR". VST3 has no standard flag for it, so a plugin that does neither reports none (never a fake 0).
    for (auto* p : u.plugin->getParameters()) {
        const auto name = p->getName(64).trim();
        const bool named = name.containsIgnoreCase("gain reduction") || name.equalsIgnoreCase("GR") || name.endsWithIgnoreCase(" GR");
        if (p->getCategory() == juce::AudioProcessorParameter::compressorLimiterGainReductionMeter || (named && !p->isAutomatable())) { u.grParam = p; break; }
    }
    std::sort(u.params.begin(), u.params.end(), [](const auto& x, const auto& y) { return x.first < y.first; });
    u.paramLast.assign(u.params.size(), std::numeric_limits<float>::quiet_NaN());
    u.server = std::make_unique<mmph::HandoffServer>(u.view);
    u.stateServer = std::make_unique<mmph::StateServer>(u.stateBase, (uint32_t)a.gen);
    u.editorServer = std::make_unique<mmph::EditorServer>(u.stateBase, (uint32_t)a.gen);
    u.editorHost = std::make_unique<EditorHost>(*u.plugin, *u.editorServer);
    return kReady;
}

// DAW-E4a: processing runs on a worker thread per unit (the priority the main thread had); the main thread is JUCE's message
// thread, where VST3 requires get/set state (JUCE takes a MessageManagerLock otherwise, which would deadlock here). State
// calls therefore run concurrently with processBlock, the normal VST3 contract. The heartbeat stays on the worker, so a hang
// in processBlock is still detected; a plugin stuck in a state call is handled by the service's timeout.
void startUnit(Unit& u, int priority) {
    u.worker = std::thread([&u, priority] { SetThreadPriority(GetCurrentThread(), priority); processLoop(u); });
    u.header()->hostReady.store(kReady);
}

// Message thread: the unit's thread ends, then its editor and plugin are released here (JUCE: message thread).
void unloadUnit(Unit& u) {
    u.stop.store(true);
    SetEvent(u.wake());
    if (u.worker.joinable()) u.worker.join();
    u.editorHost.reset();
    if (u.plugin) { u.plugin->releaseResources(); u.plugin.reset(); }
    modsDrop(u.id);
}

// Message thread: the parameters automation can drive (u.params, sorted by id) as u32 count, then per entry u32 id, u16 name
// bytes, UTF-8 name (at most kParamNameBytes, cut at a code point boundary), at most kParamsMax entries. The names are the
// plugin's text: main strips and bounds them again; nothing here interprets them.
uint32_t writeParamList(Unit& u, std::vector<uint8_t>& out) {
    auto put32 = [&](uint32_t v) { for (int i = 0; i < 4; ++i) out.push_back((uint8_t)(v >> (8 * i))); };
    const uint32_t n = (uint32_t)std::min<size_t>(u.params.size(), mmph::kParamsMax);
    put32(n);
    for (uint32_t k = 0; k < n; ++k) {
        const auto name = u.params[k].second->getName(64).toStdString(); // juce::String -> UTF-8
        size_t len = std::min<size_t>(name.size(), mmph::kParamNameBytes);
        while (len > 0 && len < name.size() && ((uint8_t)name[len] & 0xC0u) == 0x80u) --len; // not inside a code point
        put32(u.params[k].first);
        out.push_back((uint8_t)(len & 0xFF)); out.push_back((uint8_t)(len >> 8));
        out.insert(out.end(), name.begin(), name.begin() + (std::ptrdiff_t)len);
    }
    return (uint32_t)mmph::kStOk;
}

// Message thread, every loop pass: the unit's state request, its editor, its latency.
void serveUnit(Unit& u) {
    if (gCtl) gCtl->busyUnit.store(u.id);
    auto* plugin = u.plugin.get();
    if (u.stateServer->serve(
            [&](std::vector<uint8_t>& out) {
                juce::MemoryBlock mb;
                plugin->getStateInformation(mb);
                if (mb.getSize() > mmph::kStateCap) return (uint32_t)mmph::kStTooLarge; // reported, never truncated
                out.assign(static_cast<const uint8_t*>(mb.getData()), static_cast<const uint8_t*>(mb.getData()) + mb.getSize());
                return (uint32_t)mmph::kStOk;
            },
            [&](const uint8_t* data, size_t n) {
                if (n == 0 || n > (size_t)mmph::kStateCap) return false;
#if MM_CLAP
                // CLAP: the plugin's own state bytes; the plugin's state->load decides (false = refused).
                if (auto* c = dynamic_cast<mmclap::ClapInstance*>(plugin)) return c->loadState(data, n);
#endif
                // Not a VST3 host state (JUCE's wrapper format): refused without calling the plugin.
                if (juce::AudioProcessor::getXmlFromBinary(data, (int)n) == nullptr) return false;
                plugin->setStateInformation(data, (int)n);
                return true;
            },
            [&](std::vector<uint8_t>& out) { return writeParamList(u, out); }))
        SetEvent(u.stateRep());
#if MM_CLAP
    if (auto* c = dynamic_cast<mmclap::ClapInstance*>(plugin)) c->mainThreadTick(); // CLAP main-thread callbacks, latency, resize
#endif
    u.editorHost->pump(); // DAW-E5a: editor commands (same wake event) and the window's current bounds
    // DAW-E6-2: a plugin that changes its latency (restartComponent kLatencyChanged, handled by JUCE on this thread) is
    // re-published here; the service re-plans its delay compensation (untrusted value, clamped by the reader).
    u.header()->latency.store(plugin->getLatencySamples());
    // MX5d: the plugin's reported gain reduction, read as its own text in dB ("-6.0 dB"); off the audio thread. A text without
    // "dB" or a number is none (0), never a made-up value.
    if (u.grParam) {
        const auto text = u.grParam->getText(u.grParam->getValue(), 32);
        const bool hasDb = text.containsIgnoreCase("db");
        u.header()->gainReduction.store(hasDb && text.containsAnyOf("0123456789")
                                            ? mmph::encodeGr((double)text.upToFirstOccurrenceOf("d", false, true).getFloatValue()) : 0u);
    }
    if (gCtl) gCtl->busyUnit.store(0);
}

void pumpMessages() {
    MSG m;
    for (int i = 0; i < 64 && PeekMessageW(&m, nullptr, 0, 0, PM_REMOVE); ++i) { TranslateMessage(&m); DispatchMessageW(&m); }
}

// Block processing (the unit's thread). The service never waits on it; unload stops it, or the service kills the process.
void processLoop(Unit& u) {
    auto* plugin = u.plugin.get();
    auto* header = u.header();
    auto& server = *u.server;
    const double rate = (double)u.a.rate;
    while (!u.stop.load(std::memory_order_relaxed)) {
        WaitForSingleObject(u.wake(), 50);
        header->heartbeat.fetch_add(1, std::memory_order_relaxed);
        server.pump([&](float* const* io, int nch, int n, const mmph::MidiEvt* ev, int mc, const mmph::ParamEvt* pe, int pc) {
            mmph::CpuMeter meter(*header, n, rate); // DAW-E6-2: this block's processing time against its budget (n / rate)
            auto& midi = u.midi;
            // DAW-E3b: blocks were skipped (this host was too slow) and their MIDI is lost, possibly a note-off: release
            // every note (CC 123 all notes off, CC 120 all sound off, every channel) before this block's events.
            const bool gap = server.gap() && u.a.instrument;
            // DAW-E7c2 (automation spec 8.4): JUCE hands parameter changes to a VST3 plugin only at the start of processBlock, so
            // the block is split where a change takes effect; the values are set before each sub-block. The entries were
            // validated by the server (offsets ascending and < n, values 0..1); unknown ids are skipped and counted.
            auto slotOf = [&](uint32_t id) -> int {
                const auto it = std::lower_bound(u.params.begin(), u.params.end(), id, [](const auto& e, uint32_t v) { return e.first < v; });
                return it != u.params.end() && it->first == id ? (int)(it - u.params.begin()) : -1;
            };
            auto differs = [&](const mmph::ParamEvt& e) { const int k = slotOf(e.id); return k >= 0 && !(u.paramLast[(size_t)k] == e.value); };
            int k = 0;
            for (int start = 0; start < n;) {
                for (; k < pc && (int)pe[k].offset <= start; ++k) {
                    const int s = slotOf(pe[k].id);
                    if (s < 0) { ++u.paramsUnknown; continue; }
                    if (u.paramLast[(size_t)s] == pe[k].value) continue;
                    u.paramLast[(size_t)s] = pe[k].value;
                    u.params[(size_t)s].second->setValue(pe[k].value);
                }
                int end = n;
                for (int j = k; j < pc; ++j)
                    if (differs(pe[j])) { end = (int)pe[j].offset; break; }
                const int len = end - start;
                midi.clear();
                if (gap && start == 0) {
                    for (int c = 1; c <= 16; ++c) {
                        midi.addEvent(juce::MidiMessage::allNotesOff(c), 0);
                        midi.addEvent(juce::MidiMessage::allSoundOff(c), 0);
                    }
                }
                for (int i = 0; i < mc; ++i) {
                    const int off = (int)ev[i].offset;
                    if (off < start || off >= end) continue;
                    const int size = ev[i].data[3] >= 1 && ev[i].data[3] <= 3 ? ev[i].data[3] : 3;
                    midi.addEvent(ev[i].data, size, off - start);
                }
                header->busy.store(1, std::memory_order_relaxed); // DAW-E6b blame: inside the plugin
                // The plugin may want more channels than the bus (e.g. disabled aux buses still counted): process in a
                // scratch buffer sized at prepare time, copy the main bus back (the sub-block's range only).
                if (u.pluginChannels == nch) {
                    float* sub[mmph::kMaxChannels];
                    for (int c = 0; c < nch; ++c) sub[c] = io[c] + start;
                    juce::AudioBuffer<float> buf(sub, nch, len);
                    plugin->processBlock(buf, midi);
                } else {
                    auto& scratch = u.scratch;
                    scratch.clear();
                    for (int c = 0; c < nch; ++c) scratch.copyFrom(c, 0, io[c] + start, len);
                    juce::AudioBuffer<float> buf(scratch.getArrayOfWritePointers(), u.pluginChannels, len);
                    plugin->processBlock(buf, midi);
                    // DAW-G2: region channels the plugin has no output for (a refused multi-output layout) are silent
                    for (int c = 0; c < nch; ++c) {
                        if (c < u.outChannels) std::memcpy(io[c] + start, scratch.getReadPointer(c), sizeof(float) * (size_t)len);
                        else std::memset(io[c] + start, 0, sizeof(float) * (size_t)len);
                    }
                }
                header->busy.store(0, std::memory_order_relaxed);
                start = end;
            }
        });
    }
#if MM_CLAP
    if (auto* c = dynamic_cast<mmclap::ClapInstance*>(plugin)) c->audioThreadEnd(); // CLAP: stop_processing on this thread
#endif
}

// ---- alone: one plugin from the command line (the E3-E6 path) ---------------------------------------------------------------
int runAlone(int argc, wchar_t** argv) {
    if (argc != 15) return 64;
    Unit u;
    auto& a = u.a;
    const bool parsed = parseU64(argv[1], 16, a.hRegion) && parseU64(argv[2], 16, a.hEvent) && parseU64(argv[3], 16, a.hState)
        && parseU64(argv[4], 16, a.hReq) && parseU64(argv[5], 16, a.hRep) && parseU64(argv[6], 10, a.gen)
        && parseU64(argv[7], 10, a.ch) && parseU64(argv[8], 10, a.frames) && parseU64(argv[9], 10, a.slots)
        && parseU64(argv[10], 10, a.maxMidi) && parseU64(argv[11], 10, a.rate);
    const std::wstring kind = argv[12];
    a.uid = argv[13]; a.path = argv[14];
    a.instrument = kind == L"i";
    if (!parsed || (kind != L"e" && kind != L"i") || !argsValid(a)) return 64;
    u.id = 1;

    juce::ScopedJuceInitialiser_GUI init;
    const uint32_t st = loadUnit(u);
    if (st != kReady) { u.plugin.reset(); return st == kBadRegion ? 66 : (st == kLayoutRefused ? 68 : (st == kLoadFailed ? 67 : 64)); }
    startUnit(u, GetThreadPriority(GetCurrentThread()));

    // Control loop: state requests, and Win32/JUCE messages the plugin posts (callAsync, AsyncUpdater) are dispatched here.
    HANDLE req = u.stateReq();
    for (;;) {
        MsgWaitForMultipleObjects(1, &req, FALSE, 20, QS_ALLINPUT);
        serveUnit(u);
        pumpMessages();
    }
}

// ---- group: units loaded and unloaded over the control mailbox (DAW-E6b, design section 16) -------------------------------
int runGroup(int argc, wchar_t** argv) {
    if (argc != 5) return 64;
    uint64_t hCtl = 0, hReq = 0, hRep = 0;
    if (!parseU64(argv[2], 16, hCtl) || !parseU64(argv[3], 16, hReq) || !parseU64(argv[4], 16, hRep)) return 64;
    if (!hCtl || !hReq || !hRep || hCtl > 0xFFFFFFFFull || hReq > 0xFFFFFFFFull || hRep > 0xFFFFFFFFull) return 64;
    auto* base = static_cast<uint8_t*>(MapViewOfFile((HANDLE)(uintptr_t)hCtl, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, mmph::groupCtlBytes()));
    if (!base) return 65;
    auto* ctl = reinterpret_cast<mmph::GroupCtl*>(base);
    if (ctl->magic != mmph::kGroupMagic || ctl->version != mmph::kGroupVersion || ctl->maxUnits != mmph::kGroupMaxUnits) return 66;
    HANDLE req = (HANDLE)(uintptr_t)hReq, rep = (HANDLE)(uintptr_t)hRep;
    gCtl = ctl;
    SetUnhandledExceptionFilter(blameFilter);

    juce::ScopedJuceInitialiser_GUI init;
    const int priority = GetThreadPriority(GetCurrentThread());
    std::vector<std::unique_ptr<Unit>> units;
    uint32_t lastSeq = 0;
    ctl->alive.store(1);

    for (;;) {
        HANDLE hs[1 + mmph::kGroupMaxUnits];
        DWORD n = 0;
        hs[n++] = req;
        for (auto& u : units) hs[n++] = u->stateReq();
        MsgWaitForMultipleObjects(n, hs, FALSE, 20, QS_ALLINPUT);

        const uint32_t s = ctl->reqSeq.load(std::memory_order_acquire);
        if (s != lastSeq) {
            lastSeq = s;
            uint32_t status = mmph::kGrBadArgs, detail = 0;
            const uint32_t op = ctl->op, id = ctl->unit;
            if (op == mmph::kGrLoad && id >= 1 && id <= 0xFFFF) {
                bool dup = false;
                for (auto& u : units) dup = dup || u->id == id;
                auto u = std::make_unique<Unit>();
                u->id = id; u->owned = true;
                auto& a = u->a;
                a.hRegion = ctl->hRegion; a.hEvent = ctl->hWake; a.hState = ctl->hState; a.hReq = ctl->hReq; a.hRep = ctl->hRep;
                a.gen = ctl->generation; a.ch = ctl->channels; a.frames = ctl->blockFrames; a.slots = ctl->slots; a.maxMidi = ctl->maxMidi; a.rate = ctl->rate;
                a.instrument = ctl->kind == 'i';
                const uint32_t ul = std::min<uint32_t>(ctl->uidLen, 64), pl = std::min<uint32_t>(ctl->pathLen, mmph::kGroupPathMax);
                for (uint32_t i = 0; i < ul; ++i) a.uid.push_back((wchar_t)ctl->uid[i]);
                for (uint32_t i = 0; i < pl; ++i) a.path.push_back((wchar_t)ctl->path[i]);
                if (dup || (ctl->kind != 'e' && ctl->kind != 'i') || !argsValid(a)) status = mmph::kGrBadArgs;
                else if (units.size() >= mmph::kGroupMaxUnits) status = mmph::kGrFull;
                else {
                    ctl->busyUnit.store(id); // a crash while loading blames this unit
                    status = loadUnit(*u);
                    ctl->busyUnit.store(0);
                    if (status == kReady) { startUnit(*u, priority); units.push_back(std::move(u)); status = mmph::kGrOk; }
                    else { detail = u->view.base ? u->header()->detail.load() : 0; u->plugin.reset(); modsDrop(id); }
                }
            } else if (op == mmph::kGrUnload) {
                status = mmph::kGrNoUnit;
                for (size_t i = 0; i < units.size(); ++i)
                    if (units[i]->id == id) {
                        ctl->busyUnit.store(id);
                        unloadUnit(*units[i]);
                        ctl->busyUnit.store(0);
                        units.erase(units.begin() + (std::ptrdiff_t)i);
                        status = mmph::kGrOk;
                        break;
                    }
            }
            ctl->status = status; ctl->detail = detail;
            ctl->repSeq.store(s, std::memory_order_release);
            SetEvent(rep);
        }
        for (auto& u : units) serveUnit(*u);
        pumpMessages();
        SetUnhandledExceptionFilter(blameFilter); // a plugin may have replaced it
    }
}

}  // namespace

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
    if (!argv) return 64;
    const bool group = argc >= 2 && std::wcscmp(argv[1], L"--group") == 0;
    // argv stays allocated for the process lifetime (the loops below never return normally)
    return group ? runGroup(argc, argv) : runAlone(argc, argv);
}
