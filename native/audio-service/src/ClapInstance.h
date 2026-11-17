// A CLAP plugin class as a juce::AudioPluginInstance (R12a-G3-CLAP-native checkpoint 2), so mm-plugin-host runs it through
// the same unit code as VST3: bus negotiation, block processing with split parameter changes, the state mailbox, the
// editor protocol, latency for PDC and every isolation mode. Compiled only with the CLAP SDK (MM_CLAP=1).
//
// Threads (CLAP thread spec):
//   main  = the host's JUCE message thread: create/init/activate/deactivate/destroy, state, gui, params info,
//           on_main_thread (mainThreadTick).
//   audio = the unit's worker thread: start_processing on its first block, process, stop_processing (audioThreadEnd).
// RT safety on the audio thread: no allocation, no locks; event and buffer storage is sized in prepareToPlay.
// Units: sample rate in Hz, block sizes and latency in samples, parameter values normalised 0..1 on the JUCE side and
// mapped to the plugin's [min, max] range (stepped parameters rounded) for CLAP.
#pragma once
#if MM_CLAP

#include <clap/clap.h>

#include <atomic>
#include <cmath>
#include <cstring>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include <juce_audio_processors/juce_audio_processors.h>

#include "ClapScan.h"  // kClapLoadFlags
#include "ClapUid.h"

namespace mmclap {

// One init()/deinit() per loaded DSO (group mode may host several classes of the same file); main thread only.
struct EntryRef {
    HMODULE module = nullptr;
    const clap_plugin_entry_t* entry = nullptr;
};
inline std::map<HMODULE, int>& entryCounts() { static std::map<HMODULE, int> m; return m; }

// What the plugin may call back into (host_data). Owned by the instance; outlives the plugin.
struct HostCtx {
    clap_host_t host{};
    DWORD mainThread = GetCurrentThreadId();
    std::atomic<DWORD> audioThread{0};
    std::atomic<bool> callbackRequested{false}, latencyChanged{false}, editorResize{false};
    std::atomic<uint32_t> resizeW{0}, resizeH{0};
};
inline HostCtx* ctxOf(const clap_host_t* h) { return static_cast<HostCtx*>(h->host_data); }

class ClapParam final : public juce::HostedAudioProcessorParameter {
public:
    explicit ClapParam(const clap_param_info_t& i) : info(i) { value.store(toNorm(i.default_value)); }
    std::atomic<bool> pending{false};
    void setDisplayed(float v) { value.store(v); }
    juce::String getParameterID() const override { return juce::String((juce::uint64)info.id); }
    float getValue() const override { return value.load(); }
    void setValue(float v) override;  // audio thread (processLoop) or main thread: queued for the next process call
    float getDefaultValue() const override { return toNorm(info.default_value); }
    juce::String getName(int max) const override { return juce::String::fromUTF8(info.name).substring(0, max); }
    juce::String getLabel() const override { return {}; }
    float getValueForText(const juce::String& t) const override { return toNorm(t.getDoubleValue()); }
    bool isDiscrete() const override { return (info.flags & CLAP_PARAM_IS_STEPPED) != 0; }
    bool isAutomatable() const override { return (info.flags & CLAP_PARAM_IS_AUTOMATABLE) != 0; }

