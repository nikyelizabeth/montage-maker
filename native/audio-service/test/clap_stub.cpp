// Test-only CLAP "plugins" (never shipped, built only with the CLAP SDK): R12a-G3-CLAP-native fixtures.
// Default build (MirageStubClap.clap) has two classes:
//   com.montagemirage.test.clapgain  effect, stereo main in/out (audio-ports), output = input * 0.5, state ext (a
//                                     12-byte blob "MMCS" + float gain + uint32 counter), latency ext = 64 samples
//   com.montagemirage.test.clapsynth instrument, no audio-ports extension (the scanner's stereo fallback)
// MM_CLAP_STUB_CRASH: clap_entry.init crashes (access violation). MM_CLAP_STUB_HANG: clap_entry.init never returns.
// Used by test/native/clapScanNative.test.ts against the real mm-plugin-scanner.exe.
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>

#include <clap/clap.h>

#include <cstdint>
#include <cstring>
#include <new>

namespace {

constexpr uint32_t kLatency = 64;

struct Gain {
    clap_plugin_t plugin;
    const clap_host_t* host;
    float gain = 0.5f;
    uint32_t counter = 0;
};

const char* const kEffectFeatures[] = {CLAP_PLUGIN_FEATURE_AUDIO_EFFECT, CLAP_PLUGIN_FEATURE_STEREO, nullptr};
const char* const kSynthFeatures[] = {CLAP_PLUGIN_FEATURE_INSTRUMENT, CLAP_PLUGIN_FEATURE_SYNTHESIZER, nullptr};

const clap_plugin_descriptor_t kGainDesc = {CLAP_VERSION, "com.montagemirage.test.clapgain", "Mirage Stub CLAP Gain",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only gain 0.5", kEffectFeatures};
const clap_plugin_descriptor_t kSynthDesc = {CLAP_VERSION, "com.montagemirage.test.clapsynth", "Mirage Stub CLAP Synth",
    "Montage Mirage Test", "", "", "", "1.0.0", "Test-only instrument", kSynthFeatures};

Gain* self(const clap_plugin_t* p) { return static_cast<Gain*>(p->plugin_data); }

// ---- audio ports: one stereo main input, one stereo main output ----
uint32_t CLAP_ABI portsCount(const clap_plugin_t*, bool) { return 1; }
bool CLAP_ABI portsGet(const clap_plugin_t*, uint32_t index, bool isInput, clap_audio_port_info_t* info) {
    if (index != 0) return false;
    info->id = isInput ? 0 : 1;
    std::strcpy(info->name, isInput ? "In" : "Out");
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->channel_count = 2;
    info->port_type = CLAP_PORT_STEREO;
    info->in_place_pair = isInput ? 1 : 0;
    return true;
}
const clap_plugin_audio_ports_t kPorts = {portsCount, portsGet};

// ---- latency ----
uint32_t CLAP_ABI latencyGet(const clap_plugin_t*) { return kLatency; }
const clap_plugin_latency_t kLatencyExt = {latencyGet};

// ---- state: "MMCS" + float gain + uint32 counter (counter bumps per save so a round trip is byte-exact, not constant) ----
bool CLAP_ABI stateSave(const clap_plugin_t* p, const clap_ostream_t* s) {
    Gain* g = self(p);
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
    Gain* g = self(p);
    std::memcpy(&g->gain, blob + 4, 4);
    std::memcpy(&g->counter, blob + 8, 4);
    return true;
}
const clap_plugin_state_t kState = {stateSave, stateLoad};

// ---- plugin ----
bool CLAP_ABI pInit(const clap_plugin_t*) { return true; }
void CLAP_ABI pDestroy(const clap_plugin_t* p) { delete self(p); }
bool CLAP_ABI pActivate(const clap_plugin_t*, double, uint32_t, uint32_t) { return true; }
void CLAP_ABI pDeactivate(const clap_plugin_t*) {}
bool CLAP_ABI pStart(const clap_plugin_t*) { return true; }
void CLAP_ABI pStop(const clap_plugin_t*) {}
void CLAP_ABI pReset(const clap_plugin_t*) {}
clap_process_status CLAP_ABI pProcess(const clap_plugin_t* p, const clap_process_t* pr) {
    const float g = self(p)->gain;
    if (pr->audio_outputs_count < 1) return CLAP_PROCESS_CONTINUE;
    const clap_audio_buffer_t& out = pr->audio_outputs[0];
    const clap_audio_buffer_t* in = pr->audio_inputs_count ? &pr->audio_inputs[0] : nullptr;
    for (uint32_t c = 0; c < out.channel_count; ++c) {
        float* o = out.data32[c];
        const float* i = in && c < in->channel_count ? in->data32[c] : nullptr;
        for (uint32_t f = 0; f < pr->frames_count; ++f) o[f] = i ? i[f] * g : 0.0f;
    }
    return CLAP_PROCESS_CONTINUE;
}
const void* CLAP_ABI gainExt(const clap_plugin_t*, const char* id) {
    if (!std::strcmp(id, CLAP_EXT_AUDIO_PORTS)) return &kPorts;
    if (!std::strcmp(id, CLAP_EXT_LATENCY)) return &kLatencyExt;
    if (!std::strcmp(id, CLAP_EXT_STATE)) return &kState;
    return nullptr;
}
const void* CLAP_ABI synthExt(const clap_plugin_t*, const char*) { return nullptr; }
void CLAP_ABI pOnMain(const clap_plugin_t*) {}

const clap_plugin_t* create(const clap_host_t* host, const clap_plugin_descriptor_t* desc, bool synth) {
    Gain* g = new (std::nothrow) Gain();
    if (!g) return nullptr;
    g->host = host;
    g->plugin = {desc, g, pInit, pDestroy, pActivate, pDeactivate, pStart, pStop, pReset, pProcess,
                 synth ? synthExt : gainExt, pOnMain};
    return &g->plugin;
}

// ---- factory + entry ----
uint32_t CLAP_ABI fCount(const clap_plugin_factory_t*) { return 2; }
const clap_plugin_descriptor_t* CLAP_ABI fDesc(const clap_plugin_factory_t*, uint32_t i) {
    return i == 0 ? &kGainDesc : i == 1 ? &kSynthDesc : nullptr;
}
const clap_plugin_t* CLAP_ABI fCreate(const clap_plugin_factory_t*, const clap_host_t* host, const char* id) {
    if (!clap_version_is_compatible(host->clap_version)) return nullptr;
    if (!std::strcmp(id, kGainDesc.id)) return create(host, &kGainDesc, false);
    if (!std::strcmp(id, kSynthDesc.id)) return create(host, &kSynthDesc, true);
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
void CLAP_ABI eDeinit() {}
const void* CLAP_ABI eFactory(const char* id) { return !std::strcmp(id, CLAP_PLUGIN_FACTORY_ID) ? &kFactory : nullptr; }

}  // namespace

extern "C" __declspec(dllexport) const clap_plugin_entry_t clap_entry = {CLAP_VERSION, eInit, eDeinit, eFactory};
