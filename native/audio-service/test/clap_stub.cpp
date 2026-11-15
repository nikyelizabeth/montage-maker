// Test-only CLAP "plugins" (never shipped, built only with the CLAP SDK): R12a-G3-CLAP-native fixtures.
// Default build (MirageStubClapGAIN.clap) has four classes:
//   com.montagemirage.test.clapgain  effect, stereo main in/out (audio-ports), output = input * gain (0.5), state ext (a
//                                     12-byte blob "MMCS" + float gain + uint32 counter), latency ext = 64 samples,
//                                     params ext: one automatable parameter id 7 "gain" 0..1 (default 0.5) applied at its
//                                     event's sample offset, gui ext: a fixed 320x200 Win32 child window (can_resize false)
//   com.montagemirage.test.clapsynth instrument, no audio-ports extension (the scanner's stereo fallback)
//   com.montagemirage.test.clapnotes instrument, stereo main out, one note port (CLAP + MIDI dialects, prefers CLAP):
//                                     0.25 on every channel while a note is held, edges exact at CLAP_EVENT_NOTE_ON/OFF
//                                     offsets; CLAP_EVENT_MIDI is ignored (proves the host used the CLAP dialect)
//   com.montagemirage.test.clapmidi  instrument, stereo main out, one note port (MIDI dialect only): 0.5 while held, edges
//                                     exact at CLAP_EVENT_MIDI note on/off offsets; note events are ignored
// MM_CLAP_STUB_CRASH: clap_entry.init crashes (access violation). MM_CLAP_STUB_HANG: clap_entry.init never returns.
// MM_CLAP_STUB_PCRASH: loads normally; the gain class's process writes through null after 0.5 s of audio at 48 kHz
// (24000 frames), as a broken plugin would (crash isolation in group hosts).
// Used by test/native/clapScanNative.test.ts (mm-plugin-scanner.exe) and clapHostNative.test.ts (mm-plugin-host.exe).
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>

#include <clap/clap.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>