    clap_id id() const { return info.id; }
    void* cookie() const { return info.cookie; }
    double toPlain(float v) const {
        double x = info.min_value + (double)v * (info.max_value - info.min_value);
        return isDiscrete() ? std::round(x) : x;
    }
    float toNorm(double plain) const {
        const double r = info.max_value - info.min_value;
        return r > 0 ? (float)juce::jlimit(0.0, 1.0, (plain - info.min_value) / r) : 0.0f;
    }

private:
    clap_param_info_t info;
    std::atomic<float> value{0.0f};
};

class ClapInstance final : public juce::AudioPluginInstance {
public:
    // Main thread. Loads `path`, picks the class whose uid (ClapUid.h) is `uid` ("-" = the first class), creates and
    // initialises it. nullptr on failure with `detail`: 10 no class in the file, 11 no class with this uid, 12 refused.
    static std::unique_ptr<ClapInstance> create(const std::wstring& path, const std::wstring& uid, uint32_t& detail) {
        detail = 10;
        // Same search rules as the scanner (ClapScan.h kClapLoadFlags), so a file that scans also loads.
        HMODULE m = LoadLibraryExW(path.c_str(), nullptr, kClapLoadFlags);
        if (!m) { detail |= (GetLastError() & 0xFFFFu) << 16; return nullptr; }
        auto* entry = reinterpret_cast<const clap_plugin_entry_t*>(GetProcAddress(m, "clap_entry"));
        if (!entry || !clap_version_is_compatible(entry->clap_version) || !entry->init || !entry->deinit || !entry->get_factory) { FreeLibrary(m); return nullptr; }
        int& refs = entryCounts()[m];
        if (refs == 0 && !entry->init(juce::String(path.c_str()).toRawUTF8())) { entryCounts().erase(m); FreeLibrary(m); return nullptr; }
        ++refs;
        EntryRef ref{m, entry};
        // A failure inside create(): drop this call's entry reference (deinit when it was the last) and its LoadLibrary
        // reference. No instance of this call exists any more, so nothing of ours runs in the module after this.
        auto release = [ref] {
            if (--entryCounts()[ref.module] == 0) { ref.entry->deinit(); entryCounts().erase(ref.module); }
            FreeLibrary(ref.module);
        };
        auto* f = static_cast<const clap_plugin_factory_t*>(entry->get_factory(CLAP_PLUGIN_FACTORY_ID));
        if (!f || !f->get_plugin_count || !f->get_plugin_descriptor || !f->create_plugin) { release(); return nullptr; }
        const std::string want = juce::String(uid.c_str()).toStdString();
        const clap_plugin_descriptor_t* pick = nullptr;
        const uint32_t n = f->get_plugin_count(f);
        for (uint32_t i = 0; i < n && !pick; ++i) {
            const auto* d = f->get_plugin_descriptor(f, i);
            if (d && d->id && clap_version_is_compatible(d->clap_version) && (want == "-" || clapUid(d->id) == want)) pick = d;
        }
        if (!pick) { detail = n ? 11 : 10; release(); return nullptr; }
        detail = 12;
        auto ctx = std::make_unique<HostCtx>();
        fillHost(*ctx);
        const clap_plugin_t* p = f->create_plugin(f, &ctx->host, pick->id);
        if (!p) { release(); return nullptr; }
        // Every plugin function the instance calls without a check must exist (CLAP requires them; a broken plugin is refused).
        if (!p->init || !p->destroy || !p->activate || !p->deactivate || !p->start_processing || !p->stop_processing || !p->process) {
            if (p->destroy) p->destroy(p);
            release();
            return nullptr;
        }
        if (!p->init(p)) { p->destroy(p); release(); return nullptr; }  // destroy after a failed init
        // Main ports decide the JUCE buses, which are fixed at construction.
        int inCh = 0, outCh = 0;
        if (auto* ap = p->get_extension ? static_cast<const clap_plugin_audio_ports_t*>(p->get_extension(p, CLAP_EXT_AUDIO_PORTS)) : nullptr; ap && ap->count && ap->get) {
            inCh = mainChannels(p, ap, true);
            outCh = mainChannels(p, ap, false);
        }
        if (outCh <= 0) { p->destroy(p); release(); return nullptr; }  // nothing to hear
        BusesProperties bp;
        if (inCh > 0) bp = bp.withInput("Input", setFor(inCh), true);
        bp = bp.withOutput("Output", setFor(outCh), true);
        std::unique_ptr<ClapInstance> inst(new ClapInstance(ref, *pick, std::move(ctx), p, bp, inCh, outCh));
        inst->discover();
        detail = 0;
        return inst;
    }

    ~ClapInstance() override {
        if (active) plugin->deactivate(plugin);
        plugin->destroy(plugin);
        if (--entryCounts()[ref.module] == 0) { ref.entry->deinit(); entryCounts().erase(ref.module); }
    }

    // ---- JUCE AudioProcessor ----
    const juce::String getName() const override { return juce::String::fromUTF8(desc.name ? desc.name : "CLAP plugin"); }
    void fillInPluginDescription(juce::PluginDescription& d) const override {
        d.name = getName();
        d.pluginFormatName = "CLAP";
        d.manufacturerName = juce::String::fromUTF8(desc.vendor ? desc.vendor : "");
        d.version = juce::String::fromUTF8(desc.version ? desc.version : "");
        d.isInstrument = instrument;
        d.numInputChannels = inCh;
        d.numOutputChannels = outCh;
    }
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        // CLAP ports are fixed here (no configurable-audio-ports): the main ports' own channel counts, aux off.
        if (l.outputBuses.size() != 1 || l.getMainOutputChannels() != outCh) return false;
        if (inCh == 0) return l.inputBuses.isEmpty();
        return l.inputBuses.size() == 1 && l.getMainInputChannels() == inCh;
    }

    // Main thread: activate (latency is fixed while active) and size every buffer the audio thread will use.
    void prepareToPlay(double rate, int maxFrames) override {
        if (active) { plugin->deactivate(plugin); active = false; }
        const uint32_t frames = (uint32_t)juce::jmax(1, maxFrames);
        inScratch.setSize(juce::jmax(1, inCh), (int)frames);
        inPtrs.assign((size_t)juce::jmax(1, inCh), nullptr);
        outPtrs.assign((size_t)juce::jmax(1, outCh), nullptr);
        events.assign(kMaxEvents, Ev{});
        active = plugin->activate(plugin, rate, 1, frames);
        processing.store(false);
        refreshLatency();
    }
    void releaseResources() override {
        if (active) { plugin->deactivate(plugin); active = false; }
    }

    // Audio thread. The unit splits blocks where a parameter changes and sets the values first (setValue), so each call
    // starts with the queued parameter values at time 0 followed by the block's MIDI as CLAP note/MIDI events.
    void processBlock(juce::AudioBuffer<float>& buf, juce::MidiBuffer& midi) override {
        const int n = buf.getNumSamples();
        if (!active || n <= 0 || n > inScratch.getNumSamples()) { buf.clear(); return; }
        if (!processing.load(std::memory_order_relaxed)) {
            ctx->audioThread.store(GetCurrentThreadId());
            if (!plugin->start_processing(plugin)) { buf.clear(); return; }
            processing.store(true);
        }
        nEvents = 0;
        for (auto* p : paramList)
            if (p->pending.exchange(false, std::memory_order_acq_rel)) pushParam(*p);
        for (const auto m : midi) pushMidi(m.data, m.numBytes, m.samplePosition);
        for (int c = 0; c < inCh; ++c) {  // CLAP input and output buffers are kept apart (no in-place contract assumed)
            inScratch.copyFrom(c, 0, buf, juce::jmin(c, buf.getNumChannels() - 1), 0, n);
            inPtrs[(size_t)c] = inScratch.getWritePointer(c);
        }
        for (int c = 0; c < outCh; ++c) outPtrs[(size_t)c] = buf.getWritePointer(juce::jmin(c, buf.getNumChannels() - 1));
        clap_audio_buffer_t in{inPtrs.data(), nullptr, (uint32_t)inCh, 0, 0};
        clap_audio_buffer_t out{outPtrs.data(), nullptr, (uint32_t)outCh, 0, 0};
        clap_input_events_t ie{this, &evSize, &evGet};
        clap_output_events_t oe{this, &evPush};
        clap_process_t pr{};
        pr.steady_time = steady;
        pr.frames_count = (uint32_t)n;
        pr.transport = nullptr;
        pr.audio_inputs = inCh ? &in : nullptr;
        pr.audio_inputs_count = inCh ? 1u : 0u;
        pr.audio_outputs = &out;
        pr.audio_outputs_count = 1;
        pr.in_events = &ie;
        pr.out_events = &oe;
        if (plugin->process(plugin, &pr) == CLAP_PROCESS_ERROR) buf.clear();
        steady += n;
    }
    using juce::AudioPluginInstance::processBlock;

    // Audio thread, when the unit's worker ends (before releaseResources on the main thread).
    void audioThreadEnd() {
        if (processing.exchange(false)) plugin->stop_processing(plugin);
    }

    // Main thread, every host loop pass: callbacks the plugin asked for, and a latency it reported as changed.
    void mainThreadTick() {
        if (ctx->callbackRequested.exchange(false) && plugin->on_main_thread) plugin->on_main_thread(plugin);
        if (ctx->latencyChanged.exchange(false)) refreshLatency();
        if (ctx->editorResize.load()) applyEditorResize();
    }