namespace {

constexpr uint32_t kLatency = 64;
constexpr clap_id kGainParam = 7;
constexpr uint32_t kGuiW = 320, kGuiH = 200;  // physical pixels (CLAP Win32 sizes)
constexpr wchar_t kGuiClass[] = L"MirageStubClapGui";

enum class Kind { Gain, Synth, Notes, Midi };

struct Stub {
    clap_plugin_t plugin;
    const clap_host_t* host;
    Kind kind = Kind::Gain;
    float gain = 0.5f;
    uint32_t counter = 0;
    bool held = false;
    uint64_t frames = 0;
    bool guiCreated = false;
    HWND wnd = nullptr;
};

const char* const kEffectFeatures[] = {CLAP_PLUGIN_FEATURE_AUDIO_EFFECT, CLAP_PLUGIN_FEATURE_STEREO, nullptr};
const char* const kSynthFeatures[] = {CLAP_PLUGIN_FEATURE_INSTRUMENT, CLAP_PLUGIN_FEATURE_SYNTHESIZER, nullptr};

const clap_plugin_descriptor_t kGainDesc = {CLAP_VERSION, "com.montagemirage.test.clapgain", "Mirage Stub CLAP Gain",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only gain 0.5", kEffectFeatures};
const clap_plugin_descriptor_t kSynthDesc = {CLAP_VERSION, "com.montagemirage.test.clapsynth", "Mirage Stub CLAP Synth",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only instrument", kSynthFeatures};
const clap_plugin_descriptor_t kNotesDesc = {CLAP_VERSION, "com.montagemirage.test.clapnotes", "Mirage Stub CLAP Notes",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only instrument, CLAP note dialect", kSynthFeatures};
const clap_plugin_descriptor_t kMidiDesc = {CLAP_VERSION, "com.montagemirage.test.clapmidi", "Mirage Stub CLAP MIDI",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only instrument, MIDI note dialect", kSynthFeatures};

Stub* self(const clap_plugin_t* p) { return static_cast<Stub*>(p->plugin_data); }

// ---- audio ports: effect = one stereo main input + output; note instruments = one stereo main output ----
uint32_t CLAP_ABI portsCount(const clap_plugin_t* p, bool isInput) { return isInput && self(p)->kind != Kind::Gain ? 0 : 1; }
bool CLAP_ABI portsGet(const clap_plugin_t* p, uint32_t index, bool isInput, clap_audio_port_info_t* info) {
    if (index != 0 || index >= portsCount(p, isInput)) return false;
    const bool effect = self(p)->kind == Kind::Gain;
    info->id = isInput ? 0 : 1;
    std::strcpy(info->name, isInput ? "In" : "Out");
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->channel_count = 2;
    info->port_type = CLAP_PORT_STEREO;
    info->in_place_pair = effect ? (isInput ? 1 : 0) : CLAP_INVALID_ID;
    return true;
}
const clap_plugin_audio_ports_t kPorts = {portsCount, portsGet};

// ---- note ports (instrument classes): one input port ----
uint32_t CLAP_ABI notePortsCount(const clap_plugin_t*, bool isInput) { return isInput ? 1 : 0; }
bool CLAP_ABI notePortsGet(const clap_plugin_t* p, uint32_t index, bool isInput, clap_note_port_info_t* info) {
    if (index != 0 || !isInput) return false;
    const bool midi = self(p)->kind == Kind::Midi;
    info->id = 0;
    info->supported_dialects = midi ? CLAP_NOTE_DIALECT_MIDI : (CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI);
    info->preferred_dialect = midi ? CLAP_NOTE_DIALECT_MIDI : CLAP_NOTE_DIALECT_CLAP;
    std::strcpy(info->name, "Notes");
    return true;
}
const clap_plugin_note_ports_t kNotePorts = {notePortsCount, notePortsGet};

// ---- latency ----
uint32_t CLAP_ABI latencyGet(const clap_plugin_t*) { return kLatency; }
const clap_plugin_latency_t kLatencyExt = {latencyGet};

// ---- state: "MMCS" + float gain + uint32 counter (counter bumps per save so a round trip is byte-exact, not constant) ----
bool CLAP_ABI stateSave(const clap_plugin_t* p, const clap_ostream_t* s) {
    Stub* g = self(p);
    uint8_t blob[12];
    std::memcpy(blob, "MMCS", 4);
    std::memcpy(blob + 4, &g->gain, 4);
    std::memcpy(blob + 8, &g->counter, 4);
    for (int64_t done = 0; done < 12;) {
        const int64_t n = s->write(s, blob + done, (uint64_t)(12 - done));
        if (n <= 0) return false;
        done += n;
    }
    return true;
}
bool CLAP_ABI stateLoad(const clap_plugin_t* p, const clap_istream_t* s) {
    uint8_t blob[12];
    for (int64_t done = 0; done < 12;) {
        const int64_t n = s->read(s, blob + done, (uint64_t)(12 - done));
        if (n <= 0) return false;
        done += n;
    }
    if (std::memcmp(blob, "MMCS", 4) != 0) return false;
    Stub* g = self(p);
    std::memcpy(&g->gain, blob + 4, 4);
    std::memcpy(&g->counter, blob + 8, 4);
    return true;
}
const clap_plugin_state_t kState = {stateSave, stateLoad};

// ---- events: one handler for process (at the event's offset) and params flush ----
void apply(Stub* s, const clap_event_header_t* h) {
    if (h->space_id != CLAP_CORE_EVENT_SPACE_ID) return;
    switch (h->type) {
        case CLAP_EVENT_PARAM_VALUE: {
            const auto* e = reinterpret_cast<const clap_event_param_value_t*>(h);
            if (s->kind == Kind::Gain && e->param_id == kGainParam && e->value >= 0.0 && e->value <= 1.0) s->gain = (float)e->value;
            break;
        }
        case CLAP_EVENT_NOTE_ON:
        case CLAP_EVENT_NOTE_OFF:
            if (s->kind == Kind::Notes) s->held = h->type == CLAP_EVENT_NOTE_ON;
            break;
        case CLAP_EVENT_MIDI: {
            if (s->kind != Kind::Midi) break;
            const auto* e = reinterpret_cast<const clap_event_midi_t*>(h);
            const uint8_t kind = e->data[0] & 0xF0;
            if (kind == 0x90 && e->data[2] > 0) s->held = true;
            else if (kind == 0x80 || kind == 0x90) s->held = false;
            break;
        }
        default: break;
    }
}

// ---- params (gain class): id 7 "gain", plain range 0..1 ----
uint32_t CLAP_ABI paramsCount(const clap_plugin_t*) { return 1; }
bool CLAP_ABI paramsInfo(const clap_plugin_t*, uint32_t index, clap_param_info_t* info) {
    if (index != 0) return false;
    std::memset(info, 0, sizeof(*info));
    info->id = kGainParam;
    info->flags = CLAP_PARAM_IS_AUTOMATABLE;
    std::strcpy(info->name, "gain");
    info->min_value = 0.0;
    info->max_value = 1.0;
    info->default_value = 0.5;
    return true;
}
bool CLAP_ABI paramsValue(const clap_plugin_t* p, clap_id id, double* v) {
    if (id != kGainParam) return false;
    *v = self(p)->gain;
    return true;
}
bool CLAP_ABI paramsToText(const clap_plugin_t*, clap_id id, double v, char* out, uint32_t cap) {
    if (id != kGainParam || !cap) return false;
    std::snprintf(out, cap, "%.4f", v);
    return true;
}
bool CLAP_ABI paramsFromText(const clap_plugin_t*, clap_id id, const char* t, double* v) {
    if (id != kGainParam || !t) return false;
    *v = std::atof(t);
    return true;
}
void CLAP_ABI paramsFlush(const clap_plugin_t* p, const clap_input_events_t* in, const clap_output_events_t*) {
    const uint32_t n = in ? in->size(in) : 0;
    for (uint32_t i = 0; i < n; ++i) apply(self(p), in->get(in, i));
}
const clap_plugin_params_t kParams = {paramsCount, paramsInfo, paramsValue, paramsToText, paramsFromText, paramsFlush};

// ---- gui (gain class): embedded Win32 child window, fixed 320x200 physical pixels ----
HINSTANCE thisModule() {
    HMODULE m = nullptr;
    GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
                       reinterpret_cast<LPCWSTR>(&thisModule), &m);
    return m;
}
bool registerGuiClass() {
    WNDCLASSW wc{};
    if (GetClassInfoW(thisModule(), kGuiClass, &wc)) return true;
    wc.lpfnWndProc = DefWindowProcW;
    wc.hInstance = thisModule();
    wc.lpszClassName = kGuiClass;
    wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
    return RegisterClassW(&wc) != 0;
}
bool CLAP_ABI guiApi(const clap_plugin_t*, const char* api, bool floating) { return !floating && api && !std::strcmp(api, CLAP_WINDOW_API_WIN32); }
bool CLAP_ABI guiPreferred(const clap_plugin_t*, const char** api, bool* floating) { *api = CLAP_WINDOW_API_WIN32; *floating = false; return true; }
bool CLAP_ABI guiCreate(const clap_plugin_t* p, const char* api, bool floating) {
    if (!guiApi(p, api, floating) || self(p)->guiCreated) return false;
    self(p)->guiCreated = true;
    return true;
}
void CLAP_ABI guiDestroy(const clap_plugin_t* p) {
    Stub* s = self(p);
    if (s->wnd) DestroyWindow(s->wnd);
    s->wnd = nullptr;
    s->guiCreated = false;
}
bool CLAP_ABI guiScale(const clap_plugin_t*, double) { return false; }  // sizes are physical pixels already
bool CLAP_ABI guiSize(const clap_plugin_t*, uint32_t* w, uint32_t* h) { *w = kGuiW; *h = kGuiH; return true; }
bool CLAP_ABI guiCanResize(const clap_plugin_t*) { return false; }
bool CLAP_ABI guiHints(const clap_plugin_t*, clap_gui_resize_hints_t*) { return false; }
bool CLAP_ABI guiAdjust(const clap_plugin_t*, uint32_t* w, uint32_t* h) { *w = kGuiW; *h = kGuiH; return true; }
bool CLAP_ABI guiSetSize(const clap_plugin_t*, uint32_t w, uint32_t h) { return w == kGuiW && h == kGuiH; }
bool CLAP_ABI guiParent(const clap_plugin_t* p, const clap_window_t* win) {
    Stub* s = self(p);
    if (!s->guiCreated || s->wnd || !win || !win->win32 || !registerGuiClass()) return false;
    s->wnd = CreateWindowExW(0, kGuiClass, L"Mirage Stub CLAP GUI", WS_CHILD | WS_CLIPSIBLINGS, 0, 0, (int)kGuiW, (int)kGuiH,
                             static_cast<HWND>(win->win32), nullptr, thisModule(), nullptr);
    return s->wnd != nullptr;
}
bool CLAP_ABI guiTransient(const clap_plugin_t*, const clap_window_t*) { return false; }
void CLAP_ABI guiTitle(const clap_plugin_t*, const char*) {}
bool CLAP_ABI guiShow(const clap_plugin_t* p) { return self(p)->wnd && (ShowWindow(self(p)->wnd, SW_SHOWNA), true); }
bool CLAP_ABI guiHide(const clap_plugin_t* p) { return self(p)->wnd && (ShowWindow(self(p)->wnd, SW_HIDE), true); }
const clap_plugin_gui_t kGui = {guiApi, guiPreferred, guiCreate, guiDestroy, guiScale, guiSize, guiCanResize, guiHints,
                                guiAdjust, guiSetSize, guiParent, guiTransient, guiTitle, guiShow, guiHide};

// ---- plugin ----
bool CLAP_ABI pInit(const clap_plugin_t*) { return true; }
void CLAP_ABI pDestroy(const clap_plugin_t* p) {
    if (self(p)->wnd) DestroyWindow(self(p)->wnd);
    delete self(p);
}
bool CLAP_ABI pActivate(const clap_plugin_t*, double, uint32_t, uint32_t) { return true; }
void CLAP_ABI pDeactivate(const clap_plugin_t*) {}
bool CLAP_ABI pStart(const clap_plugin_t*) { return true; }
void CLAP_ABI pStop(const clap_plugin_t*) {}
void CLAP_ABI pReset(const clap_plugin_t* p) { self(p)->held = false; }
// Audio thread. Events are applied at their sample offset (header.time, ascending), so a change lands exactly there.
clap_process_status CLAP_ABI pProcess(const clap_plugin_t* p, const clap_process_t* pr) {
    Stub* s = self(p);
#if defined(MM_CLAP_STUB_PCRASH)
    s->frames += pr->frames_count;
    if (s->frames >= 24000) {
        volatile int* bad = nullptr;
        *bad = 42;  // access violation in process, as a broken plugin would
    }
#endif
    if (pr->audio_outputs_count < 1) return CLAP_PROCESS_CONTINUE;
    const clap_audio_buffer_t& out = pr->audio_outputs[0];
    const clap_audio_buffer_t* in = pr->audio_inputs_count ? &pr->audio_inputs[0] : nullptr;
    const clap_input_events_t* ev = pr->in_events;
    const uint32_t nev = ev ? ev->size(ev) : 0;
    const float level = s->kind == Kind::Midi ? 0.5f : 0.25f;
    uint32_t e = 0;
    for (uint32_t f = 0; f < pr->frames_count; ++f) {
        for (; e < nev; ++e) {
            const clap_event_header_t* h = ev->get(ev, e);
            if (!h) continue;
            if (h->time > f) break;
            apply(s, h);
        }
        for (uint32_t c = 0; c < out.channel_count; ++c) {
            float v;
            if (s->kind == Kind::Gain) {
                const float* i = in && c < in->channel_count ? in->data32[c] : nullptr;
                v = i ? i[f] * s->gain : 0.0f;
            } else {
                v = s->held ? level : 0.0f;
            }
            out.data32[c][f] = v;
        }
    }
    for (; e < nev; ++e)
        if (const clap_event_header_t* h = ev->get(ev, e)) apply(s, h);  // offsets at/after the block end: take effect now
    return CLAP_PROCESS_CONTINUE;
}
const void* CLAP_ABI gainExt(const clap_plugin_t*, const char* id) {
    if (!std::strcmp(id, CLAP_EXT_AUDIO_PORTS)) return &kPorts;
    if (!std::strcmp(id, CLAP_EXT_LATENCY)) return &kLatencyExt;
    if (!std::strcmp(id, CLAP_EXT_STATE)) return &kState;
    if (!std::strcmp(id, CLAP_EXT_PARAMS)) return &kParams;
    if (!std::strcmp(id, CLAP_EXT_GUI)) return &kGui;
    return nullptr;
}
const void* CLAP_ABI synthExt(const clap_plugin_t*, const char*) { return nullptr; }
const void* CLAP_ABI noteExt(const clap_plugin_t*, const char* id) {
    if (!std::strcmp(id, CLAP_EXT_AUDIO_PORTS)) return &kPorts;
    if (!std::strcmp(id, CLAP_EXT_NOTE_PORTS)) return &kNotePorts;
    return nullptr;
}
void CLAP_ABI pOnMain(const clap_plugin_t*) {}

const clap_plugin_t* create(const clap_host_t* host, const clap_plugin_descriptor_t* desc, Kind kind) {
    Stub* g = new (std::nothrow) Stub();
    if (!g) return nullptr;
    g->host = host;
    g->kind = kind;
    g->plugin = {desc, g, pInit, pDestroy, pActivate, pDeactivate, pStart, pStop, pReset, pProcess,
                 kind == Kind::Gain ? gainExt : kind == Kind::Synth ? synthExt : noteExt, pOnMain};
    return &g->plugin;
}

// ---- factory + entry ----
const clap_plugin_descriptor_t* const kDescs[] = {&kGainDesc, &kSynthDesc, &kNotesDesc, &kMidiDesc};
const Kind kKinds[] = {Kind::Gain, Kind::Synth, Kind::Notes, Kind::Midi};
uint32_t CLAP_ABI fCount(const clap_plugin_factory_t*) { return 4; }
const clap_plugin_descriptor_t* CLAP_ABI fDesc(const clap_plugin_factory_t*, uint32_t i) { return i < 4 ? kDescs[i] : nullptr; }
const clap_plugin_t* CLAP_ABI fCreate(const clap_plugin_factory_t*, const clap_host_t* host, const char* id) {
    if (!clap_version_is_compatible(host->clap_version)) return nullptr;
    for (int i = 0; i < 4; ++i)
        if (!std::strcmp(id, kDescs[i]->id)) return create(host, kDescs[i], kKinds[i]);
    return nullptr;
}
const clap_plugin_factory_t kFactory = {fCount, fDesc, fCreate};

bool CLAP_ABI eInit(const char*) {
#if defined(MM_CLAP_STUB_CRASH)
    volatile int* p = nullptr;
    *p = 42;  // access violation, as a broken plugin would
#elif defined(MM_CLAP_STUB_HANG)
    for (;;) Sleep(1000);
#endif
    return true;
}
void CLAP_ABI eDeinit() {
    if (HINSTANCE m = thisModule()) UnregisterClassW(kGuiClass, m);
}
const void* CLAP_ABI eFactory(const char* id) { return !std::strcmp(id, CLAP_PLUGIN_FACTORY_ID) ? &kFactory : nullptr; }

}  // namespace

extern "C" __declspec(dllexport) const clap_plugin_entry_t clap_entry = {CLAP_VERSION, eInit, eDeinit, eFactory};