    double getTailLengthSeconds() const override { return 0.0; }
    bool acceptsMidi() const override { return noteIn; }
    bool producesMidi() const override { return false; }
    bool hasEditor() const override { return gui && gui->is_api_supported && gui->is_api_supported(plugin, CLAP_WINDOW_API_WIN32, false); }
    juce::AudioProcessorEditor* createEditor() override;
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return {}; }
    void changeProgramName(int, const juce::String&) override {}

    // Main thread. The plugin's own state bytes (CLAP state extension), unwrapped.
    void getStateInformation(juce::MemoryBlock& out) override {
        out.reset();
        if (!state) return;
        clap_ostream_t os{&out, [](const clap_ostream_t* s, const void* b, uint64_t n) -> int64_t {
            auto* mb = static_cast<juce::MemoryBlock*>(s->ctx);
            if (mb->getSize() + n > (uint64_t)kStateLimit) return -1;
            mb->append(b, (size_t)n);
            return (int64_t)n;
        }};
        if (!state->save(plugin, &os)) out.reset();
    }
    void setStateInformation(const void* data, int size) override { loadState(data, (size_t)juce::jmax(0, size)); }
    // false = the plugin refused the bytes (or has no state extension).
    bool loadState(const void* data, size_t size) {
        if (!state || !data || size == 0) return false;
        struct Rd { const uint8_t* p; size_t n, at; } rd{static_cast<const uint8_t*>(data), size, 0};
        clap_istream_t is{&rd, [](const clap_istream_t* s, void* b, uint64_t n) -> int64_t {
            auto* r = static_cast<Rd*>(s->ctx);
            const size_t k = (size_t)juce::jmin<uint64_t>(n, r->n - r->at);
            std::memcpy(b, r->p + r->at, k);
            r->at += k;
            return (int64_t)k;
        }};
        const bool ok = state->load(plugin, &is);
        if (ok) refreshParamValues();
        return ok;
    }

    const clap_plugin_t* raw() const { return plugin; }
    const clap_plugin_gui_t* guiExt() const { return gui; }
    juce::AudioProcessorEditor* liveEditor = nullptr;  // main thread: the open editor, for host resize requests

    static constexpr int kStateLimit = 16 * 1024 * 1024;

private:
    friend class ClapParam;
    friend class ClapEditor;
    static constexpr int kMaxEvents = 2048;
    union Ev { clap_event_header_t h; clap_event_param_value_t p; clap_event_note_t note; clap_event_midi_t midi; };

    ClapInstance(EntryRef r, const clap_plugin_descriptor_t& d, std::unique_ptr<HostCtx> c, const clap_plugin_t* p,
                 const BusesProperties& bp, int in, int out)
        : juce::AudioPluginInstance(bp), ref(r), desc(d), ctx(std::move(c)), plugin(p), inCh(in), outCh(out) {}

    static void fillHost(HostCtx& c) {
        auto& host = c.host;
        host.clap_version = CLAP_VERSION;
        host.host_data = &c;
        host.name = "Montage Mirage";
        host.vendor = "Montage Mirage";
        host.url = "";
        host.version = "1";
        host.get_extension = &hostExtension;
        // A port or latency change outside activate needs a deactivate/activate cycle: not offered yet (ignored).
        host.request_restart = [](const clap_host_t*) {};
        host.request_process = [](const clap_host_t*) {};
        host.request_callback = [](const clap_host_t* h) { ctxOf(h)->callbackRequested.store(true); };
    }

    static juce::AudioChannelSet setFor(int ch) {
        return ch == 1 ? juce::AudioChannelSet::mono() : ch == 2 ? juce::AudioChannelSet::stereo() : juce::AudioChannelSet::discreteChannels(ch);
    }
    // Channels of the main port (flagged main, else port 0), capped at 32.
    static int mainChannels(const clap_plugin_t* p, const clap_plugin_audio_ports_t* ap, bool input) {
        const uint32_t c = ap->count(p, input);
        for (uint32_t i = 0; i < c && i < 64; ++i) {
            clap_audio_port_info_t info{};
            if (ap->get(p, i, input, &info) && (info.flags & CLAP_AUDIO_PORT_IS_MAIN)) return (int)juce::jmin<uint32_t>(info.channel_count, 32);
        }
        clap_audio_port_info_t info{};
        return c && ap->get(p, 0, input, &info) ? (int)juce::jmin<uint32_t>(info.channel_count, 32) : 0;
    }

    // Main thread, after init: extensions and parameters.
    void discover() {
        auto ext = [&](const char* id) { return plugin->get_extension ? plugin->get_extension(plugin, id) : nullptr; };
        state = static_cast<const clap_plugin_state_t*>(ext(CLAP_EXT_STATE));
        latencyExt = static_cast<const clap_plugin_latency_t*>(ext(CLAP_EXT_LATENCY));
        gui = static_cast<const clap_plugin_gui_t*>(ext(CLAP_EXT_GUI));
        // The editor calls create/destroy unconditionally: a gui extension without them counts as no editor.
        if (gui && (!gui->create || !gui->destroy || !gui->is_api_supported)) gui = nullptr;
        params = static_cast<const clap_plugin_params_t*>(ext(CLAP_EXT_PARAMS));
        instrument = false;
        if (desc.features)
            for (int i = 0; i < 64 && desc.features[i]; ++i)
                if (!std::strcmp(desc.features[i], CLAP_PLUGIN_FEATURE_INSTRUMENT)) instrument = true;
        if (auto* np = static_cast<const clap_plugin_note_ports_t*>(ext(CLAP_EXT_NOTE_PORTS)); np && np->count && np->get && np->count(plugin, true) > 0) {
            clap_note_port_info_t info{};
            if (np->get(plugin, 0, true, &info)) {
                noteIn = true;
                midiDialect = info.preferred_dialect == CLAP_NOTE_DIALECT_MIDI || !(info.supported_dialects & CLAP_NOTE_DIALECT_CLAP);
            }
        }
        if (params && params->count && params->get_info) {
            const uint32_t c = juce::jmin<uint32_t>(params->count(plugin), 4096);
            for (uint32_t i = 0; i < c; ++i) {
                clap_param_info_t info{};
                if (!params->get_info(plugin, i, &info)) continue;
                auto p = std::make_unique<ClapParam>(info);
                paramList.push_back(p.get());
                addHostedParameter(std::move(p));
            }
            refreshParamValues();
        }
    }

    void refreshParamValues() {
        if (!params || !params->get_value) return;
        for (auto* p : paramList) {
            double v = 0;
            if (params->get_value(plugin, p->id(), &v)) p->setDisplayed(p->toNorm(v));
        }
    }

    void refreshLatency() {
        setLatencySamples(latencyExt && latencyExt->get ? (int)juce::jmin<uint32_t>(latencyExt->get(plugin), 1u << 20) : 0);
    }

    void applyEditorResize();

    // ---- events (audio thread, preallocated storage) ----
    void pushParam(ClapParam& p) {
        if (nEvents >= kMaxEvents) return;
        auto& e = events[(size_t)nEvents++].p;
        e = {};
        e.header = {sizeof(clap_event_param_value_t), 0, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0};
        e.param_id = p.id();
        e.cookie = p.cookie();
        e.note_id = -1; e.port_index = -1; e.channel = -1; e.key = -1;
        e.value = p.toPlain(p.getValue());
    }
    // Short MIDI messages only (1..3 bytes; sysex is not forwarded). Note on/off become CLAP note events unless the
    // plugin prefers the MIDI dialect; everything else goes as a CLAP MIDI event.
    void pushMidi(const uint8_t* d, int size, int at) {
        if (!noteIn || nEvents >= kMaxEvents || size < 1 || size > 3) return;
        const uint32_t t = (uint32_t)juce::jmax(0, at);
        const uint8_t kind = d[0] & 0xF0;
        const bool on = kind == 0x90 && size == 3 && d[2] > 0, off = kind == 0x80 || (kind == 0x90 && size == 3 && d[2] == 0);
        if (!midiDialect && size == 3 && (on || off)) {
            auto& e = events[(size_t)nEvents++].note;
            e = {};
            e.header = {sizeof(clap_event_note_t), t, CLAP_CORE_EVENT_SPACE_ID, (uint16_t)(on ? CLAP_EVENT_NOTE_ON : CLAP_EVENT_NOTE_OFF), 0};
            e.note_id = -1; e.port_index = 0; e.channel = (int16_t)(d[0] & 0x0F); e.key = (int16_t)(d[1] & 0x7F);
            e.velocity = on ? d[2] / 127.0 : 0.0;
            return;
        }
        auto& e = events[(size_t)nEvents++].midi;
        e = {};
        e.header = {sizeof(clap_event_midi_t), t, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_MIDI, 0};
        e.port_index = 0;
        std::memcpy(e.data, d, (size_t)size);
    }
    static uint32_t CLAP_ABI evSize(const clap_input_events_t* l) { return (uint32_t)static_cast<ClapInstance*>(l->ctx)->nEvents; }
    static const clap_event_header_t* CLAP_ABI evGet(const clap_input_events_t* l, uint32_t i) {
        auto* s = static_cast<ClapInstance*>(l->ctx);
        return i < (uint32_t)s->nEvents ? &s->events[i].h : nullptr;
    }
    static bool CLAP_ABI evPush(const clap_output_events_t*, const clap_event_header_t*) { return false; }  // not consumed yet

    // ---- host extensions ----
    static const void* CLAP_ABI hostExtension(const clap_host_t*, const char* id);

    EntryRef ref;
    const clap_plugin_descriptor_t& desc;
    std::unique_ptr<HostCtx> ctx;
    const clap_plugin_t* plugin = nullptr;
    int inCh = 0, outCh = 0;
    bool active = false, instrument = false, noteIn = false, midiDialect = false;
    const clap_plugin_state_t* state = nullptr;
    const clap_plugin_latency_t* latencyExt = nullptr;
    const clap_plugin_gui_t* gui = nullptr;
    const clap_plugin_params_t* params = nullptr;
    std::vector<ClapParam*> paramList;
    juce::AudioBuffer<float> inScratch;
    std::vector<float*> inPtrs, outPtrs;
    std::vector<Ev> events;
    int nEvents = 0;
    int64_t steady = 0;
    std::atomic<bool> processing{false};
};

// ---- parameter ----
inline void ClapParam::setValue(float v) {
    value.store(juce::jlimit(0.0f, 1.0f, v));
    pending.store(true, std::memory_order_release);
}

// ---- editor: the plugin's own child window inside the host's editor window (CLAP gui extension, embedded Win32) ----
class ClapEditor final : public juce::AudioProcessorEditor, private juce::Timer {
public:
    explicit ClapEditor(ClapInstance& p) : juce::AudioProcessorEditor(p), inst(p), gui(p.guiExt()), plug(p.raw()) {
        created = gui->create(plug, CLAP_WINDOW_API_WIN32, false);
        uint32_t w = 400, h = 300;
        if (created && gui->get_size) gui->get_size(plug, &w, &h);
        resizable = created && gui->can_resize && gui->can_resize(plug);
        setResizable(resizable, false);
        if (resizable) setResizeLimits(64, 48, 8192, 8192);
        setSize((int)juce::jlimit<uint32_t>(64, 8192, w), (int)juce::jlimit<uint32_t>(48, 8192, h));
        inst.liveEditor = this;
        startTimer(30);
    }
    ~ClapEditor() override {
        stopTimer();
        inst.liveEditor = nullptr;
        if (created) gui->destroy(plug);
        // A hosted editor clears the processor's active editor itself (as JUCE's VST3 window does); otherwise
        // createEditorIfNeeded keeps returning this deleted editor's slot and every later open fails.
        processor.editorBeingDeleted(this);
    }
    bool ok() const { return created; }
    void resized() override {
        if (!attached || !resizable || !gui->set_size) return;
        uint32_t w = (uint32_t)juce::jmax(1, physical(getWidth())), h = (uint32_t)juce::jmax(1, physical(getHeight()));
        if (gui->adjust_size) gui->adjust_size(plug, &w, &h);
        gui->set_size(plug, w, h);
    }
    void visibilityChanged() override {
        if (!attached) return;
        if (isShowing()) { if (gui->show) gui->show(plug); }
        else if (gui->hide) gui->hide(plug);
    }
    void paint(juce::Graphics& g) override { g.fillAll(juce::Colours::black); }
    // Main thread (mainThreadTick): the plugin asked for a new size (physical pixels).
    void requestSize(uint32_t w, uint32_t h) { setSize(logical((int)w), logical((int)h)); }

private:
    // Attach once the window has its native peer (the DocumentWindow's HWND; the content sits at its client origin).
    void timerCallback() override {
        if (attached || !created) { stopTimer(); return; }
        auto* peer = getPeer();
        if (!peer || !peer->getNativeHandle()) return;
        scale = peer->getPlatformScaleFactor();
        if (gui->set_scale) gui->set_scale(plug, scale);
        clap_window_t w{};
        w.api = CLAP_WINDOW_API_WIN32;
        w.win32 = peer->getNativeHandle();
        attached = gui->set_parent && gui->set_parent(plug, &w);
        stopTimer();
        if (attached) {
            uint32_t pw = 0, ph = 0;
            if (gui->get_size && gui->get_size(plug, &pw, &ph)) setSize(logical((int)pw), logical((int)ph));
            if (isShowing() && gui->show) gui->show(plug);
        }
    }
    int physical(int v) const { return (int)std::lround(v * scale); }
    int logical(int v) const { return (int)std::lround(v / (scale > 0 ? scale : 1.0)); }

    ClapInstance& inst;
    const clap_plugin_gui_t* gui;
    const clap_plugin_t* plug;
    bool created = false, attached = false, resizable = false;
    double scale = 1.0;
};

inline juce::AudioProcessorEditor* ClapInstance::createEditor() {
    if (!hasEditor()) return nullptr;
    auto e = std::make_unique<ClapEditor>(*this);
    return e->ok() ? e.release() : nullptr;
}

inline void ClapInstance::applyEditorResize() {
    ctx->editorResize.store(false);
    if (auto* e = dynamic_cast<ClapEditor*>(liveEditor)) e->requestSize(ctx->resizeW.load(), ctx->resizeH.load());
}

inline const void* CLAP_ABI ClapInstance::hostExtension(const clap_host_t*, const char* id) {
    static const clap_host_thread_check_t threads{
        [](const clap_host_t* h) { return GetCurrentThreadId() == ctxOf(h)->mainThread; },
        [](const clap_host_t* h) { return GetCurrentThreadId() == ctxOf(h)->audioThread.load(); }};
    static const clap_host_latency_t latency{[](const clap_host_t* h) { ctxOf(h)->latencyChanged.store(true); }};
    static const clap_host_log_t log{[](const clap_host_t*, clap_log_severity, const char*) {}};
    static const clap_host_state_t state{[](const clap_host_t*) {}};
    static const clap_host_params_t params{[](const clap_host_t*, clap_param_rescan_flags) {},
                                           [](const clap_host_t*, clap_id, clap_param_clear_flags) {},
                                           [](const clap_host_t*) {}};
    static const clap_host_audio_ports_t ports{[](const clap_host_t*, uint32_t) { return false; }, [](const clap_host_t*, uint32_t) {}};
    static const clap_host_note_ports_t notes{[](const clap_host_t*) -> uint32_t { return CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI; },
                                              [](const clap_host_t*, uint32_t) {}};
    static const clap_host_gui_t gui{
        [](const clap_host_t*) {},
        [](const clap_host_t* h, uint32_t w, uint32_t hh) {
            auto* s = ctxOf(h);
            s->resizeW.store(juce::jlimit<uint32_t>(1, 16384, w));
            s->resizeH.store(juce::jlimit<uint32_t>(1, 16384, hh));
            s->editorResize.store(true);
            return true;
        },
        [](const clap_host_t*) { return false; },
        [](const clap_host_t*) { return false; },
        [](const clap_host_t*, bool) {}};
    if (!id) return nullptr;
    if (!std::strcmp(id, CLAP_EXT_THREAD_CHECK)) return &threads;
    if (!std::strcmp(id, CLAP_EXT_LATENCY)) return &latency;
    if (!std::strcmp(id, CLAP_EXT_LOG)) return &log;
    if (!std::strcmp(id, CLAP_EXT_STATE)) return &state;
    if (!std::strcmp(id, CLAP_EXT_PARAMS)) return &params;
    if (!std::strcmp(id, CLAP_EXT_AUDIO_PORTS)) return &ports;
    if (!std::strcmp(id, CLAP_EXT_NOTE_PORTS)) return &notes;
    if (!std::strcmp(id, CLAP_EXT_GUI)) return &gui;
    return nullptr;
}

}  // namespace mmclap

#endif  // MM_CLAP
