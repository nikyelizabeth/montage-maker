// mm-audio-service: native audio service for Montage Maker (ADR docs/spec/2026-11-04-daw-engine-adr.md, tasks DAW-B1b, DAW-B2).
// Speaks the control protocol (src/shared/audioProtocol.ts, versions 1 and 2) on a named pipe that THIS process creates with an
// explicit current-user-only DACL (ARCH-1); the Electron main process connects to it:
//   mm-audio-service.exe --headless --pipe \\.\pipe\mm-audio-<id> [--test-hooks]
// DAW-B2 adds device setup: backend/device listing, open/close, test tone, input level, xrun count, disconnect recovery.
// ARCH-1 adds: transportState reports, latency, the null (device-free) clock, device-loss fallback to it, offline request shape.
// One thread handles the pipe AND the device watchdog (the read loop polls), so replies and events are written from one
// place only. The audio callback never touches the pipe: it only updates atomics that the loop reads.
#include <juce_core/juce_core.h>
#include <juce_events/juce_events.h>
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_devices/juce_audio_devices.h>

#ifndef NOMINMAX
 #define NOMINMAX
#endif
#include <windows.h>
#include <aclapi.h>
#include <sddl.h>
#include <tlhelp32.h>
#include <shellapi.h> // DAW-E3d: CommandLineToArgvW
#include <shlobj.h>   // DAW-E3d: SHGetKnownFolderPath
#pragma comment (lib, "shell32.lib")

#include "RtEngine.h"
#include "XrunFilter.h"
#include "Loudness.h"
#include "MeterScopes.h"
#include "RtThread.h"
#include "GraphWorkers.h"
#include "OfflineRender.h"
#include "RecEngine.h"
#include "MonitorMix.h"
#include "MonitorSpeakers.h"
#include "MonitorCalibration.h"
#include "MidiHandoff.h"
#include "MidiPortInput.h"
#include "LtcPort.h" // ST6b timecode reader / leader
#include "MidiOutputManager.h"
#include "SourceHost.h"
#include "SampleStreamBroker.h"
#include "CrashHandler.h"
#include "DeviceSession.h"
#include "PluginHostSupervisor.h" // DAW-E3a2 hosted plugin slots

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <memory>
#include <optional>
#include <string>
#include <thread>
#include <vector>
#include <map>
#include <set>

namespace
{
constexpr int kProtocolVersion = 46; // 46: monitorCalibration (N-speaker trim/delay/output + capped pink-noise burst; MonitorCalibration.h); 45: graph `objects` (immersive point sources; ObjectRenderer.h); 44: phaser/auto-filter/transient/imager/bitcrusher inserts (kinds 20..24); 43: amp + cabinet inserts (kinds 18/19); 41: pdcLowLatency (low-latency record mode) + getPdc lowLatency/liveSamples; 40: midiRetroSet/Read/Clear retrospective MIDI history; 39: recConfigure record sources (track / bus / master taps); 38: hardware insert (kind 17) + measureRoundTrip `outputChannel`; 37: monitorSpeakers (speaker map, trim, delay, bass management at the device write); 36: surround master (graph `masterFormat`, track `surroundPan`) and the surround automation lane kinds; 35: multiband compressor insert (kind 16); 34: follower `prop` 2 / 3 (insert dry/wet / parameter: pos, param, min, max, log) and graph `masterFollow`; 33: graph track `follow` (audio follower on volume / pan); 32: de-esser insert (kind 15); 31: compressor/gate sidechain `key` field; 30: stereo mode (stereo / mid only / side only) of the compressor (p9), gate (p10) and parametricEq (p29); 29: measureSweep (room sweep for the Acoustic Space Designer); 28: convolution reverb user IR (`ir` field); 27: convolution reverb insert (kind 14); 26: midiOutputSystem (MTC quarter frames / full frame via the MIDI output worker); 25: saturation/utility inserts (kinds 10/11); 24: graph `tempo` map + chorus/flanger inserts (kinds 12/13); 23:built-in insert type 9 (parametricEq) and up to 32 insert params (setInsert, graph chains). 22:MX-2b monitorSource/monitorCue/monitorSend/monitorTalkback/monitorStatus; 21: DAW-G2 multi-output instruments (pluginSlotAdd outputs, instrument track outputs); 20: DAW-E7c setAutomation; 19: DAW-E6b pluginSlotAdd hostGroup (hosting modes); 18: DAW-E6c getPerf; 17: DAW-E6 getPdc;11: DAW-GAP-MT1 loudnessTap / loudnessRead / loudnessReset; 12: DAW-MC2 setEngineWorkers; 13: DAW-E3a2 pluginSlot*; 14: DAW-E3b instrument slot (slot -1) + instrument track `plugin`; 15: DAW-E4a pluginState*; 16: DAW-E5a pluginEditor
constexpr int kMinProtocolVersion = 1;
constexpr uint32_t kMaxJsonBytes = 64 * 1024;
constexpr uint32_t kMaxBinaryBytes = 4 * 1024 * 1024;
constexpr uint8_t kFrameJson = 0;
constexpr uint8_t kFrameBinary = 1;

const int kSampleRates[] = { 44100, 48000, 88200, 96000, 176400, 192000 };
const int kBufferSizes[] = { 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384 };
// Device-reported sizes outside the fixed list are accepted within this range (mirrors MIN/MAX_BUFFER_FRAMES in audioDevices.ts).
bool bufferSizeInRange (int b) { return b >= 16 && b <= 16384; }

struct BackendDef { const char* id; const char* label; bool available; const char* reason; };
const BackendDef kBackends[] = {
    { "wasapi-shared",    "WASAPI (shared)",    true,  "" },
    { "wasapi-exclusive", "WASAPI (exclusive)", true,  "" },
    { "asio",             "ASIO",               false, mmdev::kAsioNotBuilt }, // real status: backendStatus() (DAW-ASIO2)
    { "coreaudio",        "CoreAudio",          false, "macOS only; planned, untested" },
    { "alsa",             "ALSA",               false, "Linux only; planned, untested" },
    { "jack",             "JACK",               false, "Linux only; planned, untested" },
    { "pipewire",         "PipeWire",           false, "Linux only; planned, untested" }
};

const BackendDef* findBackend (const juce::String& id)
{
    for (auto& b : kBackends)
        if (id == b.id) return &b;
    return nullptr;
}

// Host time for position reports: nanoseconds on the monotonic clock since this process started (fits a JSON double for 100+ days).
const auto kProcessStart = std::chrono::steady_clock::now();
int64_t hostNowNs() noexcept
{
    return (int64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - kProcessStart).count();
}

// Lowest protocol version that understands a request (src/shared/audioProtocol.ts requiredVersion()).
int requiredVersion (const juce::String& t)
{
    if (t == "setAutomation") return 20; // DAW-E7c automation snapshot parts
    if (t == "monitorCalibration") return 46; // IMM-calibration N-speaker calibration
    if (t == "monitorSpeakers") return 37; // R12b-monitoring speaker map / trim / delay / bass management
    if (t.startsWith ("monitor")) return 22; // MX-2b input monitoring, cue mixes, talkback
    if (t == "ltcSet" || t == "ltcPull") return 22; // ST6b LTC reader / leader
    if (t == "getPerf") return 18; // DAW-E6c performance panel
    if (t == "getPdc") return 17; // DAW-E6 plugin delay compensation report
    if (t == "pluginEditor") return 16; // DAW-E5a plugin editor window
    if (t.startsWith ("pluginState")) return 15; // DAW-E4a plugin state get/set
    if (t.startsWith ("pluginSlot")) return 13; // DAW-E3a2 hosted plugin slots
    if (t == "setEngineWorkers") return 12;
    if (t == "loudnessTap" || t == "loudnessRead" || t == "loudnessReset") return 11;
    if (t == "measureRoundTrip") return 10;
    if (t == "measureSweep") return 29; // Acoustic Space Designer room sweep
    if (t == "deviceControlPanel") return 9;
    if (t == "bounceArm" || t == "bounceRead") return 8;
    if (t == "midiInputLease" || t == "midiInputAck" || t == "instrumentPrepare" || t == "instrumentActivate" || t == "instrumentRetire" || t == "instrumentStatus") return 7;
    if (t == "midiOutputSystem") return 26; // MTC leader: system messages through the MIDI output worker
    if (t.startsWith ("midiOutput") || t == "midiClock") return 6;
    if (t == "midiBatch" || t == "midiStatus" || t == "midiTestRead" || t == "midiDevices" || t == "midiCancel") return 6;
    if (t == "midiInputSelect" || t == "midiInputState" || t == "midiInputPull" || t == "midiInputInject" || t == "midiInputCapture" || t == "midiInputDisconnect" || t == "midiSyncSet" || t == "midiSyncPull") return 6;
    if (t == "midiRetroSet" || t == "midiRetroRead" || t == "midiRetroClear") return 40; // retrospective MIDI history
    if (t == "pdcLowLatency") return 41; // R12b low-latency record mode
    if (t == "streamClip" || t == "streamBudget") return 42; // R12b disk-streamed sampler samples
    if (t == "noteRepeatSet") return 42; // R14xb note repeat on the engine clock (new request only, no protocol bump)
    if (t == "rackSet") return 42; // MX-racksd instrument rack snapshot (new request only, no protocol bump)
    static const char* v5[] = { "recConfigure", "recTrack", "recStart", "recStop", "recStatus", "setNullInput", "recSinkRead", "recPull", "setInsert", "tunerTap", "tunerRead" };
    for (auto* n : v5)
        if (t == n) return 5;
    static const char* v4[] = { "renderPull", "renderCancel", "captureStart", "captureRead" };
    for (auto* n : v4)
        if (t == n) return 4;
    static const char* v3[] = { "loadClip", "endClip", "unloadClip", "dropClipRange" };
    for (auto* n : v3)
        if (t == n) return 3;
    static const char* v2[] = { "getLatency", "getTransportState", "setClockMaster", "setTransportReports", "openNullDevice", "advanceNull", "renderOffline", "getSecurity" };
    for (auto* n : v2)
        if (t == n) return 2;
    return 1;
}

bool readExact (HANDLE h, uint8_t* dst, size_t n)
{
    size_t got = 0;
    while (got < n)
    {
        DWORD r = 0;
        if (! ReadFile (h, dst + got, (DWORD) (n - got), &r, nullptr) || r == 0)
            return false;
        got += r;
    }
    return true;
}

bool writeAll (HANDLE h, const uint8_t* src, size_t n)
{
    size_t done = 0;
    while (done < n)
    {
        DWORD w = 0;
        if (! WriteFile (h, src + done, (DWORD) (n - done), &w, nullptr) || w == 0)
            return false;
        done += w;
    }
    return true;
}

bool sendJson (HANDLE h, const juce::var& v)
{
    const auto text = juce::JSON::toString (v, true).toStdString();
    if (text.size() > kMaxJsonBytes)
        return false;
    std::vector<uint8_t> out (5 + text.size());
    const uint32_t len = (uint32_t) text.size() + 1;
    out[0] = (uint8_t) (len & 0xff);
    out[1] = (uint8_t) ((len >> 8) & 0xff);
    out[2] = (uint8_t) ((len >> 16) & 0xff);
    out[3] = (uint8_t) ((len >> 24) & 0xff);
    out[4] = kFrameJson;
    std::copy (text.begin(), text.end(), out.begin() + 5);
    return writeAll (h, out.data(), out.size());
}

juce::var makeObject() { return juce::var (new juce::DynamicObject()); }
void put (juce::var& o, const char* k, const juce::var& v) { o.getDynamicObject()->setProperty (k, v); }

juce::var replyOk (int64_t id, juce::var result)
{
    auto o = makeObject();
    put (o, "type", "reply");
    put (o, "id", id);
    put (o, "ok", true);
    put (o, "result", result);
    return o;
}

juce::var replyError (int64_t id, const juce::String& error)
{
    auto o = makeObject();
    put (o, "type", "reply");
    put (o, "id", id);
    put (o, "ok", false);
    put (o, "error", error.substring (0, 200));
    return o;
}

juce::var eventMsg (const char* name, juce::var data)
{
    auto o = makeObject();
    put (o, "type", "event");
    put (o, "name", name);
    put (o, "data", data);
    return o;
}

// Same rules as validateRequest() in audioProtocol.ts: object, known type, safe non-negative integer id, no extra fields.
bool isNumber (const juce::var& v) { return v.isInt() || v.isInt64() || v.isDouble(); }

bool isSafeId (const juce::var& v)
{
    if (! isNumber (v))
        return false;
    const double d = (double) v;
    return d >= 0 && d <= 9007199254740991.0 && d == (double) (int64_t) d;
}

bool validId (const juce::var& v)
{
    if (! v.isString()) return false;
    const auto s = v.toString();
    if (s.length() < 1 || s.length() > 128) return false;
    for (auto c : s)
        if (c < 32 || c == 127) return false;
    return true;
}

// Number in [lo, hi] (NaN fails); integer variant also requires a whole number.
bool numIn (const juce::var& v, double lo, double hi, double& out)
{
    if (! isNumber (v)) return false;
    const double d = (double) v;
    if (! (d >= lo && d <= hi)) return false;
    out = d;
    return true;
}

bool intIn (const juce::var& v, int64_t lo, int64_t hi, int64_t& out)
{
    double d = 0;
    if (! numIn (v, (double) lo, (double) hi, d) || d != std::floor (d)) return false;
    out = (int64_t) d;
    return true;
}

bool onlyFields (juce::DynamicObject* o, const char* list)
{
    const auto allowed = juce::StringArray::fromTokens (juce::String (list), ",", "");
    for (auto& nv : o->getProperties())
        if (! allowed.contains (nv.name.toString())) return false;
    return true;
}

// DAW-G2 (protocol 21): `outputs: [{ id, bus }]` of a plugin instrument track = the graph tracks that play its extra output
// buses (bus 1..7; distinct ids and buses; never the instrument track itself). Same rules as src/shared/plugins/multiOut.ts.
bool parseInstrumentOutputs (const juce::var& v, const std::string& self, std::vector<std::pair<std::string, int>>& out)
{
    if (! v.isArray() || v.size() < 1 || v.size() > mmsynth::kPluginMaxOutputs - 1) return false;
    std::set<std::string> ids;
    std::set<int> buses;
    for (int k = 0; k < v.size(); ++k)
    {
        auto* o = v[k].getDynamicObject();
        int64_t b = 0;
        if (o == nullptr || ! onlyFields (o, "id,bus") || ! validId (o->getProperty ("id")) || ! intIn (o->getProperty ("bus"), 1, mmsynth::kPluginMaxOutputs - 1, b)) return false;
        const auto id = o->getProperty ("id").toString().toStdString();
        if (id == self || ! ids.insert (id).second || ! buses.insert ((int) b).second) return false;
        out.emplace_back (id, (int) b);
    }
    return true;
}

// One built-in insert (DAW-C8 setInsert fields kind/bypass/mix/params; also the entries of a graph's chains, 3589a).
// Parameters not sent keep the type's defaults. Range rules match src/shared/audioInserts.ts insertRequest + audioProtocol.
bool parseInsertFields (juce::DynamicObject* obj, mmrt::InsertSpec& out, juce::String& error)
{
    int64_t i = 0;
    double d = 0;
    if (! intIn (obj->getProperty ("kind"), 0, mmdsp::kTypeCount - 1, i)) { error = "unknown processor type"; return false; }
    out.type = (uint8_t) i;
    if (! obj->getProperty ("bypass").isBool()) { error = "bad bypass flag"; return false; }
    out.bypass = (bool) obj->getProperty ("bypass");
    if (! numIn (obj->getProperty ("mix"), 0.0, 1.0, d)) { error = "dry/wet out of range"; return false; }
    out.mix = (float) d;
    const auto pv = obj->getProperty ("params");
    if (! pv.isArray() || pv.size() > mmdsp::kParams) { error = "parameter out of range"; return false; }
    mmdsp::defaultParams ((mmdsp::FxType) out.type, out.p.data());
    for (int k = 0; k < pv.size(); ++k)
    {
        if (! numIn (pv[k], -1.0e6, 1.0e6, d)) { error = "parameter out of range"; return false; }
        out.p[(size_t) k] = (float) d;
    }
    // Protocol 28: optional user impulse response { clip, channels, clip2 (channels 4 only) } for a convolution reverb.
    const auto irv = obj->getProperty ("ir");
    if (! irv.isVoid())
    {
        auto* io = irv.getDynamicObject();
        if (io == nullptr || out.type != (uint8_t) mmdsp::FxType::ConvReverb || ! onlyFields (io, "clip,clip2,channels")) { error = "bad impulse response"; return false; }
        int64_t c = 0, ch = 0, c2 = 0;
        if (! intIn (io->getProperty ("clip"), 1, 0xFFFFFFFFll, c) || ! intIn (io->getProperty ("channels"), 1, 4, ch) || ch == 3) { error = "bad impulse response"; return false; }
        const bool has2 = ! io->getProperty ("clip2").isVoid();
        if (has2 != (ch == 4) || (has2 && ! intIn (io->getProperty ("clip2"), 1, 0xFFFFFFFFll, c2))) { error = "bad impulse response"; return false; }
        out.irClip = (uint32_t) c;
        out.irClip2 = (uint32_t) c2;
        out.irCh = (uint8_t) ch;
    }
    return true;
}

// 3589a: a chain in a graph = up to kMaxInserts entries { kind, bypass, mix, params }, array index = position (kind 0 = empty).
// Protocol 31: a compressor / gate position of a TRACK chain may carry `key` = graph index of an earlier track (sidechain key;
// Controller::setGraph checks it is earlier). The master chain takes no key; setInsert never carries one.
bool parseChain (const juce::var& v, std::vector<mmrt::InsertSpec>& out, juce::String& error, bool allowKey)
{
    if (! v.isArray() || v.size() > mmdsp::kMaxInserts) { error = "bad or too many inserts"; return false; }
    for (int k = 0; k < v.size(); ++k)
    {
        auto* o = v[k].getDynamicObject();
        if (o == nullptr || ! onlyFields (o, "kind,bypass,mix,params,ir,key")) { error = "bad insert"; return false; }
        mmrt::InsertSpec s;
        if (! parseInsertFields (o, s, error)) return false;
        const auto kv = o->getProperty ("key");
        if (! kv.isVoid())
        {
            int64_t kk = 0;
            const bool keyable = s.type == (uint8_t) mmdsp::FxType::Compressor || s.type == (uint8_t) mmdsp::FxType::Gate;
            if (! allowKey || ! keyable || ! intIn (kv, 0, mmrt::kMaxTracks - 1, kk)) { error = "bad key input"; return false; }
            s.key = (int) kk;
        }
        out.push_back (s);
    }
    return true;
}

// Audio followers (src/shared/audioGraph.ts GraphFollow): a track's `follow` or the graph's `masterFollow`. Shapes and ranges
// here; setGraph checks the order rule, the per-target rules (followSpecError) and the totals.
bool parseFollow (const juce::var& fl, std::vector<mmrt::TrackSpec::FollowSpec>& out, juce::String& error)
{
    if (! fl.isArray() || fl.size() > mmrt::kMaxFollowPerTrack) { error = "bad or too many followers"; return false; }
    for (int j = 0; j < fl.size(); ++j)
    {
        auto* fo = fl[j].getDynamicObject();
        if (fo == nullptr || ! onlyFields (fo, "from,prop,attack,release,bipolar,depth,curve,lo,hi,pos,param,min,max,log") || ! fo->getProperty ("bipolar").isBool()) { error = "bad follower"; return false; }
        mmrt::TrackSpec::FollowSpec fs;
        int64_t from = 0, prop = 0, curve = 0, pos = 0, param = 0;
        double at = 0, rl = 0, dp = 0, lo = 0, hi = 0, mn = 0, mx = 1;
        if (! intIn (fo->getProperty ("from"), 0, mmrt::kMaxTracks - 1, from) || ! intIn (fo->getProperty ("prop"), 0, 3, prop) || ! intIn (fo->getProperty ("curve"), 0, 2, curve)) { error = "bad follower"; return false; }
        if (! numIn (fo->getProperty ("attack"), 0.0, 30.0, at) || ! numIn (fo->getProperty ("release"), 0.0, 30.0, rl) || ! numIn (fo->getProperty ("depth"), -1.0, 1.0, dp)
            || ! numIn (fo->getProperty ("lo"), 0.0, 1.0, lo) || ! numIn (fo->getProperty ("hi"), 0.0, 1.0, hi) || lo > hi) { error = "follower value out of range"; return false; }
        // insert targets carry their position (and, for a parameter, its index and range); other targets carry none of these
        const bool ins = prop >= 2, par = prop == 3;
        if (fo->hasProperty ("pos") != ins || fo->hasProperty ("param") != par || fo->hasProperty ("min") != par || fo->hasProperty ("max") != par || fo->hasProperty ("log") != par)
        { error = "bad follower"; return false; }
        if (ins && ! intIn (fo->getProperty ("pos"), 0, mmdsp::kMaxInserts - 1, pos)) { error = "bad follower"; return false; }
        if (par)
        {
            if (! intIn (fo->getProperty ("param"), 0, mmdsp::kParams - 1, param) || ! fo->getProperty ("log").isBool()) { error = "bad follower"; return false; }
            if (! numIn (fo->getProperty ("min"), -mmrt::kInsertParamBound, mmrt::kInsertParamBound, mn) || ! numIn (fo->getProperty ("max"), -mmrt::kInsertParamBound, mmrt::kInsertParamBound, mx))
            { error = "follower value out of range"; return false; }
            fs.logScale = (bool) fo->getProperty ("log");
        }
        fs.from = (int) from; fs.prop = (uint8_t) prop; fs.curve = (uint8_t) curve; fs.pos = (int) pos; fs.param = (int) param;
        fs.attack = (float) at; fs.release = (float) rl; fs.depth = (float) dp; fs.lo = (float) lo; fs.hi = (float) hi;
        fs.nmin = (float) mn; fs.nmax = (float) mx;
        fs.bipolar = (bool) fo->getProperty ("bipolar");
        out.push_back (fs);
    }
    return true;
}

// Graph description (src/shared/audioGraph.ts has the same rules). The whole description is rejected on the first problem.
// 3589a: a graph from the protocol is authoritative for every built-in chain (`chains`): a track without `inserts` (or a graph
// without `masterInserts`) has an empty chain.
bool parseGraph (const juce::var& v, mmrt::GraphSpec& out, juce::String& error)
{
    auto* g = v.getDynamicObject();
    if (g == nullptr || ! onlyFields (g, "master,panLaw,tracks,clicks,clickGain,masterInserts,tempo,masterFollow,masterFormat,objects")) { error = "bad graph"; return false; }
    out.chains = true;
    if (g->hasProperty ("masterFormat")) // R12b: surround mix into the master (absent = stereo); unknown names are refused
    {
        const auto f = g->getProperty ("masterFormat");
        if (! f.isString()) { error = "unknown master format"; return false; }
        const auto s = f.toString();
        if (s == "lcr") out.masterFormat = 1; else if (s == "5.1") out.masterFormat = 2; else if (s == "7.1") out.masterFormat = 3; else if (s == "7.1.4") out.masterFormat = 4;
        else { error = "unknown master format"; return false; }
    }
    if (g->hasProperty ("masterFollow") && ! parseFollow (g->getProperty ("masterFollow"), out.masterFollow, error)) return false;
    if (g->hasProperty ("masterInserts") && ! parseChain (g->getProperty ("masterInserts"), out.masterInserts, error, false)) return false;
    if (g->hasProperty ("clickGain")) // MU-7b metronome: gain 0..1 and clicks as [[timelineSample, level 0|1|2], ...] sorted by sample
    {
        double cg = 0.0;
        if (! numIn (g->getProperty ("clickGain"), 0.0, 1.0, cg)) { error = "click gain out of range"; return false; }
        out.clickGain = (float) cg;
    }
    if (g->hasProperty ("clicks"))
    {
        const auto cl = g->getProperty ("clicks");
        if (! cl.isArray() || (size_t) cl.size() > mmrt::kMaxClickEvents) { error = "bad or too many clicks"; return false; }
        out.clicks.reserve ((size_t) cl.size());
        for (int i = 0; i < cl.size(); ++i)
        {
            double s = 0.0, lv = 0.0;
            if (! cl[i].isArray() || cl[i].size() != 2 || ! numIn (cl[i][0], -(double) mmrt::kMaxCountIn, 9.0e15, s) || ! numIn (cl[i][1], 0.0, 2.0, lv)
                || s != std::floor (s) || lv != std::floor (lv)) { error = "bad click"; return false; }
            mmrt::ClickEvt e; e.sample = (int64_t) s; e.level = (uint8_t) lv;
            out.clicks.push_back (e);
        }
    }
    // Tempo map for tempo-synced inserts: [[timelineSample, bpm], ...], samples strictly increasing and whole, 20..999 BPM,
    // at most kMaxTempoSegs (Controller::setGraph checks the same; src/shared/audioGraph.ts validateTempo). Absent = no map.
    if (g->hasProperty ("tempo"))
    {
        const auto tm = g->getProperty ("tempo");
        if (! tm.isArray() || tm.size() < 1 || (size_t) tm.size() > mmdsp::kMaxTempoSegs) { error = "bad or too many tempo segments"; return false; }
        out.tempo.reserve ((size_t) tm.size());
        for (int i = 0; i < tm.size(); ++i)
        {
            double s = 0.0, bpm = 0.0;
            if (! tm[i].isArray() || tm[i].size() != 2 || ! numIn (tm[i][0], -(double) mmrt::kMaxCountIn, 9.0e15, s) || s != std::floor (s)
                || ! numIn (tm[i][1], mmdsp::kMinBpm, mmdsp::kMaxBpm, bpm) || (i > 0 && (int64_t) s <= out.tempo.back().sample))
            { error = "bad tempo segment"; return false; }
            mmdsp::TempoSeg seg; seg.sample = (int64_t) s; seg.bpm = bpm;
            out.tempo.push_back (seg);
        }
    }
    if (g->hasProperty ("panLaw")) // MX-4: dB value, exactly one of 0 / -3 / -4.5 / -6 (absent = -3, the pre-MX-4 law)
    {
        double pl = 0.0;
        if (! numIn (g->getProperty ("panLaw"), -6.0, 0.0, pl)) { error = "pan law out of range"; return false; }
        if (pl == 0.0) out.panLaw = 0; else if (pl == -3.0) out.panLaw = 1; else if (pl == -4.5) out.panLaw = 2; else if (pl == -6.0) out.panLaw = 3;
        else { error = "pan law out of range"; return false; }
    }
    double m = 1.0;
    if (g->hasProperty ("master") && ! numIn (g->getProperty ("master"), 0.0, mmrt::kMaxGain, m)) { error = "master gain out of range"; return false; }
    out.master = (float) m;
    const auto tracks = g->getProperty ("tracks");
    if (! tracks.isArray() || tracks.size() > mmrt::kMaxTracks) { error = "bad or too many tracks"; return false; }
    int totalClips = 0;
    for (int i = 0; i < tracks.size(); ++i)
    {
        auto* t = tracks[i].getDynamicObject();
        if (t == nullptr || ! onlyFields (t, "id,gain,pan,trim,mute,solo,clips,outputTo,noOutput,invert,folderGain,sends,inserts,follow,surroundPan")) { error = "bad track"; return false; }
        mmrt::TrackSpec ts;
        if (t->hasProperty ("surroundPan")) // R12b: every field required, finite and in range (audioGraph.ts GRAPH_SURROUND_RANGES)
        {
            auto* sp = t->getProperty ("surroundPan").getDynamicObject();
            double az = 0, el = 0, spr = 0, w = 0, lfe = 0;
            if (sp == nullptr || ! onlyFields (sp, "azimuth,elevation,spread,width,lfe")
                || ! numIn (sp->getProperty ("azimuth"), -180.0, 180.0, az) || ! numIn (sp->getProperty ("elevation"), 0.0, 90.0, el)
                || ! numIn (sp->getProperty ("spread"), 0.0, 1.0, spr) || ! numIn (sp->getProperty ("width"), 0.0, 180.0, w)
                || ! numIn (sp->getProperty ("lfe"), 0.0, 1.0, lfe)) { error = "surround pan out of range"; return false; }
            ts.surroundPan.azimuth = az; ts.surroundPan.elevation = el; ts.surroundPan.spread = spr; ts.surroundPan.width = w; ts.surroundPan.lfe = lfe;
        }
        if (! validId (t->getProperty ("id"))) { error = "bad track id"; return false; }
        ts.id = t->getProperty ("id").toString().toStdString();
        for (auto& other : out.tracks)
            if (other.id == ts.id) { error = "duplicate track id"; return false; }
        double d = 0;
        if (t->hasProperty ("gain")) { if (! numIn (t->getProperty ("gain"), 0.0, mmrt::kMaxGain, d)) { error = "gain out of range"; return false; } ts.gain = (float) d; }
        if (t->hasProperty ("pan")) { if (! numIn (t->getProperty ("pan"), -1.0, 1.0, d)) { error = "pan out of range"; return false; } ts.pan = (float) d; }
        if (t->hasProperty ("trim")) { if (! numIn (t->getProperty ("trim"), 0.0, mmrt::kMaxTrim, d)) { error = "trim out of range"; return false; } ts.trim = (float) d; }
        if (t->hasProperty ("mute")) { if (! t->getProperty ("mute").isBool()) { error = "bad mute flag"; return false; } ts.mute = (bool) t->getProperty ("mute"); }
        if (t->hasProperty ("solo")) { if (! t->getProperty ("solo").isBool()) { error = "bad solo flag"; return false; } ts.solo = (bool) t->getProperty ("solo"); }
        // DAW-CARRY-2b routing; the engine validates targets and mix order (setGraph).
        if (t->hasProperty ("outputTo")) { if (! validId (t->getProperty ("outputTo"))) { error = "bad output target"; return false; } ts.outTo = t->getProperty ("outputTo").toString().toStdString(); }
        if (t->hasProperty ("noOutput")) { if (! t->getProperty ("noOutput").isBool()) { error = "bad noOutput flag"; return false; } ts.noOutput = (bool) t->getProperty ("noOutput"); }
        if (t->hasProperty ("invert")) { if (! t->getProperty ("invert").isBool()) { error = "bad invert flag"; return false; } ts.invert = (bool) t->getProperty ("invert"); }
        if (t->hasProperty ("folderGain")) { if (! numIn (t->getProperty ("folderGain"), 0.0, mmrt::kMaxGain, d)) { error = "folder gain out of range"; return false; } ts.folderGain = (float) d; }
        if (t->hasProperty ("sends"))
        {
            const auto sends = t->getProperty ("sends");
            if (! sends.isArray() || sends.size() > mmrt::kMaxSendsPerTrack) { error = "bad or too many sends"; return false; }
            for (int j = 0; j < sends.size(); ++j)
            {
                auto* sd = sends[j].getDynamicObject();
                if (sd == nullptr || ! onlyFields (sd, "to,level,post") || ! validId (sd->getProperty ("to"))) { error = "bad send"; return false; }
                mmrt::SendSpec ss;
                ss.to = sd->getProperty ("to").toString().toStdString();
                if (! numIn (sd->getProperty ("level"), 0.0, mmrt::kMaxGain, d)) { error = "send level out of range"; return false; }
                ss.level = (float) d;
                if (sd->hasProperty ("post")) { if (! sd->getProperty ("post").isBool()) { error = "bad send post flag"; return false; } ss.post = (bool) sd->getProperty ("post"); }
                ts.sends.push_back (std::move (ss));
            }
        }
        // Protocol 33 audio followers (src/shared/audioGraph.ts GraphFollow); setGraph checks the order rule and the totals.
        if (t->hasProperty ("follow") && ! parseFollow (t->getProperty ("follow"), ts.follow, error)) return false;
        const auto clips = t->getProperty ("clips");
        if (t->hasProperty ("clips") && (! clips.isArray() || clips.size() > mmrt::kMaxClipsPerTrack)) { error = "bad or too many clips"; return false; }
        totalClips += clips.isArray() ? clips.size() : 0;
        if (totalClips > mmrt::kMaxClipsTotal) { error = "too many clips"; return false; }
        for (int j = 0; j < (clips.isArray() ? clips.size() : 0); ++j)
        {
            auto* c = clips[j].getDynamicObject();
            if (c == nullptr || ! onlyFields (c, "id,start,length,source")) { error = "bad clip"; return false; }
            mmrt::Clip cl;
            if (c->hasProperty ("id") && ! validId (c->getProperty ("id"))) { error = "bad clip id"; return false; }
            if (! intIn (c->getProperty ("start"), 0, mmrt::kMaxSample, cl.start)) { error = "clip start out of range"; return false; }
            if (! intIn (c->getProperty ("length"), 1, mmrt::kMaxSample, cl.length)) { error = "clip length out of range"; return false; }
            auto* s = c->getProperty ("source").getDynamicObject();
            if (s == nullptr || ! onlyFields (s, "kind,freq,amp,handle,offset,loopFrames,gain,fadeIn,fadeOut,fadeInShape,fadeOutShape,env")) { error = "bad clip source"; return false; }
            const auto kind = s->getProperty ("kind").toString();
            if (kind == "sine") cl.source = mmrt::Source::Sine;
            else if (kind == "click") cl.source = mmrt::Source::Click;
            else if (kind == "dc") cl.source = mmrt::Source::Dc;
            else if (kind == "audio") cl.source = mmrt::Source::Audio;
            else { error = "unknown source kind"; return false; }
            if (cl.source == mmrt::Source::Audio)
            {
                // Streamed clip audio (protocol v3): the source names an opaque handle, never a path.
                int64_t iv = 0;
                if (! intIn (s->getProperty ("handle"), 1, 0xffffffffLL, iv)) { error = "bad clip handle"; return false; }
                cl.handle = (uint32_t) iv;
                if (s->hasProperty ("offset")) { if (! intIn (s->getProperty ("offset"), 0, mmrt::kMaxSample, cl.offset)) { error = "source offset out of range"; return false; } }
                if (s->hasProperty ("loopFrames")) { if (! intIn (s->getProperty ("loopFrames"), 1, mmrt::kMaxSample, cl.loopFrames)) { error = "source loop length out of range"; return false; } }
                if (s->hasProperty ("gain")) { if (! numIn (s->getProperty ("gain"), 0.0, mmrt::kMaxGain, d)) { error = "clip gain out of range"; return false; } cl.clipGain = (float) d; }
                if (s->hasProperty ("fadeIn")) { if (! intIn (s->getProperty ("fadeIn"), 0, cl.length, cl.fadeIn)) { error = "fade longer than the clip"; return false; } }
                if (s->hasProperty ("fadeOut")) { if (! intIn (s->getProperty ("fadeOut"), 0, cl.length, cl.fadeOut)) { error = "fade longer than the clip"; return false; } }
                if (s->hasProperty ("env"))
                {
                    // MX-3 clip gain envelope: 1..kMaxEnv pairs [frame, linear gain], frames ascending inside the clip.
                    const auto env = s->getProperty ("env");
                    if (! env.isArray() || env.size() < 1 || env.size() > mmrt::Clip::kMaxEnv) { error = "bad clip envelope"; return false; }
                    int64_t prev = 0;
                    for (int e = 0; e < env.size(); ++e)
                    {
                        const auto pt = env[e];
                        int64_t at = 0;
                        double g = 0.0;
                        if (! pt.isArray() || pt.size() != 2 || ! intIn (pt[0], 0, cl.length, at) || at < prev || ! numIn (pt[1], 0.0, mmrt::kMaxGain, g)) { error = "bad clip envelope point"; return false; }
                        cl.envAt[e] = at;
                        cl.envGain[e] = (float) g;
                        prev = at;
                    }
                    cl.envCount = env.size();
                }
                for (int which = 0; which < 2; ++which)
                {
                    const char* key = which == 0 ? "fadeInShape" : "fadeOutShape";
                    if (! s->hasProperty (key)) continue;
                    const auto shape = s->getProperty (key);
                    if (! shape.isString() || (shape.toString() != "linear" && shape.toString() != "equalPower")) { error = "bad fade shape"; return false; }
                    (which == 0 ? cl.fadeInEqualPower : cl.fadeOutEqualPower) = shape.toString() == "equalPower";
                }
            }
            else if (s->hasProperty ("handle") || s->hasProperty ("offset") || s->hasProperty ("loopFrames") || s->hasProperty ("gain") || s->hasProperty ("fadeIn") || s->hasProperty ("fadeOut") || s->hasProperty ("fadeInShape") || s->hasProperty ("fadeOutShape") || s->hasProperty ("env"))
            { error = "bad clip source"; return false; }
            if (s->hasProperty ("freq")) { if (! numIn (s->getProperty ("freq"), 1.0, 20000.0, d)) { error = "frequency out of range"; return false; } cl.freq = (float) d; }
            if (s->hasProperty ("amp")) { if (! numIn (s->getProperty ("amp"), 0.0, 1.0, d)) { error = "amplitude out of range"; return false; } cl.amp = (float) d; }
            ts.clips.push_back (cl);
        }
        if (t->hasProperty ("inserts") && ! parseChain (t->getProperty ("inserts"), ts.inserts, error, true)) return false;
        out.tracks.push_back (std::move (ts));
    }
    if (g->hasProperty ("objects")) // IMM-objects (protocol 45): every field required, in range (audioGraph.ts GRAPH_OBJECT_RANGES)
    {
        const auto ol = g->getProperty ("objects");
        if (out.masterFormat == 0) { error = "objects need a master format"; return false; }
        if (! ol.isArray() || ol.size() == 0 || ol.size() > mmobject::kMaxObjects) { error = "bad or too many objects"; return false; }
        for (int i = 0; i < ol.size(); ++i)
        {
            auto* o = ol[i].getDynamicObject();
            if (o == nullptr || ! onlyFields (o, "id,track,azimuth,elevation,distance,size,gainDb")) { error = "bad object"; return false; }
            if (! validId (o->getProperty ("id")) || ! validId (o->getProperty ("track"))) { error = "bad object id"; return false; }
            mmrt::ObjectSpec os;
            os.id = o->getProperty ("id").toString().toStdString();
            os.track = o->getProperty ("track").toString().toStdString();
            for (auto& other : out.objects)
                if (other.id == os.id) { error = "duplicate object id"; return false; }
            bool known = false;
            for (auto& t : out.tracks) known = known || t.id == os.track;
            if (! known) { error = "object track is not in the graph"; return false; }
            if (! numIn (o->getProperty ("azimuth"), -180.0, 180.0, os.object.azimuth) || ! numIn (o->getProperty ("elevation"), 0.0, 90.0, os.object.elevation)
                || ! numIn (o->getProperty ("distance"), 0.1, 100.0, os.object.distance) || ! numIn (o->getProperty ("size"), 0.0, 1.0, os.object.size)
                || ! numIn (o->getProperty ("gainDb"), -96.0, 12.0, os.object.gainDb)) { error = "object value out of range"; return false; }
            out.objects.push_back (std::move (os));
        }
    }
    return true;
}

// ---- DAW-E3a2 hosted plugin slots (docs/spec/2026-11-05-plugin-host-design.md section 14) ----------------------------------
// Control thread only. Each slot = one mmph::SlotRunner (its own supervisor thread + host process). The engine sees a slot
// only through Engine::setPluginInsert, published here after the runner reported `ready` for the running clock's block size
// and rate; unpublished before a reconfigure (clock change: the device is stopped then) or a remove; a removed runner is
// destroyed only after its thread ended and the engine rendered 2 more blocks (or no clock runs).
std::wstring gPluginStageRoot; // DAW-E3d: --plugin-stage-root as given (canonicalised at engine start)

// DAW-E3d (threat model "Hosted slots: staging"): a sandboxed slot's stage folder <root>\<16 hex>\ holds a copy of the
// host and of the plugin, made by main. Once an add succeeded the service owns it: the lease is shared by the slot's
// runner and any render runner made from the same spec, and the last release deletes the folder (never following a
// link) on a background thread with retries; whatever stays locked is removed by main's sweep at the next service start.
struct StageLease
{
    std::wstring dir;
    explicit StageLease (std::wstring d) : dir (std::move (d)) {}
    StageLease (const StageLease&) = delete;
    StageLease& operator= (const StageLease&) = delete;
    ~StageLease()
    {
        std::thread ([d = dir] {
            for (int i = 0; i < 40 && ! removeTree (d); ++i) Sleep (250);
        }).detach();
    }
    static bool removeTree (const std::wstring& dir)
    {
        WIN32_FIND_DATAW fd;
        HANDLE f = FindFirstFileW ((dir + L"\\*").c_str(), &fd);
        if (f != INVALID_HANDLE_VALUE)
        {
            do
            {
                const std::wstring n = fd.cFileName;
                if (n == L"." || n == L"..") continue;
                const std::wstring p = dir + L"\\" + n;
                if ((fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0)
                {
                    if ((fd.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) == 0) removeTree (p);
                    RemoveDirectoryW (p.c_str()); // a junction: the link itself, never its target
                }
                else
                {
                    SetFileAttributesW (p.c_str(), FILE_ATTRIBUTE_NORMAL);
                    DeleteFileW (p.c_str());
                }
            } while (FindNextFileW (f, &fd));
            FindClose (f);
        }
        if (RemoveDirectoryW (dir.c_str())) return true;
        const DWORD e = GetLastError();
        return e == ERROR_FILE_NOT_FOUND || e == ERROR_PATH_NOT_FOUND;
    }
};

// The stage folder of a sandboxed add: `pluginPath` = <stage>\<name>.vst3 (or .clap in a CLAP build: validPluginPath
// decides the extension), <stage> = <root>\<16 lower-case hex>, a real
// folder (not a link) whose final path is exactly that (root canonical, taken at service start). pinPluginBinary then
// checks the binary's own final path, so everything launched lies inside this folder. Empty + `why` when refused.
static std::wstring checkStage (const std::wstring& root, const std::wstring& pluginPath, std::string& why)
{
    if (root.empty()) { why = "sandboxed plugins need a stage folder"; return {}; }
    const size_t cut = pluginPath.find_last_of (L'\\');
    if (cut == std::wstring::npos) { why = "plugin stage refused: path"; return {}; }
    const std::wstring stage = pluginPath.substr (0, cut);
    const std::wstring leaf = stage.substr (stage.find_last_of (L'\\') + 1);
    bool hex = leaf.size() == 16;
    for (wchar_t c : leaf) hex = hex && ((c >= L'0' && c <= L'9') || (c >= L'a' && c <= L'f'));
    if (! hex) { why = "plugin stage refused: name"; return {}; }
    HANDLE h = CreateFileW (stage.c_str(), FILE_READ_ATTRIBUTES, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING,
                            FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
    if (h == INVALID_HANDLE_VALUE) { why = "plugin stage refused: missing"; return {}; }
    BY_HANDLE_FILE_INFORMATION fi {};
    const bool info = GetFileInformationByHandle (h, &fi) != 0;
    const std::wstring fin = mmsb::finalPathOf (h);
    CloseHandle (h);
    if (! info || (fi.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) == 0 || (fi.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) { why = "plugin stage refused: not a folder"; return {}; }
    if (fin.empty() || fin != root + L"\\" + leaf) { why = "plugin stage refused: outside the stage folder"; return {}; }
    return stage;
}

struct PluginAddSpec
{
    std::wstring path, uid, container;
    bool trusted = false, protectedProfile = false, bypass = false;
    uint64_t size = 0;
    int64_t mtimeMs = 0;
    uint32_t memoryLimitMb = 2048;
    float mix = 1.0f;
    std::shared_ptr<StageLease> stage; // DAW-E3d: sandboxed only, set by PluginSlots::add
    std::string hostGroup;             // DAW-E6b (protocol 19): "" = alone, else main's opaque group token (design section 16)
    int outputs = 1;                   // DAW-G2 (protocol 21): instrument slot only, stereo output buses to enable (1..8)
};

class PluginSlots
{
public:
    static constexpr int kMaxHosts = 16;
    static constexpr int kInstrumentSlot = -1; // DAW-E3b (protocol 14): the track's hosted instrument
    mmrt::Engine* rt = nullptr;

    // DAW-E3b: the source link of a graph track's hosted instrument (created on first use, kept for the service's life;
    // an instrumentPrepare source and the instrument slot meet here whatever order they come in).
    // MX-racksd: slots -2 .. -4 are the extra hosted instruments of an instrument rack (rack slot k = slot -1 - k); each has its own link.
    static constexpr int kRackSlotMin = -1 - (mmrack::kHostedLimit - 1);
    static bool isInstrument (int slot) noexcept { return slot < 0; }
    std::shared_ptr<mmsynth::PluginInstrumentLink> linkFor (const std::string& track, int slot = kInstrumentSlot)
    {
        auto& l = links[{ track, slot }];
        if (! l) l = std::make_shared<mmsynth::PluginInstrumentLink>();
        return l;
    }
    mmrt::Controller* ctl = nullptr;
    // DAW-G2: instrument track id -> the graph tracks playing its extra output buses (set by instrumentPrepare, cleared on
    // retire). Control thread only.
    std::map<std::string, std::vector<std::string>> outputLinks;
    std::wstring hostExe;
    std::wstring stageRoot; // DAW-E3d: canonical (lower-case) --plugin-stage-root; empty = sandboxed adds refused
    std::wstring hostSha;   // DAW-E3d: SHA-256 of hostExe, every staged copy must match it

    // Service shutdown: the device and null clock are stopped before this runs (members declared later die first).
    ~PluginSlots()
    {
        for (auto& e : slots) { if (rt != nullptr) unpublish (e, false); e.r->quit(); }
        for (auto& d : retiring) d.r->quit();
    }

    std::string add (const std::string& track, int slot, const PluginAddSpec& s, bool clockRunning, int rate, int frames)
    {
        if (locked) return "plugin slots are locked";
        if (ctl == nullptr || ctl->nodeOf (track) < 0) return "unknown track";
        remove (track, slot);
        if ((int) slots.size() >= kMaxHosts) return "too many hosted plugins (limit 16)";
        // DAW-E3d: a sandboxed slot runs from main's staged copy; the container gets read+execute on that folder only.
        std::wstring stage;
        if (! s.trusted)
        {
            std::string bad;
            stage = checkStage (stageRoot, s.path, bad);
            if (stage.empty()) return bad;
            if (! mmsb::isSha256Hex (hostSha)) return "plugin stage refused: no installed plugin host";
        }
        std::wstring why;
        HANDLE f = mmph::pinPluginBinary (s.path, s.size, s.mtimeMs, why);
        if (f == INVALID_HANDLE_VALUE) return "plugin file refused: " + juce::String (why.c_str()).toStdString();
        Entry e;
        e.spec = s;
        if (! s.trusted)
        {
            std::wstring err;
            PSID sid = mmsb::containerSid (s.container, err);
            const bool granted = sid != nullptr && mmsb::grantContainerReadExecute (stage, sid, err);
            if (sid != nullptr) FreeSid (sid);
            if (! granted) { CloseHandle (f); return "plugin stage refused: sandbox access could not be granted"; }
            e.spec.stage = std::make_shared<StageLease> (stage);
        }
        e.r = std::make_unique<mmph::SlotRunner> (track, slot, ++epochs, launchFor (e.spec), f);
        e.r->keep = e.spec.stage;
        if (! s.hostGroup.empty()) e.r->host.joinGroup (groupFor (e.spec)); // DAW-E6b: before the runner thread starts
        e.r->host.client.userBypass.store (s.bypass);
        e.r->host.client.mix.store (s.mix);
        e.state = "pending";
        slots.push_back (std::move (e));
        auto& n = slots.back();
        if (clockRunning) configure (n, rate, frames);
        else pendingEvents.push_back (n.r->snapshot ("pending"));
        return {};
    }

    bool remove (const std::string& track, int slot)
    {
        for (size_t i = 0; i < slots.size(); ++i)
            if (slots[i].r->track == track && slots[i].r->slot == slot)
            {
                retire (i);
                return true;
            }
        return false;
    }

    // Profile lock / logout: every slot removed, later adds refused until unlock() (main sends it after the next login).
    void removeAll (bool lock)
    {
        locked = lock;
        while (! slots.empty()) retire (slots.size() - 1);
        groups.clear(); // DAW-E6b: a group process is never reused across a lock / logout (members are gone with it)
    }
    void unlock() { locked = false; }
    uint32_t lastEpoch() const { return epochs; }

    std::string set (const std::string& track, int slot, std::optional<bool> bypass, std::optional<float> mix)
    {
        auto* e = find (track, slot);
        if (e == nullptr) return "no plugin in this slot";
        if (bypass)
        {
            e->r->host.client.userBypass.store (*bypass);
            if (! *bypass) e->r->host.client.forceBypass.store (false); // the user's "Re-enable" after a crash
        }
        if (mix) e->r->host.client.mix.store (*mix);
        pendingEvents.push_back (e->r->snapshot (e->state.c_str()));
        return {};
    }

    // DAW-E4a (protocol 15): state requests for the slot's CURRENT epoch only (a replaced slot never gets an old state).
    mmph::SlotRunner* stateRunner (const std::string& track, int slot, uint32_t epoch, std::string& e)
    {
        auto* s = find (track, slot);
        if (s == nullptr) { e = "no plugin in this slot"; return nullptr; }
        if (s->r->epoch != epoch) { e = "stale slot"; return nullptr; }
        return s->r.get();
    }
    std::vector<mmph::StateEvent> takeStateEvents()
    {
        std::vector<mmph::StateEvent> out;
        for (auto& e : slots) for (auto& ev : e.r->takeStateEvents()) out.push_back (std::move (ev));
        return out;
    }
    // DAW-E5a (protocol 16): editor events of the live slots (a removed slot's editor is closed by its runner before the
    // host is killed; main drops the entry when it removes the slot).
    std::vector<mmph::EditorEvent> takeEditorEvents()
    {
        std::vector<mmph::EditorEvent> out;
        for (auto& e : slots) for (auto& ev : e.r->takeEditorEvents()) out.push_back (std::move (ev));
        return out;
    }

    std::string kill (const std::string& track, int slot)
    {
        auto* e = find (track, slot);
        if (e == nullptr) return "no plugin in this slot";
        e->r->killHost();
        return {};
    }

    // DAW-E3a2 cp4 (design section 14, offline render): what a render session does with each slot at render start. A slot
    // the user bypassed, that is force-bypassed after a crash, or that does not run (refused / unavailable) renders dry,
    // the same as playback, and is listed in the reply's bypassedPlugins; every other slot gets its own lockstep host.
    struct RenderSlot { std::string track; int slot = 0; PluginAddSpec spec; float mix = 1.0f; bool bypassed = false; mmph::StateBuf state; };
    std::vector<RenderSlot> forRender() const
    {
        std::vector<RenderSlot> out;
        for (auto& e : slots)
        {
            // DAW-E4a: the render's own host starts with the live slot's last applied/read state (preview = export).
            RenderSlot s { e.r->track, e.r->slot, e.spec, e.r->host.client.mix.load(), false, e.r->lastGoodState() };
            s.bypassed = e.r->host.client.userBypass.load() || e.r->host.client.forceBypass.load() || e.state == "refused" || e.state == "unavailable";
            out.push_back (std::move (s));
        }
        return out;
    }

    // A render session's own runner for `s` (offline, lockstep, block kMaxBlock at the render's rate), started on its own
    // thread: the caller never waits for the host here. nullptr + `why` when the binary changed since the scan.
    std::shared_ptr<mmph::SlotRunner> renderRunner (const RenderSlot& s, int rate, std::string& why) const
    {
        std::wstring w;
        HANDLE f = mmph::pinPluginBinary (s.spec.path, s.spec.size, s.spec.mtimeMs, w);
        if (f == INVALID_HANDLE_VALUE) { why = "plugin file refused: " + juce::String (w.c_str()).toStdString(); return nullptr; }
        auto r = std::make_shared<mmph::SlotRunner> (s.track, s.slot, 0u, launchFor (s.spec), f);
        r->keep = s.spec.stage; // DAW-E3d: the stage outlives a slot removed during the render
        r->offline = true;
        r->seedState (s.state); // DAW-E4a: restored before the first rendered block; a failed restore fails the render
        r->host.client.mix.store (s.mix);
        mmph::HostConfig c; c.channels = 2; c.blockFrames = (uint32_t) mmph::kMaxBlock; c.slots = 4; c.rate = (uint32_t) rate;
        if (isInstrument (s.slot)) { c.instrument = true; c.maxMidi = (uint32_t) mmph::kMaxMidi; c.channels = 2u * (uint32_t) s.spec.outputs; } // DAW-E3b, DAW-G2
        r->reconfigure (c);
        return r;
    }

    std::vector<mmph::SlotEvent> status() const
    {
        std::vector<mmph::SlotEvent> out;
        for (auto& e : slots) { out.push_back (e.r->snapshot (e.state.c_str())); out.back().underruns = underrunsOf (e); }
        return out;
    }

    // A device or the null clock (re)starts with this rate and block size; called while no audio thread runs.
    void onClock (int rate, int frames)
    {
        for (auto& e : slots)
        {
            unpublish (e, false);
            if (e.rate != rate || e.frames != frames) configure (e, rate, frames);
            else if (e.r->readyNow()) publish (e);
        }
    }

    // After a successful setGraph: slots of tracks that left the graph are removed; a track on another engine node is
    // published there once the engine moved on by 2 blocks (never processed by two nodes in one block).
    void onGraph()
    {
        for (size_t i = slots.size(); i-- > 0;)
        {
            auto& e = slots[i];
            const int n = ctl->nodeOf (e.r->track);
            if (n < 0) { retire (i); continue; }
            if (e.node >= 0 && n != e.node) { unpublish (e, true); }
        }
    }

    // Control-thread tick: reaps retired runners, publishes ready ones, collects events (state changes; counters at most 1/s).
    // `xruns` = the device's xrun count now (0 on the null clock); DAW-E6-2 cp4 reports xruns since each slot became ready.
    std::vector<mmph::SlotEvent> tick (bool clockRunning, int64_t nowMs, uint64_t xruns = 0)
    {
        xrunsNow = xruns;
        const uint64_t blocks = rt->blocksRendered();
        for (size_t i = 0; i < retiring.size();)
        {
            if (retiring[i].r->finished() && (! clockRunning || blocks >= retiring[i].atBlock + 2)) retiring.erase (retiring.begin() + (std::ptrdiff_t) i);
            else ++i;
        }
        std::vector<mmph::SlotEvent> out;
        out.swap (pendingEvents);
        for (auto& e : slots)
        {
            for (auto& ev : e.r->takeEvents())
            {
                if ((ev.state == "ready" || ev.state == "restarted") && e.state != "ready") e.xrunBase = xruns; // cp4
                e.state = ev.state == "restarted" ? "ready" : ev.state;
                ev.underruns = underrunsOf (e);
                out.push_back (ev);
            }
            if (e.node < 0 && e.r->readyNow() && e.frames > 0 && (! clockRunning || blocks >= e.republishAt)) publish (e);
            const uint64_t late = e.r->host.client.counters.hostLate.load (std::memory_order_relaxed);
            const uint64_t bad = e.r->host.client.counters.sanitised.load (std::memory_order_relaxed);
            const uint32_t cpu = e.r->cpuNow(); // DAW-E6-2 cp3: CPU reports ride on the same 1/s counters event
            const uint32_t mem = e.r->memoryNow(); // cp4: memory and underruns too
            const uint64_t under = underrunsOf (e);
            if ((late != e.lastLate || bad != e.lastBad || cpu != e.lastCpu || mem != e.lastMem || under != e.lastUnder) && nowMs - e.lastCountersAt >= 1000)
            {
                e.lastLate = late; e.lastBad = bad; e.lastCpu = cpu; e.lastMem = mem; e.lastUnder = under; e.lastCountersAt = nowMs;
                auto ev = e.r->snapshot (e.state.c_str());
                ev.underruns = under;
                out.push_back (std::move (ev));
                e.r->resetCpuPeak();
            }
        }
        syncLatency();
        return out;
    }

    // MX5d: gain reduction (dB, <= 0) each hosted effect slot of `track` reports, indexed by slot and trimmed after the last slot
    // that reports one; NaN = that slot reports none. Empty = no slot of the track reports anything. Control thread.
    std::vector<float> gainReduction (const std::string& track) const
    {
        std::vector<float> out;
        for (const auto& e : slots)
        {
            if (e.node < 0 || e.r->track != track || e.r->slot < 0 || e.r->slot >= mmrt::Engine::kMaxPluginSlots) continue;
            const auto g = e.r->grDb();
            if (! g) continue;
            if ((int) out.size() <= e.r->slot) out.resize ((size_t) e.r->slot + 1, std::numeric_limits<float>::quiet_NaN());
            out[(size_t) e.r->slot] = *g;
        }
        return out;
    }

    // DAW-E6: per-track plugin latency (sum of the published slots) handed to the engine's PDC; the Controller re-plans only
    // when a track's value changed. Control thread.
    void syncLatency()
    {
        if (ctl == nullptr) return;
        std::map<std::string, int32_t> now;
        std::map<std::string, int32_t> rackMax; // MX-racksd: a rack's hosted instruments play in parallel: the track carries the largest
        for (auto& e : slots)
        {
            if (e.node < 0) continue;
            const int32_t v = e.r->latencyNow();
            if (e.r->slot < kInstrumentSlot) { auto& m = rackMax[e.r->track]; m = std::max (m, v); continue; }
            if (e.r->slot == kInstrumentSlot && (rackMax.count (e.r->track) || hasRackSlots (e.r->track))) { auto& m = rackMax[e.r->track]; m = std::max (m, v); continue; }
            now[e.r->track] += v;
            // DAW-G2: the tracks playing the instrument's extra output buses carry the instrument's latency too (a VST3
            // plugin reports one latency for all of its buses), so PDC lines every bus up with the others.
            if (e.r->slot == kInstrumentSlot)
                if (auto it = outputLinks.find (e.r->track); it != outputLinks.end())
                    for (const auto& t : it->second) now[t] += v;
        }
        for (const auto& [track, v] : rackMax) now[track] += v;
        for (auto& [track, v] : reported)
            if (now.find (track) == now.end()) ctl->setPluginLatency (track, 0);
        for (auto& [track, v] : now)
        {
            auto it = reported.find (track);
            if (it == reported.end() || it->second != v) ctl->setPluginLatency (track, v);
        }
        reported.swap (now);
    }

private:
    std::map<std::string, int32_t> reported; // DAW-E6: last per-track latency given to the Controller
    uint64_t xrunsNow = 0;                   // DAW-E6-2 cp4: device xruns at the last tick
    template <typename E> uint64_t underrunsOf (const E& e) const
    {
        return e.state == "ready" && xrunsNow > e.xrunBase ? xrunsNow - e.xrunBase : 0;
    }
    struct Entry
    {
        std::unique_ptr<mmph::SlotRunner> r;
        int node = -1, rate = 0, frames = 0;
        uint64_t republishAt = 0, lastLate = 0, lastBad = 0;
        uint32_t lastCpu = 0, lastMem = 0; // DAW-E6-2
        uint64_t xrunBase = 0, lastUnder = 0; // DAW-E6-2 cp4: device xruns when the slot became ready
        int64_t lastCountersAt = 0;
        std::string state;
        PluginAddSpec spec; // kept for a render session's own host (cp4)
    };
    mmph::HostLaunch launchFor (const PluginAddSpec& s) const
    {
        mmph::HostLaunch l;
        l.hostExe = hostExe; l.pluginPath = s.path; l.uid = s.uid.empty() ? L"-" : s.uid; l.sandboxed = ! s.trusted;
        l.containerName = s.container; l.memoryLimitMb = s.memoryLimitMb; l.uiLimits = true;
        if (s.stage) { l.hostExe = s.stage->dir + L"\\mm-plugin-host.exe"; l.expectedSha256 = hostSha; } // DAW-E3d: staged copy, hash-checked
        return l;
    }
    // DAW-E6b (design section 16): group host processes by main's token + the launch identity (sandbox flag, container,
    // memory limit, profile protection, host exe), so grouping never mixes containment. Control thread only; the pool keeps
    // weak references (a process lives while members hold it); at most kGroupMaxUnits members per process.
    std::map<std::wstring, std::vector<std::weak_ptr<mmph::HostProcess>>> groups;
    std::shared_ptr<mmph::HostProcess> groupFor (const PluginAddSpec& s)
    {
        const auto l = launchFor (s);
        const std::wstring key = juce::String (s.hostGroup).toWideCharPointer() + std::wstring (L"|") + (s.trusted ? L"t" : L"s:" + s.container)
            + L"|" + std::to_wstring (s.memoryLimitMb) + L"|" + (s.protectedProfile ? L"p" : L"u") + L"|" + l.hostExe;
        auto& list = groups[key];
        for (auto it = list.begin(); it != list.end();)
        {
            if (auto p = it->lock())
            {
                if (p.use_count() - 1 < (long) mmph::kGroupMaxUnits) return p; // -1: this temporary
                ++it;
            }
            else it = list.erase (it);
        }
        auto p = std::make_shared<mmph::HostProcess> (l);
        list.push_back (p);
        return p;
    }
    struct Retired { std::unique_ptr<mmph::SlotRunner> r; uint64_t atBlock = 0; };
    std::vector<Entry> slots;
    std::map<std::pair<std::string, int>, std::shared_ptr<mmsynth::PluginInstrumentLink>> links; // DAW-E3b, by graph track id + instrument slot
    std::vector<Retired> retiring;
    std::vector<mmph::SlotEvent> pendingEvents;
    uint32_t epochs = 0;
    bool locked = false;

    bool hasRackSlots (const std::string& track) const
    {
        for (const auto& e : slots) if (e.r->track == track && e.r->slot < kInstrumentSlot) return true;
        return false;
    }
    Entry* find (const std::string& track, int slot)
    {
        for (auto& e : slots) if (e.r->track == track && e.r->slot == slot) return &e;
        return nullptr;
    }
    void configure (Entry& e, int rate, int frames)
    {
        e.rate = rate; e.frames = frames;
        mmph::HostConfig c; c.channels = 2; c.blockFrames = (uint32_t) frames; c.slots = 4; c.rate = (uint32_t) rate;
        if (isInstrument (e.r->slot)) { c.instrument = true; c.maxMidi = (uint32_t) mmph::kMaxMidi; c.channels = 2u * (uint32_t) e.spec.outputs; } // DAW-E3b, DAW-G2
        e.r->reconfigure (c);
    }
    void publish (Entry& e)
    {
        const int n = ctl->nodeOf (e.r->track);
        if (n < 0) return;
        // DAW-E3b: an instrument slot is reached through the track's source link (read by PluginInstrumentSource at each
        // block start), never through the insert chain.
        if (isInstrument (e.r->slot)) linkFor (e.r->track, e.r->slot)->client.store (&e.r->host.client, std::memory_order_release);
        else rt->setPluginInsert (n, e.r->slot, &e.r->insert);
        e.node = n;
    }
    void unpublish (Entry& e, bool waitBlocks)
    {
        if (isInstrument (e.r->slot))
        {
            auto it = links.find ({ e.r->track, e.r->slot });
            mmph::HandoffClient* mine = &e.r->host.client;
            if (it != links.end()) it->second->client.compare_exchange_strong (mine, nullptr, std::memory_order_acq_rel);
        }
        else if (e.node >= 0 && rt->pluginInsert (e.node, e.r->slot) == &e.r->insert) rt->setPluginInsert (e.node, e.r->slot, nullptr);
        e.node = -1;
        e.republishAt = waitBlocks ? rt->blocksRendered() + 2 : 0;
    }
    void retire (size_t i)
    {
        auto& e = slots[i];
        unpublish (e, false);
        auto ev = e.r->snapshot ("removed");
        pendingEvents.push_back (ev);
        e.r->quit();
        retiring.push_back ({ std::move (e.r), rt->blocksRendered() });
        slots.erase (slots.begin() + (std::ptrdiff_t) i);
    }
};

juce::var slotEventJson (const mmph::SlotEvent& e)
{
    auto o = makeObject();
    put (o, "track", juce::String (e.track));
    put (o, "slot", e.slot);
    put (o, "epoch", (juce::int64) e.epoch);
    put (o, "state", juce::String (e.state));
    if (! e.reason.empty()) put (o, "reason", juce::String (e.reason));
    if (! e.detail.empty()) put (o, "detail", juce::String (e.detail)); // DAW-E3d: fixed token (launchDetail)
    put (o, "latency", e.latency);
    put (o, "crashes", (juce::int64) e.crashes);
    put (o, "restarts", (juce::int64) e.restarts);
    put (o, "hostLate", (juce::int64) e.hostLate);
    put (o, "sanitised", (juce::int64) e.sanitised);
    put (o, "forcedBypass", e.forcedBypass);
    // DAW-E6-2 cp3: fraction of the block budget (1 = the whole budget), 3 decimals; peak since the previous report
    put (o, "cpu", (double) e.cpuMilli / 1000.0);
    put (o, "peakCpu", (double) e.peakCpuMilli / 1000.0);
    put (o, "memoryMb", (juce::int64) e.memoryMb);   // cp4: host process private bytes
    put (o, "underruns", (juce::int64) e.underruns); // cp4: device xruns since the slot became ready (beside hostLate)
    if (e.shared) put (o, "shared", true);            // DAW-E6b (protocol 19): runs in a group host (memoryMb = the whole process)
    if (e.outputs > 0) put (o, "outputs", (int) e.outputs); // DAW-G2 (protocol 21): instrument output buses really enabled
    if (e.outputBuses > 0) put (o, "outputBuses", (int) e.outputBuses); // DAW-G2: output buses the instrument offers
    return o;
}

juce::var editorEventJson (const mmph::EditorEvent& e) // DAW-E5a (protocol 16): fixed names + numbers only
{
    auto o = makeObject();
    put (o, "track", juce::String (e.track));
    put (o, "slot", e.slot);
    put (o, "epoch", (juce::int64) e.epoch);
    put (o, "kind", juce::String (e.kind));
    put (o, "state", juce::String (e.state));
    if (! e.reason.empty()) put (o, "reason", juce::String (e.reason));
    if (e.kind == "bounds")
    {
        put (o, "x", e.rect.x); put (o, "y", e.rect.y); put (o, "w", e.rect.w); put (o, "h", e.rect.h);
        put (o, "resizable", e.resizable);
    }
    return o;
}

juce::var stateEventJson (const mmph::StateEvent& e) // DAW-E4a (protocol 15): fixed names only, never plugin text
{
    auto o = makeObject();
    put (o, "track", juce::String (e.track));
    put (o, "slot", e.slot);
    put (o, "epoch", (juce::int64) e.epoch);
    put (o, "op", juce::String (e.op));
    put (o, "result", juce::String (e.result));
    if ((e.op == "get" || e.op == "params") && e.result == "ready")
    {
        put (o, "bytes", (juce::int64) e.bytes);
        put (o, "crc32", juce::String::toHexString ((juce::int64) e.crc).paddedLeft ('0', 8));
    }
    return o;
}

// pluginSlotAdd path: absolute drive path, backslashes only, no quotes/control characters, no "." / ".." component, no
// UNC or device prefix, ends in .vst3 (or .clap when this service was built with the CLAP SDK, MM_CLAP), at most 1024
// characters. The service re-checks the file by handle (pinPluginBinary).
bool validPluginPath (const juce::String& p)
{
    if (p.length() < 8 || p.length() > 1024) return false;
    if (! (juce::CharacterFunctions::isLetter (p[0]) && p[1] == ':' && p[2] == '\\')) return false;
    for (int i = 0; i < p.length(); ++i)
    {
        const auto c = p[i];
        if (c < 0x20 || c == '"' || c == '/' || c == '*' || c == '?' || c == '<' || c == '>' || c == '|' || (c == ':' && i != 1)) return false;
    }
    juce::StringArray parts;
    parts.addTokens (p.substring (3), "\\", "");
    for (auto& s : parts) if (s.isEmpty() || s == "." || s == "..") return false;
#if MM_CLAP
    if (p.endsWithIgnoreCase (".clap")) return true;
#endif
    return p.endsWithIgnoreCase (".vst3");
}

struct Choice
{
    juce::String backend, outputId, inputId;
    int sampleRate = 0, bufferFrames = 0;
    int outputChannelStart = 0; // DAW-ASIO2c §4: first channel of the output pair (ASIO only; 0 elsewhere)
};

struct Request
{
    std::vector<std::string> liveTracks; // pdcLowLatency (protocol 41): graph track ids, unique, validId
    std::vector<juce::String> midiInputIds;
    juce::String midiDeviceId;
    uint64_t midiLeaseId = 0;
    std::vector<std::vector<uint8_t>> midiTestMessages;
    std::vector<mmmidi::SystemPacket> midiSystemPackets; // midiOutputSystem (protocol 26): MTC, dueNs on the host clock
    std::vector<mmmidi::Event> midiEvents;
    mmrepeat::Musical noteRepeat; // noteRepeatSet (R14xb)
    // DAW-D8c checkpoint 4 (test-hooks only): graph track id -> MIDI track number for instrumentPrepare.
    std::vector<std::pair<std::string, uint32_t>> instrumentTracks;
    std::vector<mmsynth::Parameters> instrumentVoices; // parallel to instrumentTracks (default voice when the wire entry has no `voice`)
    // DAW-D10 cp4d: parallel to instrumentTracks; a set entry makes that track a live sampler (zones carry clip HANDLES, resolved
    // against the ClipStore at prepare; never paths or bytes).
    struct WireSampler { int voices = 8; std::vector<std::pair<uint32_t, mmsynth::SamplerZoneSpec>> zones; };
    std::vector<std::optional<WireSampler>> instrumentSamplers;
    std::vector<bool> instrumentPlugins; // DAW-E3b: parallel to instrumentTracks; true = hosted plugin instrument (protocol 14)
    // DAW-G2 (protocol 21): parallel to instrumentTracks; plugin only: {linked graph track id, output bus 1..7}
    std::vector<std::vector<std::pair<std::string, int>>> instrumentOutputs;
    // MX-racksd: parallel to instrumentTracks; a set entry makes that track an instrument rack of `slots` hosted instruments
    // (rack slot k = plugin slot -1 - k) routed by `snap`. `rackSet` carries `track` (graph id) + `rackSnapshot`.
    struct WireRack { int slots = 0; mmrack::Snapshot snap; };
    std::vector<std::optional<WireRack>> instrumentRacks;
    mmrack::Snapshot rackSnapshot;
    bool offlineInstruments = false; // renderOffline carried `instruments` (tracks in instrumentTracks, score in midiEvents)
    juce::String type;
    int64_t id = 0;
    int version = 0;
    juce::String backend;
    bool flag = false;
    Choice choice;
    int loopbackDelay = -1;     // openNullDevice test hook (DAW-ASIO2c): simulated cable, -1 = none
    int roundTripInput = 1;     // measureRoundTrip: 1-based input channel to record (HW-SCARLETT-2d)
    int roundTripOutput = 1;    // measureRoundTrip: 1-based first output of the pair the impulse plays on (protocol 38)
    int64_t roundTripOffset = -1; // measureRoundTrip/measureSweep: -1 = measure now, else read the last recording from this frame
    double sweepStartHz = 20.0, sweepEndHz = 20000.0, sweepSeconds = 6.0, sweepLevel = 0.5, sweepTail = 3.0; // measureSweep (Hz, s, linear)
    // DAW-B3
    mmrt::GraphSpec graph;
    // DAW-E7c: one setAutomation part (lane `i` = index in the whole snapshot; a repeated index continues that lane)
    struct AutoWireLane { int i = 0; mmrt::AutomationSpec::Lane lane; };
    uint64_t autoGen = 0;
    int autoPart = 0, autoParts = 1;
    std::vector<AutoWireLane> autoLanes;
    int64_t atSample = -1;
    juce::String action;
    int64_t position = 0, loopStart = 0, loopEnd = 0;
    juce::String track;
    mmrt::ParamUpdate update;
    float gain = 1.0f;
    int sampleRate = 48000;
    int64_t frames = 0, blockSize = 0;
    // ARCH-1 (protocol v2)
    juce::String master;
    int hz = 0, bufferFrames = 256;
    int workers = 0; // DAW-MC2 setEngineWorkers (protocol 12)
    bool manual = false;
    // DAW-B7b (protocol v3)
    int64_t handle = 0, clipOffset = 0;
    int64_t headFrames = 0, streamBudgetBytes = 0; // protocol 42 streamClip / streamBudget
    // DAW-B8 (protocol v4)
    mmrt::OfflineSpec offline;
    // DAW-C2b (protocol v5)
    std::vector<mmrec::RecEngine::TrackConfig> recTracks;
    // R12b-resampling-b (protocol 39): per recording track its internal source ("" = device inputs, "@master", or a graph track
    // id) and the graph track to leave out of the mix while it records (a master print's own track; "" = none).
    std::vector<std::string> recSources, recSilence;
    int insertPos = 0;
    mmrt::InsertSpec insert;
    // DAW-E3a2 (protocol 13)
    int pluginSlot = 0;
    bool pluginAll = false;
    PluginAddSpec pluginAdd;
    std::optional<bool> pluginBypass;
    std::optional<float> pluginMix;
    // DAW-E4a (protocol 15)
    uint32_t pluginEpoch = 0, stateOffset = 0, stateTotal = 0, stateBytes = 0, stateCrc = 0;
    bool stateParams = false; // pluginStatePull / pluginStateRelease of the parameter list
    std::vector<uint8_t> stateData;
    // DAW-E5a (protocol 16)
    uint32_t editorOp = 0;
    mmph::EditorRect editorRect;
    std::u16string editorTitle;
    bool editorActivate = false;
    int64_t recTrack = 0;
    bool hasArmed = false, armed = false, hasRecGain = false, hasMonitor = false, monitorSoftware = false;
    float recGain = 1.0f;
    // recTrack recordSafe (bool) and recordOnSignal { enabled, thresholdDb -96..0 dBFS, preRollSamples 0..480000 }.
    bool hasRecordSafe = false, recordSafe = false, hasSignal = false, signalEnabled = false;
    double signalThresholdDb = -24.0;
    int64_t signalPreRoll = 0;
    int channels = 0;
    // DAW-C11: record window of recStart (timeline samples). Absent fields keep the defaults of RecEngine::Window.
    bool hasRecWindow = false, hasRecOrigin = false;
    mmrec::RecEngine::Window recWindow;
    // MX-2b (protocol 22): monitorSource / monitorCue / monitorSend / monitorTalkback. Absent optional fields keep the current value.
    int64_t monIndex = 0, monIndex2 = 0, monIn[2] = { -1, -1 }, monOut[2] = { -1, -1 }, monInput = -1, monExtra = 0;
    bool monHasInputs = false, monHasOutputs = false, monHasInput = false, monHasExtra = false;
    std::optional<mmmon::Mode> monMode;
    std::optional<bool> monArmed, monMute, monLimiter, monPost, monFollowPan, monLatch, monAutoDim, monMono; // monMono: monitorSection (MX-2g)
    std::optional<bool> monFbAutoMute, monFbClear; // monitorSection feedback guard: auto-mute setting, clear the latched trip (MX-2i cp2)
    std::optional<float> monGain, monPan, monMainLevel, monLevel, monCeilingDb, monDimDb;
    std::string monAction;
    std::optional<uint32_t> monCueMask;
    // monitorSpeakers (protocol 37): the active speaker set, all fields required (MonitorSpeakers.h checks the ranges again)
    int spkOuts[mmmon::kSpeakers] = { 0, 1, -1 };
    float spkTrims[mmmon::kSpeakers] = { 1.0f, 1.0f, 1.0f }, spkDelays[mmmon::kSpeakers] = { 0.0f, 0.0f, 0.0f }, spkXover = 80.0f;
    bool spkBass = false;
    // monitorCalibration (protocol 46): 2..32 speakers, optional test burst (MonitorCalibration.h checks the ranges again)
    int calCount = 0, calOuts[mmmon::kCalSpeakers] {}, calToneSpeaker = -1;
    float calTrims[mmmon::kCalSpeakers] {}, calDelays[mmmon::kCalSpeakers] {}, calToneDb = -30.0f, calToneSeconds = 1.0f;
    // ST6b ltcSet: absent fields keep the current setting
    std::optional<bool> ltcReader, ltcLeader, ltcLoopback;
    std::optional<int64_t> ltcReaderCh, ltcLeaderCh, ltcRate, ltcUserBits, ltcOffset;
    std::optional<float> ltcLevel;
};

bool parseMonitorRequest (juce::DynamicObject* obj, const juce::String& t, Request& out, juce::String& error); // MX-2b, below
bool parseLtcRequest (juce::DynamicObject* obj, const juce::String& t, Request& out, juce::String& error); // ST6b, below

const char* fieldsFor (const juce::String& t)
{
    if (t == "midiOutputSelect") return "ids";
    if (t == "midiOutputState" || t == "midiClock") return "";
    if (t == "midiOutputTestRead" || t == "midiOutputDisconnect") return "deviceId";
    if (t == "midiOutputTestHold") return "deviceId,on";
    if (t == "midiOutputSystem") return "deviceId,cancel,packets";
    if (t == "midiInputSelect") return "ids";
    if (t == "midiInputState") return "";
    if (t == "midiInputPull" || t == "midiSyncPull") return "deviceId";
    if (t == "midiSyncSet") return "deviceId,on";
    if (t == "midiRetroSet") return "deviceId,on"; // protocol 40 retrospective MIDI history
    if (t == "midiRetroRead") return "deviceId,since";
    if (t == "midiRetroClear") return "deviceId";
    if (t == "ltcSet") return "reader,readerChannel,leader,leaderChannel,rate,userBits,level,offsetFrames,loopback"; // ST6b
    if (t == "ltcPull") return "";
    if (t == "midiInputLease") return "deviceId";
    if (t == "midiInputAck") return "deviceId,leaseId";
    if (t == "midiInputInject") return "deviceId,messages";
    if (t == "midiInputCapture") return "deviceId,on";
    if (t == "midiInputDisconnect") return "deviceId";
    if (t == "midiBatch") return "events";
    if (t == "noteRepeatSet") return "enabled,track,rate,swing,gate,velocityFollow,fixedVelocity,bpm"; // R14xb
    if (t == "instrumentPrepare") return "tracks";
    if (t == "instrumentActivate" || t == "instrumentRetire" || t == "instrumentStatus") return "";
    if (t == "midiStatus" || t == "midiTestRead" || t == "midiDevices" || t == "midiCancel") return "";
    if (t == "hello") return "version";
    if (t == "listDevices") return "backend";
    if (t == "openDevice") return "backend,outputId,inputId,sampleRate,bufferFrames,outputChannelStart";
    if (t == "testTone") return "on";
    if (t == "debugUnplug") return "plugged";
    if (t == "setGraph") return "graph";
    if (t == "setAutomation") return "gen,part,parts,lanes";
    if (t == "transport") return "action,position,atSample,start,end,enabled";
    if (t == "setTrack") return "track,gain,pan,trim,mute,solo,tap";
    if (t == "setMaster") return "gain";
    if (t == "setInsert") return "track,pos,kind,bypass,mix,params,ir";
    if (t == "renderBlocks") return "sampleRate,frames,blockSize";
    if (t == "setClockMaster") return "master";
    if (t == "setTransportReports") return "hz";
    if (t == "openNullDevice") return "sampleRate,bufferFrames,manual,loopbackDelayFrames";
    if (t == "measureRoundTrip") return "offset,inputChannel,outputChannel"; // DAW-ASIO2c (protocol 10); outputChannel: 38
    if (t == "measureSweep") return "offset,inputChannel,startHz,endHz,seconds,level,tailSeconds"; // protocol 29
    if (t == "advanceNull") return "frames";
    if (t == "renderOffline") return "sampleRate,startSample,lengthSamples,format,bitDepth,dither,seed,events,instruments";
    if (t == "loadClip") return "handle,sampleRate,frames";
    if (t == "endClip") return "handle,frames";
    if (t == "unloadClip") return "handle";
    if (t == "streamClip") return "handle,sampleRate,frames,headFrames";
    if (t == "streamBudget") return "bytes";
    if (t == "rackSet") return "track,snapshot"; // MX-racksd
    if (t == "dropClipRange") return "handle,offset,frames";
    if (t == "renderPull" || t == "captureStart") return "frames";
    if (t == "renderCancel" || t == "captureRead") return "";
    if (t == "bounceArm") return "startSample,lengthSamples";
    if (t == "bounceRead") return "frames";
    if (t == "recConfigure") return "tracks";
    if (t == "recTrack") return "track,armed,gain,monitor,recordSafe,recordOnSignal";
    if (t == "setNullInput") return "channels";
    if (t == "recSinkRead") return "track";
    if (t == "recPull") return "track,frames";
    if (t == "tunerTap") return "on";
    if (t == "loudnessTap") return "on"; // DAW-GAP-MT1 (protocol 11)
    if (t == "loudnessRead" || t == "loudnessReset") return "";
    if (t == "setEngineWorkers") return "workers"; // DAW-MC2 (protocol 12)
    // DAW-E3a2 (protocol 13)
    if (t == "pluginSlotAdd") return "track,slot,path,uid,trusted,container,memoryLimitMb,protectedProfile,size,mtimeMs,bypass,mix,hostGroup,outputs";
    if (t == "pluginSlotRemove") return "track,slot,all";
    if (t == "pluginSlotSet") return "track,slot,bypass,mix";
    if (t == "pluginSlotStatus" || t == "pluginSlotUnlock") return "";
    if (t == "pluginSlotKill") return "track,slot";
    // DAW-E4a (protocol 15)
    if (t == "pluginStatePut") return "track,slot,epoch,offset,total,data";
    if (t == "pluginStateApply") return "track,slot,epoch,bytes,crc32";
    if (t == "pluginStateGet" || t == "pluginStateParams") return "track,slot,epoch";
    if (t == "pluginStateRelease") return "track,slot,epoch,params";
    if (t == "pluginStatePull") return "track,slot,epoch,offset,params";
    if (t == "pluginEditor") return "track,slot,epoch,op,x,y,w,h,title,activate"; // DAW-E5a (protocol 16)
    if (t == "tunerRead") return "frames";
    if (t == "recStart") return "origin,punchIn,punchOut,loopStart,loopEnd";
    if (t == "recStop" || t == "recStatus") return "";
    if (t == "getLatency" || t == "getTransportState" || t == "getSecurity") return "";
    if (t == "getPdc" || t == "getPerf") return ""; // DAW-E6 (protocol 17), DAW-E6c (18)
    if (t == "pdcLowLatency") return "on,tracks"; // R12b low-latency record mode (protocol 41)
    // MX-2b (protocol 22)
    if (t == "monitorSource") return "source,inL,inR,mode,armed,gain,pan,mainLevel,extraFrames";
    if (t == "monitorCue") return "cue,outL,outR,level,mute,limiter,ceilingDb";
    if (t == "monitorSend") return "cue,source,level,post,mute,followPan,pan";
    if (t == "monitorTalkback") return "action,input,level,latch,autoDim,dimDb,cues";
    if (t == "monitorSection") return "gain,mono,autoMute,clearFeedback"; // MX-2g: speaker gain (trim x dim, 0 = mute) + mono check, resolved by src/shared/monitorSection.ts
    if (t == "monitorStatus") return "";
    if (t == "monitorCalibration") return "outs,trims,delays,tone"; // protocol 46, src/shared/monitorProtocol.ts
    if (t == "monitorSpeakers") return "outs,trims,delays,bass,crossoverHz"; // protocol 37, src/shared/monitorSpeakers.ts speakerWire
    if (t == "ping" || t == "getState" || t == "shutdown" || t == "selfTest" || t == "listBackends" || t == "closeDevice" || t == "getDeviceState" || t == "getEngineState") return "";
    if (t == "deviceControlPanel") return ""; // DAW-ASIO2 (protocol 9)
    return nullptr;
}

bool listedRate (const juce::var& v, int& out)
{
    int64_t i = 0;
    if (! intIn (v, 8000, 192000, i) || std::find (std::begin (kSampleRates), std::end (kSampleRates), (int) i) == std::end (kSampleRates)) return false;
    out = (int) i;
    return true;
}

// DAW-D9 checkpoint 4: optional per-track synth voice. All ten fields are required when `voice` is present (no partial
// objects), every one range-checked here; PolySynth::prepare re-checks and also applies the sample-rate cutoff limit.
bool parseWireVoice (const juce::var& v, mmsynth::Parameters& out)
{
    auto* o = v.getDynamicObject();
    if (o == nullptr || ! onlyFields (o, "attack,decay,sustain,release,filter,cutoff,q,lfoHz,lfoDepth,gain")) return false;
    double a = 0, d = 0, s = 0, r = 0, cutoff = 0, q = 0, hz = 0, depth = 0, gain = 0;
    const auto filter = o->getProperty ("filter");
    if (! filter.isBool()) return false;
    if (! numIn (o->getProperty ("attack"), 0, 10, a) || ! numIn (o->getProperty ("decay"), 0, 10, d) || ! numIn (o->getProperty ("sustain"), 0, 1, s)
        || ! numIn (o->getProperty ("release"), 0, 10, r) || ! numIn (o->getProperty ("cutoff"), 20, 192000.0 * 0.45, cutoff) || ! numIn (o->getProperty ("q"), 0.1, 1, q)
        || ! numIn (o->getProperty ("lfoHz"), 0, 20, hz) || ! numIn (o->getProperty ("lfoDepth"), 0, 1, depth) || ! numIn (o->getProperty ("gain"), 0, 0.25, gain)) return false;
    out.attack = (float) a; out.decay = (float) d; out.sustain = (float) s; out.release = (float) r; out.filter = (bool) filter;
    out.cutoff = cutoff; out.q = q; out.lfoHz = hz; out.lfoDepth = (float) depth; out.gain = (float) gain;
    return true;
}

// MX-racksd: a rack snapshot (src/shared/music/rack.ts RackSnapshot): { voiceCap, policy, layers: [{ slot, keyLo, keyHi, keyFade,
// velLo, velHi, velFade, gain, passThrough }] }. Every field range-checked, unknown fields refused. `hosted` = the rack's hosted
// instrument count: a running layer must name one of them (the control plane marks the rest passThrough).
bool parseRackSnapshot (const juce::var& v, int hosted, mmrack::Snapshot& out)
{
    auto* o = v.getDynamicObject();
    if (o == nullptr || ! onlyFields (o, "voiceCap,policy,layers")) return false;
    int64_t i = 0;
    if (! intIn (o->getProperty ("voiceCap"), 1, mmrack::kMaxVoices, i)) return false;
    mmrack::Snapshot s;
    s.voiceCap = (int) i;
    const auto p = o->getProperty ("policy");
    if (! p.isString() || (p.toString() != "dropOldest" && p.toString() != "dropNewest")) return false;
    s.policy = p.toString() == "dropNewest" ? mmrack::Policy::DropNewest : mmrack::Policy::DropOldest;
    const auto layers = o->getProperty ("layers");
    if (! layers.isArray() || layers.size() > mmrack::kMaxLayers) return false;
    for (int n = 0; n < layers.size(); ++n)
    {
        auto* l = layers[n].getDynamicObject();
        if (l == nullptr || ! onlyFields (l, "slot,keyLo,keyHi,keyFade,velLo,velHi,velFade,gain,passThrough")) return false;
        mmrack::Layer& d = s.layers[(size_t) n];
        int64_t slot = 0, klo = 0, khi = 0, kf = 0, vlo = 0, vhi = 0, vf = 0;
        double g = 0;
        if (! intIn (l->getProperty ("slot"), -1, 1023, slot) || ! intIn (l->getProperty ("keyLo"), 0, 127, klo) || ! intIn (l->getProperty ("keyHi"), 0, 127, khi)
            || ! intIn (l->getProperty ("keyFade"), 0, 127, kf) || ! intIn (l->getProperty ("velLo"), 0, 127, vlo) || ! intIn (l->getProperty ("velHi"), 0, 127, vhi)
            || ! intIn (l->getProperty ("velFade"), 0, 127, vf) || ! numIn (l->getProperty ("gain"), 0.0, 16.0, g) || ! l->getProperty ("passThrough").isBool()) return false;
        if (klo > khi || vlo > vhi) return false;
        d.slot = (int) slot; d.keyLo = (int) klo; d.keyHi = (int) khi; d.keyFade = (int) kf;
        d.velLo = (int) vlo; d.velHi = (int) vhi; d.velFade = (int) vf; d.gain = (float) g;
        d.passThrough = (bool) l->getProperty ("passThrough");
        if (! d.passThrough && (d.slot < 0 || d.slot >= hosted)) return false;
    }
    s.layerCount = layers.size();
    out = s;
    return true;
}
bool parseWireRack (const juce::var& v, Request::WireRack& out)
{
    auto* o = v.getDynamicObject();
    if (o == nullptr || ! onlyFields (o, "slots,snapshot")) return false;
    int64_t i = 0;
    if (! intIn (o->getProperty ("slots"), 1, mmrack::kHostedLimit, i)) return false;
    out.slots = (int) i;
    return parseRackSnapshot (o->getProperty ("snapshot"), out.slots, out.snap);
}

// DAW-D10 cp4d: optional per-track sampler. { voices?, zones: [{ clip, lowNote?, highNote?, lowVel?, highVel?, rrIndex?, rootNote?,
// tuneCents?, startOffset?, gain?, attack?, decay?, sustain?, release? }] }. Every field range-checked; unknown fields refused.
bool parseWireSampler (const juce::var& v, Request::WireSampler& out)
{
    auto* o = v.getDynamicObject();
    if (o == nullptr || ! onlyFields (o, "voices,zones")) return false;
    int64_t i = 0;
    if (o->hasProperty ("voices")) { if (! intIn (o->getProperty ("voices"), 1, mmsampler::kMaxVoices, i)) return false; out.voices = (int) i; }
    const auto zones = o->getProperty ("zones");
    if (! zones.isArray() || zones.size() < 1 || zones.size() > (int) mmsynth::kSamplerMaxZones) return false;
    for (int n = 0; n < zones.size(); ++n)
    {
        auto* z = zones[n].getDynamicObject();
        if (z == nullptr || ! onlyFields (z, "clip,lowNote,highNote,lowVel,highVel,rrIndex,rootNote,tuneCents,startOffset,gain,attack,decay,sustain,release")) return false;
        mmsynth::SamplerZoneSpec s;
        s.params.sampleRate = std::nan (""); // clips are decoded at the engine rate
        int64_t clip = 0;
        if (! intIn (z->getProperty ("clip"), 1, 0xffffffffLL, clip)) return false;
        auto optInt = [&] (const char* name, int64_t lo, int64_t hi, int& dest) {
            if (! z->hasProperty (name)) return true;
            if (! intIn (z->getProperty (name), lo, hi, i)) return false;
            dest = (int) i; return true;
        };
        auto optNum = [&] (const char* name, double lo, double hi, double& dest) {
            if (! z->hasProperty (name)) return true;
            double d = 0;
            if (! numIn (z->getProperty (name), lo, hi, d)) return false;
            dest = d; return true;
        };
        double start = 0;
        if (! optInt ("lowNote", 0, 127, s.lowNote) || ! optInt ("highNote", 0, 127, s.highNote) || ! optInt ("lowVel", 1, 127, s.lowVel)
            || ! optInt ("highVel", 1, 127, s.highVel) || ! optInt ("rrIndex", 0, 1023, s.rrIndex) || ! optInt ("rootNote", 0, 127, s.params.rootNote)
            || s.lowNote > s.highNote || s.lowVel > s.highVel) return false;
        if (! optNum ("tuneCents", -mmsampler::kMaxCents, mmsampler::kMaxCents, s.params.tuneCents) || ! optNum ("startOffset", 0, 2147483648.0, start)
            || ! optNum ("gain", 0, 4, s.params.gain) || ! optNum ("attack", 0, mmsampler::kMaxSeconds, s.params.attack)
            || ! optNum ("decay", 0, mmsampler::kMaxSeconds, s.params.decay) || ! optNum ("sustain", 0, 1, s.params.sustain)
            || ! optNum ("release", 0, mmsampler::kMaxSeconds, s.params.release)) return false;
        s.params.startOffset = (int64_t) std::floor (start);
        out.zones.emplace_back ((uint32_t) clip, std::move (s));
    }
    return true;
}

// Wire MIDI events (midiBatch and the offline instrument score share this): sorted by sample, every field range-checked.
bool parseWireMidiEvents (const juce::var& list, std::vector<mmmidi::Event>& dest, const char* message, juce::String& error)
{
    int64_t i = 0;
    int64_t previous = -1;
    const juce::StringArray kinds { "noteOff", "noteOn", "cc", "pitchBend", "channelPressure", "polyPressure", "program", "allNotesOff" };
    for (int n = 0; n < list.size(); ++n)
    {
        auto* e = list[n].getDynamicObject();
        if (e == nullptr || ! onlyFields (e, "sample,track,eventId,kind,channel,number,value")) { error = message; return false; }
        mmmidi::Event event;
        const auto kind = e->getProperty ("kind");
        const int kindIndex = kind.isString() ? kinds.indexOf (kind.toString()) : -1;
        if (kindIndex < 0 || ! intIn (e->getProperty ("sample"), 0, mmmidi::kMaxSample, event.sample) || event.sample < previous) { error = message; return false; }
        event.kind = (mmmidi::Kind) kindIndex;
        if (! intIn (e->getProperty ("track"), 1, 0xffffffffLL, i)) { error = message; return false; } event.track = (uint32_t) i;
        if (! intIn (e->getProperty ("eventId"), 0, 0xffffffffLL, i)) { error = message; return false; } event.id = (uint32_t) i;
        if (! intIn (e->getProperty ("channel"), 0, 15, i)) { error = message; return false; } event.channel = (uint8_t) i;
        if (! intIn (e->getProperty ("number"), 0, 127, i)) { error = message; return false; } event.number = (uint8_t) i;
        if (! intIn (e->getProperty ("value"), 0, kindIndex == 3 ? 16383 : 127, i)) { error = message; return false; } event.value = (uint16_t) i;
        previous = event.sample;
        dest.push_back (event);
    }
    return true;
}

// Offline render request (shape fixed by ARCH-1, implemented by DAW-B8): same rules as validateOfflineSpec() in audioProtocol.ts.
bool validateOfflineSpec (juce::DynamicObject* obj, Request& out, juce::String& error)
{
    int64_t i = 0;
    int rate = 0;
    if (! listedRate (obj->getProperty ("sampleRate"), rate)) { error = "unsupported sample rate"; return false; }
    out.offline.sampleRate = rate;
    if (! intIn (obj->getProperty ("startSample"), 0, mmrt::kMaxSample, out.offline.start) || ! intIn (obj->getProperty ("lengthSamples"), 1, mmrt::kMaxSample, out.offline.length)) { error = "render range out of range"; return false; }
    if (obj->getProperty ("format").toString() != "wav" || ! obj->getProperty ("format").isString()) { error = "unsupported format"; return false; }
    int64_t depth = 0;
    if (! intIn (obj->getProperty ("bitDepth"), 16, 32, depth) || (depth != 16 && depth != 24 && depth != 32)) { error = "unsupported bit depth"; return false; }
    const auto dither = obj->getProperty ("dither");
    if (! dither.isString() || (dither.toString() != "none" && dither.toString() != "tpdf")) { error = "unsupported dither"; return false; }
    if (dither.toString() == "tpdf" && depth == 32) { error = "dither does not apply to 32-bit float"; return false; }
    if (! intIn (obj->getProperty ("seed"), 0, 4294967295.0, i)) { error = "seed must be a uint32"; return false; }
    out.offline.bitDepth = (int) depth;
    out.offline.tpdf = dither.toString() == "tpdf";
    out.offline.seed = (uint32_t) i;
    if (obj->hasProperty ("instruments"))
    {
        // DAW-D8c checkpoint 6b (test hooks only, checked at the handler): { tracks: [{id, track}], score: [wire MIDI events] },
        // score times are output samples relative to the render start. Never combined with the mix-migration `events` form.
        auto* ins = obj->getProperty ("instruments").getDynamicObject();
        if (ins == nullptr || ! onlyFields (ins, "tracks,score") || obj->hasProperty ("events")) { error = "invalid instruments"; return false; }
        const auto list = ins->getProperty ("tracks");
        const auto score = ins->getProperty ("score");
        if (! list.isArray() || list.size() < 1 || list.size() > (int) mmsynth::kHostMaxSources || ! score.isArray() || score.size() > 4096) { error = "invalid instruments"; return false; }
        std::set<std::string> ids;
        std::set<uint32_t> numbers;
        for (int n = 0; n < list.size(); ++n)
        {
            auto* e = list[n].getDynamicObject();
            if (e == nullptr || ! onlyFields (e, "id,track,voice,sampler,plugin,outputs,rack") || ! validId (e->getProperty ("id")) || ! intIn (e->getProperty ("track"), 1, 0xffffffffLL, i))
            { error = "invalid instruments"; return false; }
            std::vector<std::pair<std::string, int>> outs; // DAW-G2
            if (e->hasProperty ("outputs") && (! e->hasProperty ("plugin") || ! parseInstrumentOutputs (e->getProperty ("outputs"), e->getProperty ("id").toString().toStdString(), outs)))
            { error = "invalid instrument outputs"; return false; }
            out.instrumentOutputs.push_back (std::move (outs));
            mmsynth::Parameters voice;
            if (e->hasProperty ("voice") && e->hasProperty ("sampler")) { error = "an instrument track is a synth or a sampler, not both"; return false; }
            // DAW-E3b (protocol 14): `plugin: true` = the track's hosted plugin instrument (its instrument slot, slot -1)
            const bool plugin = e->hasProperty ("plugin");
            if (plugin && (! e->getProperty ("plugin").isBool() || ! (bool) e->getProperty ("plugin") || e->hasProperty ("voice") || e->hasProperty ("sampler")))
            { error = "an instrument track is a synth, a sampler or a plugin"; return false; }
            if (e->hasProperty ("voice") && ! parseWireVoice (e->getProperty ("voice"), voice)) { error = "invalid instrument voice"; return false; }
            std::optional<Request::WireSampler> sampler;
            if (e->hasProperty ("sampler")) { Request::WireSampler ws; if (! parseWireSampler (e->getProperty ("sampler"), ws)) { error = "invalid instrument sampler"; return false; } sampler = std::move (ws); }
            std::optional<Request::WireRack> rack; // MX-racksd: a rack is its own source kind (hosted instruments in slots -1 .. -4)
            if (e->hasProperty ("rack"))
            {
                Request::WireRack wr;
                if (plugin || sampler || e->hasProperty ("voice") || e->hasProperty ("outputs")) { error = "an instrument track is a synth, a sampler, a plugin or a rack"; return false; }
                if (! parseWireRack (e->getProperty ("rack"), wr)) { error = "invalid instrument rack"; return false; }
                rack = std::move (wr);
            }
            if (! ids.insert (e->getProperty ("id").toString().toStdString()).second || ! numbers.insert ((uint32_t) i).second) { error = "duplicate instrument track"; return false; }
            out.instrumentTracks.emplace_back (e->getProperty ("id").toString().toStdString(), (uint32_t) i);
            out.instrumentVoices.push_back (voice);
            out.instrumentSamplers.push_back (std::move (sampler));
            out.instrumentPlugins.push_back (plugin);
            out.instrumentRacks.push_back (std::move (rack));
        }
        if (! parseWireMidiEvents (score, out.midiEvents, "invalid instruments", error)) return false;
        out.offlineInstruments = true;
        return true;
    }
    if (! obj->hasProperty ("events")) return true;
    const auto ev = obj->getProperty ("events");
    if (! ev.isArray() || ev.size() > 256) { error = "too many events"; return false; }
    for (int k = 0; k < ev.size(); ++k)
    {
        auto* e = ev[k].getDynamicObject();
        if (e == nullptr || ! onlyFields (e, "channel,source,atSample,inSample,lengthSamples,loopSamples,gain,fades,rate")) { error = "bad event"; return false; }
        if (! validId (e->getProperty ("channel")) || ! validId (e->getProperty ("source"))) { error = "bad event id"; return false; }
        if (! intIn (e->getProperty ("atSample"), 0, mmrt::kMaxSample, i) || ! intIn (e->getProperty ("inSample"), 0, mmrt::kMaxSample, i) || ! intIn (e->getProperty ("lengthSamples"), 1, mmrt::kMaxSample, i))
        { error = "event position out of range"; return false; }
        if (e->hasProperty ("loopSamples") && ! intIn (e->getProperty ("loopSamples"), 1, mmrt::kMaxSample, i)) { error = "bad loop length"; return false; }
        double d = 0;
        if (! numIn (e->getProperty ("gain"), 0.0, mmrt::kMaxGain, d)) { error = "event gain out of range"; return false; }
        if (e->hasProperty ("rate") && ! numIn (e->getProperty ("rate"), 0.25, 4.0, d)) { error = "event rate out of range"; return false; }
        if (e->hasProperty ("fades"))
        {
            const auto f = e->getProperty ("fades");
            if (! f.isArray() || f.size() > 4) { error = "too many fades"; return false; }
            for (int j = 0; j < f.size(); ++j)
            {
                auto* fo = f[j].getDynamicObject();
                const auto ft = fo != nullptr ? fo->getProperty ("type") : juce::var();
                if (fo == nullptr || ! onlyFields (fo, "type,startSample,lengthSamples") || ! ft.isString() || (ft.toString() != "in" && ft.toString() != "out")
                    || ! intIn (fo->getProperty ("startSample"), 0, mmrt::kMaxSample, i) || ! intIn (fo->getProperty ("lengthSamples"), 1, mmrt::kMaxSample, i))
                { error = "bad fade"; return false; }
            }
        }
    }
    return true;
}

bool parsedHasEvents (const juce::var& v)
{
    auto* o = v.getDynamicObject();
    return o != nullptr && o->hasProperty ("events");
}

// DAW-B3 requests: every value is range-checked here, before anything reaches the command queue.
bool validateEngineRequest (juce::DynamicObject* obj, const juce::String& t, Request& out, juce::String& error)
{
    int64_t i = 0;
    double d = 0;
    if (t == "pdcLowLatency")
    {
        // on: bool; tracks: 0..256 unique graph track ids (the live = armed / monitored ones; ids not in the graph are ignored).
        const auto ids = obj->getProperty ("tracks");
        if (! obj->getProperty ("on").isBool() || ! ids.isArray() || ids.size() > 256) { error = "invalid low-latency request"; return false; }
        out.flag = (bool) obj->getProperty ("on");
        std::set<juce::String> unique;
        for (int n = 0; n < ids.size(); ++n)
        {
            if (! validId (ids[n]) || ! unique.insert (ids[n].toString()).second) { error = "invalid low-latency request"; return false; }
            out.liveTracks.push_back (ids[n].toString().toStdString());
        }
        return true;
    }
    if (t == "midiInputSelect" || t == "midiOutputSelect")
    {
        const auto ids = obj->getProperty ("ids");
        if (! ids.isArray() || ids.size() > 4096) { error = "invalid MIDI input selection"; return false; }
        std::set<juce::String> unique;
        for (int n = 0; n < ids.size(); ++n)
        {
            const auto id = ids[n];
            if (! id.isString() || id.toString().isEmpty() || id.toString().length() > 1024 || ! unique.insert (id.toString()).second) { error = "invalid MIDI input selection"; return false; }
            for (auto c : id.toString()) if (c < 32 || c == 127) { error = "invalid MIDI input selection"; return false; }
            out.midiInputIds.push_back (id.toString());
        }
        return true;
    }
    if (t == "midiInputPull" || t == "midiInputLease" || t == "midiInputAck" || t == "midiInputInject" || t == "midiInputCapture" || t == "midiInputDisconnect" || t == "midiOutputTestRead" || t == "midiOutputDisconnect" || t == "midiOutputTestHold" || t == "midiSyncSet" || t == "midiSyncPull" || t == "midiOutputSystem"
        || t == "midiRetroSet" || t == "midiRetroRead" || t == "midiRetroClear")
    {
        const auto id = obj->getProperty ("deviceId");
        if (! id.isString() || id.toString().isEmpty() || id.toString().length() > 1024) { error = "invalid MIDI device id"; return false; }
        for (auto c : id.toString()) if (c < 32 || c == 127) { error = "invalid MIDI device id"; return false; }
        out.midiDeviceId = id.toString();
        if (t == "midiInputAck") { if (! intIn (obj->getProperty ("leaseId"), 1, int64_t (1) << 40, i)) { error = "invalid MIDI input acknowledgement"; return false; } out.midiLeaseId = (uint64_t) i; return true; }
        if (t == "midiInputPull" || t == "midiInputLease" || t == "midiInputDisconnect" || t == "midiOutputTestRead" || t == "midiOutputDisconnect" || t == "midiSyncPull" || t == "midiRetroClear") return true;
        if (t == "midiRetroRead") { if (! intIn (obj->getProperty ("since"), 0, int64_t (1) << 53, i)) { error = "invalid MIDI history position"; return false; } out.midiLeaseId = (uint64_t) i; return true; }
        if (t == "midiInputCapture" || t == "midiOutputTestHold" || t == "midiSyncSet" || t == "midiRetroSet") { if (! obj->getProperty ("on").isBool()) { error = "invalid MIDI capture request"; return false; } out.flag = (bool) obj->getProperty ("on"); return true; }
        if (t == "midiOutputSystem")
        {
            // Same rules as the TS validateMidiOutputSystem: cancel flag, 0..64 packets, MTC bytes only, dueNs 0..2^53 ns.
            const auto list = obj->getProperty ("packets");
            if (! obj->getProperty ("cancel").isBool() || ! list.isArray() || list.size() > 64) { error = "invalid MIDI system messages"; return false; }
            out.flag = (bool) obj->getProperty ("cancel");
            for (int n = 0; n < list.size(); ++n)
            {
                auto* p = list[n].getDynamicObject();
                if (p == nullptr || p->getProperties().size() != 2) { error = "invalid MIDI system messages"; return false; }
                const auto bytes = p->getProperty ("bytes");
                if (! bytes.isArray() || (bytes.size() != 1 && bytes.size() != 2 && bytes.size() != 3 && bytes.size() != 10) || ! intIn (p->getProperty ("dueNs"), 0, int64_t (1) << 53, i)) { error = "invalid MIDI system messages"; return false; }
                mmmidi::SystemPacket packet; packet.dueNs = i; packet.size = (uint8_t) bytes.size();
                for (int k = 0; k < bytes.size(); ++k) { int64_t b = 0; if (! intIn (bytes[k], 0, 255, b)) { error = "invalid MIDI system messages"; return false; } packet.bytes[(size_t) k] = (uint8_t) b; }
                if (! mmmidi::validMtcSystemMessage (packet.bytes.data(), packet.size)) { error = "invalid MIDI system messages"; return false; }
                out.midiSystemPackets.push_back (packet);
            }
            return true;
        }
        const auto messages = obj->getProperty ("messages");
        if (! messages.isArray() || messages.size() > 128) { error = "invalid MIDI test input"; return false; }
        for (int n = 0; n < messages.size(); ++n)
        {
            const auto bytes = messages[n];
            if (! bytes.isArray() || bytes.size() < 1 || bytes.size() > 4) { error = "invalid MIDI test input"; return false; }
            std::vector<uint8_t> message;
            for (int k = 0; k < bytes.size(); ++k) { if (! intIn (bytes[k], 0, 255, i)) { error = "invalid MIDI test input"; return false; } message.push_back ((uint8_t) i); }
            out.midiTestMessages.push_back (std::move (message));
        }
        return true;
    }
    if (t == "midiBatch")
    {
        const auto list = obj->getProperty ("events");
        if (! list.isArray() || list.size() < 1 || list.size() > 128) { error = "invalid MIDI batch"; return false; }
        return parseWireMidiEvents (list, out.midiEvents, "invalid MIDI batch", error);
    }
    if (t == "rackSet")
    {
        // MX-racksd: { track: graph id of a rack instrument track, snapshot } (compileRackSnapshot output); the handler checks the
        // layers against the live rack's hosted count.
        if (! validId (obj->getProperty ("track"))) { error = "bad track id"; return false; }
        out.track = obj->getProperty ("track").toString();
        if (! parseRackSnapshot (obj->getProperty ("snapshot"), mmrack::kHostedLimit, out.rackSnapshot)) { error = "invalid rack snapshot"; return false; }
        return true;
    }
    if (t == "noteRepeatSet")
    {
        // R14xb: every field required; ranges = sanitizeNoteRepeat() in src/shared/music/noteRepeat.ts. rate is a NOTE_REPEAT_RATES
        // label, swing 0..100 %, gate 1..100 %, fixedVelocity 1..127, bpm 1..999, track = wire instrument track (0 only when off).
        auto& m = out.noteRepeat;
        int64_t i = 0; double d = 0;
        const auto rate = obj->getProperty ("rate");
        m.rate = -1;
        for (int k = 0; k < mmrepeat::kRateCount; ++k) if (rate.isString() && rate.toString() == mmrepeat::kRates[k]) m.rate = k;
        if (! obj->getProperty ("enabled").isBool() || ! obj->getProperty ("velocityFollow").isBool() || m.rate < 0) { error = "invalid note repeat settings"; return false; }
        m.enabled = (bool) obj->getProperty ("enabled"); m.velocityFollow = (bool) obj->getProperty ("velocityFollow");
        if (! intIn (obj->getProperty ("track"), 0, 0xffffffffLL, i)) { error = "invalid note repeat track"; return false; } m.track = (uint32_t) i;
        if (! intIn (obj->getProperty ("swing"), 0, 100, i)) { error = "note repeat swing must be 0..100"; return false; } m.swing = (int) i;
        if (! intIn (obj->getProperty ("gate"), 1, 100, i)) { error = "note repeat gate must be 1..100"; return false; } m.gate = (int) i;
        if (! intIn (obj->getProperty ("fixedVelocity"), 1, 127, i)) { error = "note repeat fixed velocity must be 1..127"; return false; } m.fixedVelocity = (int) i;
        if (! numIn (obj->getProperty ("bpm"), mmrepeat::kMinBpm, mmrepeat::kMaxBpm, d)) { error = "note repeat tempo must be 1..999 bpm"; return false; } m.bpm = d;
        if (! mmrepeat::valid (m)) { error = "note repeat needs an instrument track when enabled"; return false; }
        return true;
    }
    if (t == "instrumentActivate" || t == "instrumentRetire" || t == "instrumentStatus") return true;
    if (t == "instrumentPrepare")
    {
        const auto list = obj->getProperty ("tracks");
        if (! list.isArray() || list.size() < 1 || list.size() > (int) mmsynth::kHostMaxSources) { error = "invalid instrument tracks"; return false; }
        std::set<std::string> ids;
        std::set<uint32_t> numbers;
        for (int n = 0; n < list.size(); ++n)
        {
            auto* e = list[n].getDynamicObject();
            if (e == nullptr || ! onlyFields (e, "id,track,voice,sampler,plugin,outputs,rack") || ! validId (e->getProperty ("id")) || ! intIn (e->getProperty ("track"), 1, 0xffffffffLL, i))
            { error = "invalid instrument tracks"; return false; }
            std::vector<std::pair<std::string, int>> outs; // DAW-G2
            if (e->hasProperty ("outputs") && (! e->hasProperty ("plugin") || ! parseInstrumentOutputs (e->getProperty ("outputs"), e->getProperty ("id").toString().toStdString(), outs)))
            { error = "invalid instrument outputs"; return false; }
            out.instrumentOutputs.push_back (std::move (outs));
            mmsynth::Parameters voice;
            if (e->hasProperty ("voice") && e->hasProperty ("sampler")) { error = "an instrument track is a synth or a sampler, not both"; return false; }
            // DAW-E3b (protocol 14): `plugin: true` = the track's hosted plugin instrument (its instrument slot, slot -1)
            const bool plugin = e->hasProperty ("plugin");
            if (plugin && (! e->getProperty ("plugin").isBool() || ! (bool) e->getProperty ("plugin") || e->hasProperty ("voice") || e->hasProperty ("sampler")))
            { error = "an instrument track is a synth, a sampler or a plugin"; return false; }
            if (e->hasProperty ("voice") && ! parseWireVoice (e->getProperty ("voice"), voice)) { error = "invalid instrument voice"; return false; }
            std::optional<Request::WireSampler> sampler;
            if (e->hasProperty ("sampler")) { Request::WireSampler ws; if (! parseWireSampler (e->getProperty ("sampler"), ws)) { error = "invalid instrument sampler"; return false; } sampler = std::move (ws); }
            std::optional<Request::WireRack> rack; // MX-racksd: a rack is its own source kind (hosted instruments in slots -1 .. -4)
            if (e->hasProperty ("rack"))
            {
                Request::WireRack wr;
                if (plugin || sampler || e->hasProperty ("voice") || e->hasProperty ("outputs")) { error = "an instrument track is a synth, a sampler, a plugin or a rack"; return false; }
                if (! parseWireRack (e->getProperty ("rack"), wr)) { error = "invalid instrument rack"; return false; }
                rack = std::move (wr);
            }
            if (! ids.insert (e->getProperty ("id").toString().toStdString()).second || ! numbers.insert ((uint32_t) i).second) { error = "duplicate instrument track"; return false; }
            out.instrumentTracks.emplace_back (e->getProperty ("id").toString().toStdString(), (uint32_t) i);
            out.instrumentVoices.push_back (voice);
            out.instrumentSamplers.push_back (std::move (sampler));
            out.instrumentPlugins.push_back (plugin);
            out.instrumentRacks.push_back (std::move (rack));
        }
        return true;
    }
    if (t == "setGraph")
        return parseGraph (obj->getProperty ("graph"), out.graph, error);
    if (t == "setAutomation") // DAW-E7c: one part, checked like automationPartProblem (shared/music/automationWire.ts)
    {
        if (! intIn (obj->getProperty ("gen"), 0, 9007199254740991LL, i)) { error = "gen is invalid"; return false; }
        out.autoGen = (uint64_t) i;
        if (! intIn (obj->getProperty ("parts"), 1, 512, i)) { error = "part is invalid"; return false; }
        out.autoParts = (int) i;
        if (! intIn (obj->getProperty ("part"), 0, out.autoParts - 1, i)) { error = "part is invalid"; return false; }
        out.autoPart = (int) i;
        const auto list = obj->getProperty ("lanes");
        if (! list.isArray() || list.size() > mmrt::kMaxAutoLanes) { error = "lanes are missing or too many"; return false; }
        for (int n = 0; n < list.size(); ++n)
        {
            auto* e = list[n].getDynamicObject();
            if (e == nullptr || ! onlyFields (e, "i,track,kind,pos,param,pts")) { error = "a lane is not an object"; return false; }
            Request::AutoWireLane w;
            if (! intIn (e->getProperty ("i"), 0, mmrt::kMaxAutoLanes - 1, i)) { error = "lane index is invalid"; return false; }
            w.i = (int) i;
            const auto tv = e->getProperty ("track");
            if (! validId (tv) || tv.toString().length() > 64) { error = "lane track is invalid"; return false; }
            w.lane.track = tv.toString().toStdString();
            const auto kv = e->getProperty ("kind").toString();
            if (! e->getProperty ("kind").isString()) { error = "lane kind is invalid"; return false; }
            if (kv == "volume") w.lane.kind = mmrt::AutoKind::Volume;
            else if (kv == "pan") w.lane.kind = mmrt::AutoKind::Pan;
            else if (kv == "pluginMix") w.lane.kind = mmrt::AutoKind::PluginMix;
            else if (kv == "pluginParam") w.lane.kind = mmrt::AutoKind::PluginParam;
            else if (kv == "insertMix") w.lane.kind = mmrt::AutoKind::InsertMix;
            else if (kv == "insertParam") w.lane.kind = mmrt::AutoKind::InsertParam;
            else if (kv == "surroundAzimuth") w.lane.kind = mmrt::AutoKind::SurroundAzimuth;
            else if (kv == "surroundElevation") w.lane.kind = mmrt::AutoKind::SurroundElevation;
            else if (kv == "surroundSpread") w.lane.kind = mmrt::AutoKind::SurroundSpread;
            else if (kv == "surroundWidth") w.lane.kind = mmrt::AutoKind::SurroundWidth;
            else if (kv == "surroundLfe") w.lane.kind = mmrt::AutoKind::SurroundLfe;
            else { error = "lane kind is invalid"; return false; }
            // plugin lanes address a hosted slot (0..3), built-in lanes a chain position (0..5) and a parameter index (0..31)
            const bool insert = mmrt::isInsertKind (w.lane.kind);
            const bool slotted = insert || mmrt::isPluginKind (w.lane.kind);
            const int maxPos = insert ? mmdsp::kMaxInserts - 1 : mmrt::kAutoPositions - 1;
            if (slotted != e->hasProperty ("pos") || (slotted && ! intIn (e->getProperty ("pos"), 0, maxPos, i))) { error = "lane position is invalid"; return false; }
            w.lane.pos = slotted ? (int) i : -1;
            const bool param = w.lane.kind == mmrt::AutoKind::PluginParam || w.lane.kind == mmrt::AutoKind::InsertParam;
            const int64_t maxParam = w.lane.kind == mmrt::AutoKind::InsertParam ? (int64_t) mmdsp::kParams - 1 : 0xffffffffLL;
            if (param != e->hasProperty ("param") || (param && ! intIn (e->getProperty ("param"), 0, maxParam, i))) { error = "lane param is invalid"; return false; }
            w.lane.param = param ? (uint32_t) i : 0u;
            const auto pts = e->getProperty ("pts");
            if (! pts.isArray() || pts.size() == 0 || pts.size() % 3 != 0 || pts.size() > 1365 * 3) { error = "lane points are invalid"; return false; }
            double lo = 0, hi = 0;
            mmrt::autoRange (w.lane.kind, lo, hi);
            const int np = pts.size() / 3;
            w.lane.at.reserve ((size_t) np);
            w.lane.v.reserve ((size_t) np);
            w.lane.hold.reserve ((size_t) np);
            for (int k = 0; k < np; ++k)
            {
                if (! intIn (pts[k * 3], 0, 9007199254740991LL, i)) { error = "point samples must be whole and increasing"; return false; }
                w.lane.at.push_back (i);
                if (! numIn (pts[k * 3 + 1], lo, hi, d)) { error = "point value is out of range"; return false; }
                w.lane.v.push_back (d);
                if (! intIn (pts[k * 3 + 2], 0, 1, i)) { error = "point hold flag is invalid"; return false; }
                w.lane.hold.push_back ((uint8_t) i);
            }
            out.autoLanes.push_back (std::move (w));
        }
        return true;
    }
    if (t == "setMaster")
    {
        if (! numIn (obj->getProperty ("gain"), 0.0, mmrt::kMaxGain, d)) { error = "master gain out of range"; return false; }
        out.gain = (float) d;
        return true;
    }
    if (t == "setInsert")
    {
        const auto tv = obj->getProperty ("track");
        if (! (tv.isString() && tv.toString() == "@master") && ! validId (tv)) { error = "bad track id"; return false; }
        out.track = tv.toString();
        if (! intIn (obj->getProperty ("pos"), 0, mmdsp::kMaxInserts - 1, i)) { error = "insert position out of range"; return false; }
        out.insertPos = (int) i;
        return parseInsertFields (obj, out.insert, error);
    }
    if (t == "setTrack")
    {
        if (! validId (obj->getProperty ("track"))) { error = "bad track id"; return false; }
        out.track = obj->getProperty ("track").toString();
        if (obj->hasProperty ("gain")) { if (! numIn (obj->getProperty ("gain"), 0.0, mmrt::kMaxGain, d)) { error = "gain out of range"; return false; } out.update.gain = (float) d; }
        if (obj->hasProperty ("pan")) { if (! numIn (obj->getProperty ("pan"), -1.0, 1.0, d)) { error = "pan out of range"; return false; } out.update.pan = (float) d; }
        if (obj->hasProperty ("mute")) { if (! obj->getProperty ("mute").isBool()) { error = "bad mute flag"; return false; } out.update.mute = (bool) obj->getProperty ("mute"); }
        if (obj->hasProperty ("solo")) { if (! obj->getProperty ("solo").isBool()) { error = "bad solo flag"; return false; } out.update.solo = (bool) obj->getProperty ("solo"); }
        if (obj->hasProperty ("trim")) { if (! numIn (obj->getProperty ("trim"), 0.0, mmrt::kMaxTrim, d)) { error = "trim out of range"; return false; } out.update.trim = (float) d; }
        if (obj->hasProperty ("tap")) // MX-2i cp1c: solo bus tap 0 none / 1 AFL / 2 PFL
        {
            int64_t tapMode = 0;
            if (! intIn (obj->getProperty ("tap"), 0, 2, tapMode)) { error = "bad solo tap"; return false; }
            out.update.tap = (uint8_t) tapMode;
        }
        if (! out.update.gain && ! out.update.pan && ! out.update.trim && ! out.update.mute && ! out.update.solo && ! out.update.tap) { error = "nothing to change"; return false; }
        return true;
    }
    if (t == "transport")
    {
        const auto a = obj->getProperty ("action");
        if (! a.isString()) { error = "bad transport action"; return false; }
        out.action = a.toString();
        const bool isLocate = out.action == "locate", isLoop = out.action == "loop";
        if (! isLocate && ! isLoop && out.action != "play" && out.action != "stop") { error = "bad transport action"; return false; }
        if (obj->hasProperty ("atSample")) { if (! intIn (obj->getProperty ("atSample"), 0, mmrt::kMaxSample, i)) { error = "sample position out of range"; return false; } out.atSample = i; }
        if ((obj->hasProperty ("position")) != isLocate) { error = isLocate ? "locate needs a position" : "unexpected field"; return false; }
        if (isLocate && ! intIn (obj->getProperty ("position"), -mmrt::kMaxCountIn, mmrt::kMaxSample, out.position)) { error = "position out of range"; return false; }
        const bool hasLoopFields = obj->hasProperty ("start") || obj->hasProperty ("end") || obj->hasProperty ("enabled");
        if (hasLoopFields != isLoop) { error = isLoop ? "loop needs start, end and enabled" : "unexpected field"; return false; }
        if (isLoop)
        {
            if (! intIn (obj->getProperty ("start"), 0, mmrt::kMaxSample, out.loopStart) || ! intIn (obj->getProperty ("end"), 1, mmrt::kMaxSample, out.loopEnd) || out.loopEnd <= out.loopStart)
            { error = "bad loop range"; return false; }
            if (! obj->getProperty ("enabled").isBool()) { error = "bad loop flag"; return false; }
            out.flag = (bool) obj->getProperty ("enabled");
        }
        return true;
    }
    if (t == "renderBlocks")
    {
        if (! intIn (obj->getProperty ("sampleRate"), 8000, 192000, i) || std::find (std::begin (kSampleRates), std::end (kSampleRates), (int) i) == std::end (kSampleRates)) { error = "unsupported sample rate"; return false; }
        out.sampleRate = (int) i;
        if (! intIn (obj->getProperty ("frames"), 1, 10000000, out.frames)) { error = "frames out of range"; return false; }
        if (! intIn (obj->getProperty ("blockSize"), 1, mmrt::kMaxBlock, out.blockSize)) { error = "block size out of range"; return false; }
        return true;
    }
    if (t == "setClockMaster")
    {
        const auto m = obj->getProperty ("master");
        if (! m.isString() || (m.toString() != "audio" && m.toString() != "video")) { error = "bad clock master"; return false; }
        out.master = m.toString();
        return true;
    }
    if (t == "setTransportReports")
    {
        if (! intIn (obj->getProperty ("hz"), 0, 60, i) || (i != 0 && i < 20)) { error = "report rate must be 0 or 20..60 Hz"; return false; }
        out.hz = (int) i;
        return true;
    }
    if (t == "openNullDevice")
    {
        if (! listedRate (obj->getProperty ("sampleRate"), out.sampleRate)) { error = "unsupported sample rate"; return false; }
        if (! intIn (obj->getProperty ("bufferFrames"), 1, 100000, i) || std::find (std::begin (kBufferSizes), std::end (kBufferSizes), (int) i) == std::end (kBufferSizes)) { error = "unsupported buffer size"; return false; }
        out.bufferFrames = (int) i;
        if (obj->hasProperty ("manual")) { if (! obj->getProperty ("manual").isBool()) { error = "bad manual flag"; return false; } out.manual = (bool) obj->getProperty ("manual"); }
        if (obj->hasProperty ("loopbackDelayFrames"))
        {
            if (! intIn (obj->getProperty ("loopbackDelayFrames"), 0, mmdev::kMaxLoopbackDelay, i)) { error = "loopback delay out of range"; return false; }
            out.loopbackDelay = (int) i;
        }
        return true;
    }
    if (t == "measureRoundTrip")
    {
        if (obj->hasProperty ("offset") && ! intIn (obj->getProperty ("offset"), 0, 192000 + mmdev::kImpulseLength + mmdev::kRoundTripTail, out.roundTripOffset)) { error = "offset out of range"; return false; }
        if (obj->hasProperty ("inputChannel") && ! intIn (obj->getProperty ("inputChannel"), 1, mmrec::kMaxDeviceInputs, i)) { error = "input channel out of range"; return false; }
        if (obj->hasProperty ("inputChannel")) out.roundTripInput = (int) i;
        // R12b-hardware-inserts (protocol 38): 1-based first output of the pair the impulse plays on (a hardware insert's send).
        if (obj->hasProperty ("outputChannel") && ! intIn (obj->getProperty ("outputChannel"), 1, mmdsp::kHwCh, i)) { error = "output channel out of range"; return false; }
        if (obj->hasProperty ("outputChannel")) out.roundTripOutput = (int) i;
        return true;
    }
    if (t == "measureSweep") // ranges here are the outer bounds; sweepProblem() checks them against the device rate
    {
        const int64_t maxFrames = (int64_t) ((mmdev::kSweepMaxSeconds + mmdev::kSweepMaxTailSeconds) * 192000.0) + 2;
        if (obj->hasProperty ("offset") && ! intIn (obj->getProperty ("offset"), 0, maxFrames, out.roundTripOffset)) { error = "offset out of range"; return false; }
        if (obj->hasProperty ("inputChannel") && ! intIn (obj->getProperty ("inputChannel"), 1, mmrec::kMaxDeviceInputs, i)) { error = "input channel out of range"; return false; }
        if (obj->hasProperty ("inputChannel")) out.roundTripInput = (int) i;
        const auto num = [&] (const char* key, double lo, double hi, double& dst) {
            return ! obj->hasProperty (key) || numIn (obj->getProperty (key), lo, hi, dst);
        };
        if (! num ("startHz", 10.0, 1000.0, out.sweepStartHz) || ! num ("endHz", 20.0, 92160.0, out.sweepEndHz)
            || ! num ("seconds", 1.0, mmdev::kSweepMaxSeconds, out.sweepSeconds) || ! num ("level", 1e-6, 1.0, out.sweepLevel)
            || ! num ("tailSeconds", 0.0, mmdev::kSweepMaxTailSeconds, out.sweepTail)) { error = "sweep field out of range"; return false; }
        return true;
    }
    if (t == "advanceNull")
    {
        if (! intIn (obj->getProperty ("frames"), 1, 10000000, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "renderOffline")
        return validateOfflineSpec (obj, out, error);
    if (t == "renderPull")
    {
        if (! intIn (obj->getProperty ("frames"), 1, mmrt::OfflineRender::kPullFrames, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "captureStart")
    {
        if (! intIn (obj->getProperty ("frames"), 1, 10000000, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "bounceArm") // DAW-D16b: lengthSamples 0 disarms; at most 30 minutes at 384 kHz
    {
        if (! intIn (obj->getProperty ("startSample"), 0, (int64_t) 1 << 40, out.position)) { error = "start out of range"; return false; }
        if (! intIn (obj->getProperty ("lengthSamples"), 0, (int64_t) 1800 * 384000, out.frames)) { error = "length out of range"; return false; }
        return true;
    }
    if (t == "bounceRead")
    {
        if (! intIn (obj->getProperty ("frames"), 1, mmrt::OfflineRender::kPullFrames, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "recConfigure")
    {
        const auto tracks = obj->getProperty ("tracks");
        if (! tracks.isArray() || tracks.size() > mmrec::kMaxRecTracks) { error = "bad or too many recording tracks"; return false; }
        for (int k = 0; k < tracks.size(); ++k)
        {
            const auto ch = tracks[k];
            // Protocol 39: { source: "track" | "bus" | "master", id?: graph track id, silence?: graph track id }. The slot is
            // resolved by the handler (the graph may not be known here); the TrackConfig is a placeholder until then.
            // (an array var also answers isObject(): test the object itself)
            if (const auto* so = ch.isArray() ? nullptr : ch.getDynamicObject(); so != nullptr)
            {
                for (const auto& prop : so->getProperties())
                {
                    const auto key = prop.name.toString();
                    if (key != "source" && key != "id" && key != "silence") { error = "unknown record source field"; return false; }
                }
                const auto src = so->getProperty ("source");
                if (! src.isString()) { error = "bad record source"; return false; }
                const auto kind = src.toString();
                const auto idVar = so->getProperty ("id"), silVar = so->getProperty ("silence");
                auto idOk = [] (const juce::var& v) { return v.isString() && v.toString().isNotEmpty() && v.toString().length() <= 128 && v.toString() != "@master"; };
                std::string sourceId;
                if (kind == "master")
                {
                    if (! idVar.isVoid()) { error = "the master source takes no id"; return false; }
                    sourceId = "@master";
                }
                else if (kind == "track" || kind == "bus")
                {
                    if (! idOk (idVar)) { error = "bad record source id"; return false; }
                    sourceId = idVar.toString().toStdString();
                }
                else { error = "bad record source"; return false; }
                std::string silence;
                if (! silVar.isVoid())
                {
                    if (kind != "master") { error = "only a master print silences its track"; return false; }
                    if (! idOk (silVar)) { error = "bad record target id"; return false; }
                    silence = silVar.toString().toStdString();
                }
                out.recTracks.push_back (mmrec::RecEngine::TrackConfig::fromTap (mmrec::kTapMaster));
                out.recSources.push_back (sourceId);
                out.recSilence.push_back (silence);
                continue;
            }
            if (! ch.isArray() || ch.size() < 1 || ch.size() > mmrec::kMaxTrackChannels) { error = "bad channel count"; return false; }
            mmrec::RecEngine::TrackConfig cfg;
            cfg.channelCount = ch.size();
            for (int c = 0; c < ch.size(); ++c)
            {
                if (! intIn (ch[c], 0, mmrec::kMaxDeviceInputs - 1, i)) { error = "bad input channel"; return false; }
                cfg.inputs[c] = (int) i;
            }
            out.recTracks.push_back (cfg);
            out.recSources.emplace_back();
            out.recSilence.emplace_back();
        }
        return true;
    }
    if (t == "recTrack")
    {
        if (! intIn (obj->getProperty ("track"), 0, mmrec::kMaxRecTracks - 1, out.recTrack)) { error = "bad recording track"; return false; }
        if (obj->hasProperty ("armed")) { if (! obj->getProperty ("armed").isBool()) { error = "bad arm flag"; return false; } out.hasArmed = true; out.armed = (bool) obj->getProperty ("armed"); }
        if (obj->hasProperty ("gain")) { if (! numIn (obj->getProperty ("gain"), 0.0, 1e6, d)) { error = "gain out of range"; return false; } out.hasRecGain = true; out.recGain = mmrec::clampInputGain ((float) d); }
        if (obj->hasProperty ("monitor"))
        {
            const auto m = obj->getProperty ("monitor");
            if (! m.isString() || (m.toString() != "off" && m.toString() != "software")) { error = "bad monitor mode"; return false; }
            out.hasMonitor = true;
            out.monitorSoftware = m.toString() == "software";
        }
        if (obj->hasProperty ("recordSafe")) { if (! obj->getProperty ("recordSafe").isBool()) { error = "bad record-safe flag"; return false; } out.hasRecordSafe = true; out.recordSafe = (bool) obj->getProperty ("recordSafe"); }
        if (obj->hasProperty ("recordOnSignal"))
        {
            auto* s = obj->getProperty ("recordOnSignal").getDynamicObject();
            if (s == nullptr || ! s->getProperty ("enabled").isBool()) { error = "bad record-on-signal"; return false; }
            out.signalEnabled = (bool) s->getProperty ("enabled");
            if (! numIn (s->getProperty ("thresholdDb"), -96.0, 0.0, out.signalThresholdDb)) { error = "record-on-signal threshold out of range"; return false; }
            if (! intIn (s->getProperty ("preRollSamples"), 0, mmrec::kMaxPreRollFrames, out.signalPreRoll)) { error = "record-on-signal pre-roll out of range"; return false; }
            out.hasSignal = true;
        }
        if (! out.hasArmed && ! out.hasRecGain && ! out.hasMonitor && ! out.hasRecordSafe && ! out.hasSignal) { error = "nothing to change"; return false; }
        return true;
    }
    if (t.startsWith ("monitor")) return parseMonitorRequest (obj, t, out, error);
    if (t == "ltcSet" || t == "ltcPull") return parseLtcRequest (obj, t, out, error);
    if (t == "setNullInput")
    {
        if (! intIn (obj->getProperty ("channels"), 0, mmrec::kMaxTrackChannels, i)) { error = "bad channel count"; return false; }
        out.channels = (int) i;
        return true;
    }
    if (t == "recStart")
    {
        // Window validation beyond the ranges (punch order, loop length) is RecEngine::setWindow's, applied when recording starts.
        const int64_t lim = mmrec::kNoPunchOut;
        const struct { const char* name; int64_t* dst; } fields[] = {
            { "origin", &out.recWindow.origin }, { "punchIn", &out.recWindow.punchIn }, { "punchOut", &out.recWindow.punchOut },
            { "loopStart", &out.recWindow.loopStart }, { "loopEnd", &out.recWindow.loopEnd } };
        for (const auto& f : fields)
        {
            if (! obj->hasProperty (f.name)) continue;
            if (! intIn (obj->getProperty (f.name), -lim, lim, *f.dst)) { error = juce::String (f.name) + " out of range"; return false; }
            out.hasRecWindow = true;
            if (juce::String (f.name) == "origin") out.hasRecOrigin = true;
        }
        return true;
    }
    if (t == "recSinkRead")
    {
        if (! intIn (obj->getProperty ("track"), 0, mmrec::kMaxRecTracks - 1, out.recTrack)) { error = "bad recording track"; return false; }
        return true;
    }
    if (t == "tunerTap")
    {
        if (! obj->getProperty ("on").isBool()) { error = "bad tuner flag"; return false; }
        out.armed = (bool) obj->getProperty ("on");
        return true;
    }
    if (t == "loudnessTap")
    {
        if (! obj->getProperty ("on").isBool()) { error = "bad loudness flag"; return false; }
        out.armed = (bool) obj->getProperty ("on");
        return true;
    }
    if (t == "loudnessRead" || t == "loudnessReset") return true;
    if (t == "setEngineWorkers")
    {
        if (! intIn (obj->getProperty ("workers"), 0, mmrt::kMaxWorkers, i)) { error = "worker count out of range"; return false; }
        out.workers = (int) i;
        return true;
    }
    if (t == "pluginEditor")
    {
        // DAW-E5a (protocol 16, design section 15). op show needs x, y, w, h, title; move needs x, y, w, h; hide / close
        // take none of them (the runner keeps the last bounds and title). Physical pixels; w / h 0 = the editor's own size.
        const auto tv = obj->getProperty ("track");
        if (! (tv.isString() && tv.toString() == "@master") && ! validId (tv)) { error = "bad track id"; return false; }
        out.track = tv.toString();
        if (! intIn (obj->getProperty ("slot"), PluginSlots::kRackSlotMin, mmrt::Engine::kMaxPluginSlots - 1, i)) { error = "plugin slot out of range"; return false; }
        if (i < 0 && out.track == "@master") { error = "the master has no instrument"; return false; }
        out.pluginSlot = (int) i;
        if (! intIn (obj->getProperty ("epoch"), 1, 0x7FFFFFFF, i)) { error = "bad slot epoch"; return false; }
        out.pluginEpoch = (uint32_t) i;
        const auto ov = obj->getProperty ("op");
        const juce::String op = ov.isString() ? ov.toString() : juce::String();
        out.editorOp = op == "show" ? mmph::kEdShow : op == "move" ? mmph::kEdMove : op == "hide" ? mmph::kEdHide : op == "close" ? mmph::kEdClose : 0u;
        if (out.editorOp == 0) { error = "bad editor op"; return false; }
        const bool rect = out.editorOp == mmph::kEdShow || out.editorOp == mmph::kEdMove;
        for (auto* k : { "x", "y", "w", "h" })
            if (obj->hasProperty (k) != rect) { error = rect ? "editor bounds required" : "no bounds for this editor op"; return false; }
        if (out.editorOp != mmph::kEdShow && (obj->hasProperty ("title") || obj->hasProperty ("activate"))) { error = "title / activate only with show"; return false; }
        if (rect)
        {
            int64_t x = 0, y = 0, w = 0, h = 0;
            if (! intIn (obj->getProperty ("x"), -mmph::kEditorCoordMax, mmph::kEditorCoordMax, x) || ! intIn (obj->getProperty ("y"), -mmph::kEditorCoordMax, mmph::kEditorCoordMax, y)
                || ! intIn (obj->getProperty ("w"), 0, mmph::kEditorSizeMax, w) || ! intIn (obj->getProperty ("h"), 0, mmph::kEditorSizeMax, h)) { error = "editor bounds out of range"; return false; }
            out.editorRect = { (int32_t) x, (int32_t) y, (int32_t) w, (int32_t) h };
        }
        if (out.editorOp == mmph::kEdShow)
        {
            const auto tt = obj->getProperty ("title");
            if (! tt.isString()) { error = "bad editor title"; return false; }
            const auto u16 = tt.toString().toUTF16();
            std::u16string s;
            for (auto* p = u16.getAddress(); *p; ++p) { if (s.size() >= mmph::kEditorTitleMax) { error = "editor title too long"; return false; } s.push_back ((char16_t) *p); }
            out.editorTitle = s;
            if (obj->hasProperty ("activate"))
            {
                if (! obj->getProperty ("activate").isBool()) { error = "bad activate flag"; return false; }
                out.editorActivate = (bool) obj->getProperty ("activate");
            }
        }
        return true;
    }
    if (t.startsWith ("pluginState"))
    {
        // DAW-E4a (protocol 15, design section 10): opaque state bytes in standard base64 chunks of <= 32 KiB.
        const auto tv = obj->getProperty ("track");
        if (! (tv.isString() && tv.toString() == "@master") && ! validId (tv)) { error = "bad track id"; return false; }
        out.track = tv.toString();
        if (! intIn (obj->getProperty ("slot"), PluginSlots::kRackSlotMin, mmrt::Engine::kMaxPluginSlots - 1, i)) { error = "plugin slot out of range"; return false; }
        if (i < 0 && out.track == "@master") { error = "the master has no instrument"; return false; }
        out.pluginSlot = (int) i;
        if (! intIn (obj->getProperty ("epoch"), 1, 0x7FFFFFFF, i)) { error = "bad slot epoch"; return false; }
        out.pluginEpoch = (uint32_t) i;
        const int64_t cap = (int64_t) mmph::kStateCap;
        if (t == "pluginStatePut")
        {
            if (! intIn (obj->getProperty ("offset"), 0, cap - 1, i)) { error = "state offset out of range"; return false; }
            out.stateOffset = (uint32_t) i;
            if (! intIn (obj->getProperty ("total"), 1, cap, i)) { error = "state size out of range"; return false; }
            out.stateTotal = (uint32_t) i;
            const auto dv = obj->getProperty ("data");
            if (! dv.isString()) { error = "bad state data"; return false; }
            const auto ds = dv.toString();
            const int maxChars = (int) (((mmph::kStateChunkBytes + 2) / 3) * 4);
            if (ds.isEmpty() || ds.length() > maxChars || ds.length() % 4 != 0
                || ! ds.containsOnly ("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=")) { error = "bad state data"; return false; }
            juce::MemoryOutputStream mo;
            if (! juce::Base64::convertFromBase64 (mo, ds) || mo.getDataSize() < 1 || mo.getDataSize() > mmph::kStateChunkBytes) { error = "bad state data"; return false; }
            out.stateData.assign ((const uint8_t*) mo.getData(), (const uint8_t*) mo.getData() + mo.getDataSize());
            return true;
        }
        if (t == "pluginStateApply")
        {
            if (! intIn (obj->getProperty ("bytes"), 1, cap, i)) { error = "state size out of range"; return false; }
            out.stateBytes = (uint32_t) i;
            const auto cv = obj->getProperty ("crc32");
            if (! cv.isString() || cv.toString().length() != 8 || ! cv.toString().containsOnly ("0123456789abcdef")) { error = "bad state checksum"; return false; }
            out.stateCrc = (uint32_t) cv.toString().getHexValue64();
            return true;
        }
        if (t == "pluginStatePull" || t == "pluginStateRelease")
        {
            // `params: true` = the parameter list read by pluginStateParams (its own buffer), not the state
            if (obj->hasProperty ("params"))
            {
                if (! obj->getProperty ("params").isBool()) { error = "bad params flag"; return false; }
                out.stateParams = (bool) obj->getProperty ("params");
            }
            if (t == "pluginStateRelease") return true;
            if (! intIn (obj->getProperty ("offset"), 0, cap, i)) { error = "state offset out of range"; return false; }
            out.stateOffset = (uint32_t) i;
            return true;
        }
        if (t == "pluginStateGet" || t == "pluginStateParams") return true;
        error = "unknown plugin state request";
        return false;
    }
    if (t.startsWith ("pluginSlot") && t != "pluginSlotStatus" && t != "pluginSlotUnlock")
    {
        // DAW-E3a2 (protocol 13). Track = a graph track id or "@master"; slot 0..3.
        if (t == "pluginSlotRemove" && obj->hasProperty ("all"))
        {
            if (! obj->getProperty ("all").isBool() || ! (bool) obj->getProperty ("all") || obj->hasProperty ("track") || obj->hasProperty ("slot")) { error = "bad remove-all"; return false; }
            out.pluginAll = true;
            return true;
        }
        const auto tv = obj->getProperty ("track");
        if (! (tv.isString() && tv.toString() == "@master") && ! validId (tv)) { error = "bad track id"; return false; }
        out.track = tv.toString();
        // slot -1 = the track's hosted instrument (DAW-E3b, protocol 14; not on @master)
        if (! intIn (obj->getProperty ("slot"), PluginSlots::kRackSlotMin, mmrt::Engine::kMaxPluginSlots - 1, i)) { error = "plugin slot out of range"; return false; }
        if (i < 0 && out.track == "@master") { error = "the master has no instrument"; return false; }
        out.pluginSlot = (int) i;
        auto optBypass = [&] (bool required) {
            if (! obj->hasProperty ("bypass")) return ! required;
            if (! obj->getProperty ("bypass").isBool()) return false;
            out.pluginBypass = (bool) obj->getProperty ("bypass");
            return true;
        };
        auto optMix = [&] (bool required) {
            if (! obj->hasProperty ("mix")) return ! required;
            if (! numIn (obj->getProperty ("mix"), 0.0, 1.0, d)) return false;
            out.pluginMix = (float) d;
            return true;
        };
        if (t == "pluginSlotSet")
        {
            if (! optBypass (false) || ! optMix (false)) { error = "bad bypass or dry/wet"; return false; }
            if (! out.pluginBypass && ! out.pluginMix) { error = "nothing to set"; return false; }
            return true;
        }
        if (t != "pluginSlotAdd") return true; // pluginSlotRemove / pluginSlotKill: track + slot
        auto& a = out.pluginAdd;
        const auto pv = obj->getProperty ("path");
        if (! pv.isString() || ! validPluginPath (pv.toString())) { error = "bad plugin path"; return false; }
        a.path = pv.toString().toWideCharPointer();
        const auto uv = obj->getProperty ("uid");
        if (! uv.isString() || uv.toString().isEmpty() || uv.toString().length() > 64 || ! uv.toString().containsOnly ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-")) { error = "bad plugin uid"; return false; }
        a.uid = uv.toString().toWideCharPointer();
        if (! obj->getProperty ("trusted").isBool() || ! obj->getProperty ("protectedProfile").isBool()) { error = "bad trust flags"; return false; }
        a.trusted = (bool) obj->getProperty ("trusted");
        a.protectedProfile = (bool) obj->getProperty ("protectedProfile");
        const auto cv = obj->getProperty ("container");
        if (! cv.isString()) { error = "bad container"; return false; }
        const auto cs = cv.toString();
        const bool goodName = cs.startsWith ("MontageMirage.") && cs.length() > 14 && cs.length() <= 64 && cs.substring (14).containsOnly ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.");
        if (a.trusted ? cs.isNotEmpty() : ! goodName) { error = "bad container"; return false; }
        a.container = cs.toWideCharPointer();
        if (! intIn (obj->getProperty ("memoryLimitMb"), 64, 8192, i)) { error = "memory limit out of range"; return false; }
        a.memoryLimitMb = (uint32_t) i;
        if (! intIn (obj->getProperty ("size"), 1, (int64_t) 1 << 40, i)) { error = "bad plugin size"; return false; }
        a.size = (uint64_t) i;
        if (! intIn (obj->getProperty ("mtimeMs"), 0, (int64_t) 1 << 50, i)) { error = "bad plugin mtime"; return false; }
        a.mtimeMs = i;
        if (! optBypass (true) || ! optMix (true)) { error = "bad bypass or dry/wet"; return false; }
        a.bypass = *out.pluginBypass;
        a.mix = *out.pluginMix;
        if (obj->hasProperty ("hostGroup"))
        {   // DAW-E6b (protocol 19): opaque token from main's hosting policy; "" = alone
            const auto gv = obj->getProperty ("hostGroup");
            if (! gv.isString() || gv.toString().length() > 48 || ! gv.toString().containsOnly ("abcdefghijklmnopqrstuvwxyz0123456789:-")) { error = "bad host group"; return false; }
            a.hostGroup = gv.toString().toStdString();
        }
        if (obj->hasProperty ("outputs"))
        {   // DAW-G2 (protocol 21): a multi-output instrument's enabled output buses (instrument slot only)
            if (out.pluginSlot != -1 || ! intIn (obj->getProperty ("outputs"), 1, mmsynth::kPluginMaxOutputs, i)) { error = "bad plugin outputs"; return false; }
            a.outputs = (int) i;
        }
        return true;
    }
    if (t == "tunerRead")
    {
        if (! intIn (obj->getProperty ("frames"), 1, 4096, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "recPull")
    {
        if (! intIn (obj->getProperty ("track"), 0, mmrec::kMaxRecTracks - 1, out.recTrack)) { error = "bad recording track"; return false; }
        if (! intIn (obj->getProperty ("frames"), 1, 4096, out.frames)) { error = "frames out of range"; return false; }
        return true;
    }
    if (t == "streamBudget")
    {
        if (! intIn (obj->getProperty ("bytes"), mmstream::kMinBudgetBytes, mmstream::kMaxBudgetBytes, out.streamBudgetBytes)) { error = "stream budget out of range"; return false; }
        return true;
    }
    if (t == "loadClip" || t == "endClip" || t == "unloadClip" || t == "dropClipRange" || t == "streamClip")
    {
        if (! intIn (obj->getProperty ("handle"), 1, 0xffffffffLL, out.handle)) { error = "bad clip handle"; return false; }
        if (t == "streamClip")
        {
            if (! listedRate (obj->getProperty ("sampleRate"), out.sampleRate)) { error = "unsupported sample rate"; return false; }
            if (! intIn (obj->getProperty ("frames"), 1, mmstream::kMaxSampleFrames, out.frames)) { error = "stream length out of range"; return false; }
            if (! intIn (obj->getProperty ("headFrames"), 1, mmstream::kMaxHeadFrames, out.headFrames)) { error = "stream head out of range"; return false; }
        }
        else if (t == "loadClip")
        {
            if (! listedRate (obj->getProperty ("sampleRate"), out.sampleRate)) { error = "unsupported sample rate"; return false; }
            if (! intIn (obj->getProperty ("frames"), 1, 0xffffffffLL, out.frames)) { error = "clip length out of range"; return false; }
        }
        else if (t == "endClip")
        {
            if (! intIn (obj->getProperty ("frames"), 0, 0xffffffffLL, out.frames)) { error = "clip length out of range"; return false; }
        }
        else if (t == "dropClipRange")
        {
            if (! intIn (obj->getProperty ("offset"), 0, 0xffffffffLL, out.clipOffset) || ! intIn (obj->getProperty ("frames"), 0, 0xffffffffLL, out.frames)) { error = "range outside the clip"; return false; }
        }
    }
    return true;
}

// MX-2b: range checks of the monitor requests (src/shared/monitorProtocol.ts repeats them). Returns false with `error` set.
bool optFlag (juce::DynamicObject* o, const char* k, std::optional<bool>& dst, juce::String& error)
{
    if (! o->hasProperty (k)) return true;
    const auto v = o->getProperty (k);
    if (! v.isBool()) { error = juce::String ("bad ") + k; return false; }
    dst = (bool) v;
    return true;
}
bool optNum (juce::DynamicObject* o, const char* k, double lo, double hi, std::optional<float>& dst, juce::String& error)
{
    if (! o->hasProperty (k)) return true;
    double d = 0;
    if (! numIn (o->getProperty (k), lo, hi, d)) { error = juce::String (k) + " out of range"; return false; }
    dst = (float) d;
    return true;
}
// ST6b: ltcSet ranges (src/shared/audioProtocol.ts repeats them). Channels 0..63, rate id 0..5 (Ltc.h), user bits 32-bit,
// level 0..1 linear, offset < one day of frames at 30 fps (the engine wraps per rate).
bool parseLtcRequest (juce::DynamicObject* obj, const juce::String& t, Request& out, juce::String& error)
{
    if (t == "ltcPull") return true;
    auto optInt = [&] (const char* k, int64_t lo, int64_t hi, std::optional<int64_t>& dst) {
        if (! obj->hasProperty (k)) return true;
        int64_t v = 0;
        if (! intIn (obj->getProperty (k), lo, hi, v)) { error = juce::String ("bad ") + k; return false; }
        dst = v;
        return true;
    };
    return optFlag (obj, "reader", out.ltcReader, error) && optFlag (obj, "leader", out.ltcLeader, error) && optFlag (obj, "loopback", out.ltcLoopback, error)
        && optInt ("readerChannel", 0, 63, out.ltcReaderCh) && optInt ("leaderChannel", 0, 63, out.ltcLeaderCh) && optInt ("rate", 0, 5, out.ltcRate)
        && optInt ("userBits", 0, 4294967295LL, out.ltcUserBits) && optInt ("offsetFrames", 0, 2591999, out.ltcOffset)
        && optNum (obj, "level", 0, 1, out.ltcLevel, error);
}

bool parseMonitorRequest (juce::DynamicObject* obj, const juce::String& t, Request& out, juce::String& error)
{
    int64_t i = 0;
    if (t == "monitorStatus") return true;
    if (t == "monitorSource")
    {
        if (! intIn (obj->getProperty ("source"), 0, mmmon::kMaxSources - 1, out.monIndex)) { error = "bad monitor source"; return false; }
        if (obj->hasProperty ("inL"))
        {
            if (! intIn (obj->getProperty ("inL"), 0, 63, out.monIn[0])) { error = "bad input channel"; return false; }
            if (obj->hasProperty ("inR") && ! intIn (obj->getProperty ("inR"), -1, 63, out.monIn[1])) { error = "bad input channel"; return false; }
            out.monHasInputs = true;
        }
        else if (obj->hasProperty ("inR")) { error = "bad input channel"; return false; }
        if (obj->hasProperty ("mode"))
        {
            const auto m = obj->getProperty ("mode").toString();
            if (! obj->getProperty ("mode").isString() || (m != "off" && m != "auto" && m != "manual")) { error = "bad monitor mode"; return false; }
            out.monMode = m == "off" ? mmmon::Mode::Off : (m == "auto" ? mmmon::Mode::Auto : mmmon::Mode::Manual);
        }
        if (obj->hasProperty ("extraFrames"))
        {
            if (! intIn (obj->getProperty ("extraFrames"), 0, 192000, out.monExtra)) { error = "extra latency out of range"; return false; }
            out.monHasExtra = true;
        }
        return optFlag (obj, "armed", out.monArmed, error) && optNum (obj, "gain", 0, 1e6, out.monGain, error) && optNum (obj, "mainLevel", 0, 1e6, out.monMainLevel, error)
            && optNum (obj, "pan", -1, 1, out.monPan, error);
    }
    if (t == "monitorCue")
    {
        if (! intIn (obj->getProperty ("cue"), 0, mmmon::kMaxCues - 1, out.monIndex)) { error = "bad cue"; return false; }
        if (obj->hasProperty ("outL") || obj->hasProperty ("outR"))
        {
            if (! intIn (obj->getProperty ("outL"), -1, 63, out.monOut[0]) || ! intIn (obj->getProperty ("outR"), -1, 63, out.monOut[1])) { error = "bad output channel"; return false; }
            if ((out.monOut[0] < 0) != (out.monOut[1] < 0)) { error = "a cue needs both output channels or none"; return false; }
            out.monHasOutputs = true;
        }
        return optNum (obj, "level", 0, 1e6, out.monLevel, error) && optFlag (obj, "mute", out.monMute, error) && optFlag (obj, "limiter", out.monLimiter, error)
            && optNum (obj, "ceilingDb", -60, 0, out.monCeilingDb, error);
    }
    if (t == "monitorSend")
    {
        if (! intIn (obj->getProperty ("cue"), 0, mmmon::kMaxCues - 1, out.monIndex)) { error = "bad cue"; return false; }
        if (! intIn (obj->getProperty ("source"), 0, mmmon::kMaxSources - 1, out.monIndex2)) { error = "bad monitor source"; return false; }
        if (! obj->hasProperty ("level")) { error = "level out of range"; return false; }
        return optNum (obj, "level", 0, 1e6, out.monLevel, error) && optFlag (obj, "post", out.monPost, error) && optFlag (obj, "mute", out.monMute, error)
            && optFlag (obj, "followPan", out.monFollowPan, error) && optNum (obj, "pan", -1, 1, out.monPan, error);
    }
    if (t == "monitorCalibration")
    {
        const auto o = obj->getProperty ("outs");
        if (! o.isArray() || o.size() < 2 || o.size() > mmmon::kCalSpeakers) { error = "bad speaker count"; return false; }
        out.calCount = o.size();
        auto arr = [&] (const char* key, double lo, double hi, bool whole, auto&& put) -> bool {
            const auto v = obj->getProperty (key);
            if (! v.isArray() || v.size() != out.calCount) return false;
            for (int k = 0; k < out.calCount; ++k)
            {
                if (! (v[k].isInt() || v[k].isInt64() || v[k].isDouble())) return false;
                const double x = (double) v[k];
                if (! std::isfinite (x) || x < lo || x > hi || (whole && x != std::floor (x))) return false;
                put (k, x);
            }
            return true;
        };
        if (! arr ("outs", -1, 63, true, [&] (int k, double x) { out.calOuts[k] = (int) x; })) { error = "bad output channel"; return false; }
        if (! arr ("trims", mmmon::kSpeakerMinTrim * 0.999, mmmon::kSpeakerMaxTrim * 1.001, false, [&] (int k, double x) { out.calTrims[k] = (float) x; })) { error = "trim out of range"; return false; }
        if (! arr ("delays", 0, mmmon::kCalMaxDelayMs, false, [&] (int k, double x) { out.calDelays[k] = (float) x; })) { error = "delay out of range"; return false; }
        if (obj->hasProperty ("tone"))
        {
            auto* tone = obj->getProperty ("tone").getDynamicObject();
            if (tone == nullptr) { error = "bad test tone"; return false; }
            int64_t sp = 0;
            std::optional<float> db, sec;
            if (! intIn (tone->getProperty ("speaker"), 0, out.calCount - 1, sp) || out.calOuts[sp] < 0) { error = "bad test tone speaker"; return false; }
            if (! optNum (tone, "levelDb", mmmon::kCalToneMinDb, mmmon::kCalToneMaxDb, db, error) || ! optNum (tone, "seconds", mmmon::kCalToneMinSeconds, mmmon::kCalToneMaxSeconds, sec, error)) return false;
            if (! db || ! sec) { error = "test tone out of range"; return false; }
            out.calToneSpeaker = (int) sp; out.calToneDb = *db; out.calToneSeconds = *sec;
        }
        return true;
    }
    if (t == "monitorSpeakers")
    {
        // three entries each (Left, Right, Sub), all required
        auto triple = [&] (const char* key, double lo, double hi, bool whole, auto&& put) -> bool {
            const auto v = obj->getProperty (key);
            if (! v.isArray() || v.size() != mmmon::kSpeakers) return false;
            for (int k = 0; k < mmmon::kSpeakers; ++k)
            {
                if (! (v[k].isInt() || v[k].isInt64() || v[k].isDouble())) return false;
                const double x = (double) v[k];
                if (! std::isfinite (x) || x < lo || x > hi || (whole && x != std::floor (x))) return false;
                put (k, x);
            }
            return true;
        };
        if (! triple ("outs", -1, 63, true, [&] (int k, double x) { out.spkOuts[k] = (int) x; })) { error = "bad output channel"; return false; }
        if (! triple ("trims", mmmon::kSpeakerMinTrim * 0.999, mmmon::kSpeakerMaxTrim * 1.001, false, [&] (int k, double x) { out.spkTrims[k] = (float) x; })) { error = "trim out of range"; return false; }
        if (! triple ("delays", 0, mmmon::kSpeakerMaxDelayMs, false, [&] (int k, double x) { out.spkDelays[k] = (float) x; })) { error = "delay out of range"; return false; }
        const auto b = obj->getProperty ("bass");
        if (! b.isBool()) { error = "bad flag"; return false; }
        out.spkBass = (bool) b;
        std::optional<float> xo;
        if (! optNum (obj, "crossoverHz", mmmon::kCrossoverMinHz, mmmon::kCrossoverMaxHz, xo, error)) return false;
        if (! xo) { error = "crossover out of range"; return false; }
        out.spkXover = *xo;
        return true;
    }
    if (t == "monitorSection")
        return optNum (obj, "gain", 0, 1e6, out.monGain, error) && optFlag (obj, "mono", out.monMono, error) // the engine clamps gain to 0..4
            && optFlag (obj, "autoMute", out.monFbAutoMute, error) && optFlag (obj, "clearFeedback", out.monFbClear, error);
    if (t == "monitorTalkback")
    {
        const auto a = obj->getProperty ("action");
        if (! a.isString() || (a.toString() != "config" && a.toString() != "press" && a.toString() != "release")) { error = "bad talkback action"; return false; }
        out.monAction = a.toString().toStdString();
        const bool cfg = out.monAction == "config";
        for (auto* k : { "input", "level", "latch", "autoDim", "dimDb", "cues" })
            if (! cfg && obj->hasProperty (k)) { error = "settings only with config"; return false; }
        if (! cfg) return true;
        if (obj->hasProperty ("input"))
        {
            if (! intIn (obj->getProperty ("input"), -1, 63, out.monInput)) { error = "bad input channel"; return false; }
            out.monHasInput = true;
        }
        if (obj->hasProperty ("cues"))
        {
            const auto cues = obj->getProperty ("cues");
            if (! cues.isArray() || cues.size() > mmmon::kMaxCues) { error = "bad cue list"; return false; }
            uint32_t mask = 0;
            for (int k = 0; k < cues.size(); ++k)
            {
                if (! intIn (cues[k], 0, mmmon::kMaxCues - 1, i)) { error = "bad cue list"; return false; }
                mask |= 1u << (int) i;
            }
            out.monCueMask = mask;
        }
        return optNum (obj, "level", 0, 1e6, out.monLevel, error) && optNum (obj, "dimDb", -60, 0, out.monDimDb, error)
            && optFlag (obj, "latch", out.monLatch, error) && optFlag (obj, "autoDim", out.monAutoDim, error);
    }
    return true;
}

bool validateRequest (const juce::var& v, Request& out, juce::String& error)
{
    auto* obj = v.getDynamicObject();
    if (obj == nullptr) { error = "message is not an object"; return false; }
    const auto type = obj->getProperty ("type");
    if (! type.isString()) { error = "unknown request type"; return false; }
    const auto t = type.toString();
    const char* fields = fieldsFor (t);
    if (fields == nullptr) { error = "unknown request type"; return false; }
    if (! obj->hasProperty ("id") || ! isSafeId (obj->getProperty ("id"))) { error = "bad id"; return false; }
    const auto allowed = juce::StringArray::fromTokens (juce::String (fields), ",", "");
    for (auto& nv : obj->getProperties())
    {
        const auto k = nv.name.toString();
        if (k != "type" && k != "id" && ! allowed.contains (k)) { error = "unexpected field"; return false; }
    }
    out.type = t;
    out.id = (int64_t) (double) obj->getProperty ("id");
    if (t == "hello")
    {
        const auto ver = obj->getProperty ("version");
        if (! isNumber (ver) || (double) ver != (double) (int64_t) (double) ver) { error = "bad version"; return false; }
        out.version = (int) (double) ver;
    }
    else if (t == "listDevices")
    {
        const auto b = obj->getProperty ("backend");
        if (! b.isString() || findBackend (b.toString()) == nullptr) { error = "unknown backend"; return false; }
        out.backend = b.toString();
    }
    else if (t == "testTone" || t == "debugUnplug")
    {
        const auto f = obj->getProperty (t == "testTone" ? "on" : "plugged");
        if (! f.isBool()) { error = "bad flag"; return false; }
        out.flag = (bool) f;
    }
    else if (t == "openDevice")
    {
        const auto b = obj->getProperty ("backend");
        if (! b.isString() || findBackend (b.toString()) == nullptr) { error = "unknown backend"; return false; }
        if (! validId (obj->getProperty ("outputId"))) { error = "bad output device id"; return false; }
        if (obj->hasProperty ("inputId") && ! validId (obj->getProperty ("inputId"))) { error = "bad input device id"; return false; }
        const auto sr = obj->getProperty ("sampleRate");
        const auto bf = obj->getProperty ("bufferFrames");
        if (! isNumber (sr) || std::find (std::begin (kSampleRates), std::end (kSampleRates), (int) (double) sr) == std::end (kSampleRates) || (double) sr != (double) (int) (double) sr)
        { error = "unsupported sample rate"; return false; }
        if (! isNumber (bf) || ! bufferSizeInRange ((int) (double) bf) || (double) bf != (double) (int) (double) bf)
        { error = "unsupported buffer size"; return false; }
        out.choice.backend = b.toString();
        out.choice.outputId = obj->getProperty ("outputId").toString();
        out.choice.inputId = obj->hasProperty ("inputId") ? obj->getProperty ("inputId").toString() : juce::String();
        out.choice.sampleRate = (int) (double) sr;
        out.choice.bufferFrames = (int) (double) bf;
        if (obj->hasProperty ("outputChannelStart")) // DAW-ASIO2c §4: even, below 32 (the driver's count is checked at open)
        {
            int64_t s = 0;
            if (! intIn (obj->getProperty ("outputChannelStart"), 0, mmdev::kMaxChannelNames - 2, s) || (s % 2) != 0) { error = "output channel start must be an even channel index"; return false; }
            if (s != 0 && out.choice.backend != "asio") { error = "choosing output channels is ASIO only"; return false; }
            out.choice.outputChannelStart = (int) s;
        }
    }
    else if (! validateEngineRequest (obj, t, out, error))
        return false;
    return true;
}

std::unique_ptr<juce::AudioIODeviceType> makeType (const juce::String& backend)
{
    if (backend == "wasapi-shared")    return std::unique_ptr<juce::AudioIODeviceType> (juce::AudioIODeviceType::createAudioIODeviceType_WASAPI (juce::WASAPIDeviceMode::shared));
    if (backend == "wasapi-exclusive") return std::unique_ptr<juce::AudioIODeviceType> (juce::AudioIODeviceType::createAudioIODeviceType_WASAPI (juce::WASAPIDeviceMode::exclusive));
   #if MM_ASIO_BUILD
    if (backend == "asio") return std::unique_ptr<juce::AudioIODeviceType> (juce::AudioIODeviceType::createAudioIODeviceType_ASIO());
   #endif
    return nullptr;
}

// DAW-ASIO2 §2: `asio` is available only in an MM_ASIO_BUILD with at least one installed driver; every other backend keeps
// its fixed kBackends entry.
mmdev::BackendStatus backendStatus (const BackendDef& b)
{
    if (juce::String (b.id) != "asio") return { b.available, b.reason };
   #if MM_ASIO_BUILD
    int drivers = 0;
    if (auto t = makeType ("asio")) { t->scanForDevices(); drivers = t->getDeviceNames (false).size(); }
    return mmdev::asioStatus (true, drivers);
   #else
    return mmdev::asioStatus (false, 0);
   #endif
}

juce::var describeDevices()
{
    auto root = makeObject();
    juce::Array<juce::var> types;
    auto wasapi = makeType ("wasapi-shared");
    if (wasapi != nullptr)
    {
        wasapi->scanForDevices();
        auto t = makeObject();
        put (t, "name", wasapi->getTypeName());
        auto names = [&] (bool input)
        {
            juce::Array<juce::var> a;
            for (auto& n : wasapi->getDeviceNames (input))
                a.add (n);
            return a;
        };
        put (t, "outputs", names (false));
        put (t, "inputs", names (true));
        put (t, "defaultOutput", wasapi->getDefaultDeviceIndex (false));
        put (t, "defaultInput", wasapi->getDefaultDeviceIndex (true));
        types.add (t);
    }
    put (root, "deviceTypes", types);
    return root;
}

juce::var describeBackends()
{
    juce::Array<juce::var> list;
    for (auto& b : kBackends)
    {
        auto o = makeObject();
        put (o, "id", b.id);
        put (o, "label", b.label);
        const auto st = backendStatus (b);
        put (o, "available", st.available);
        if (! st.available) put (o, "reason", st.reason);
        list.add (o);
    }
    auto r = makeObject();
    put (r, "backends", list);
    return r;
}

// Lists devices of one backend. Output devices are asked for their supported rates and buffer sizes.
// DAW-ASIO2 §8: only one ASIO driver can be loaded per process, and a bad driver can crash its host while loading (seen:
// ASIO4ALL v2 on the dev PC, access violation). So listing NEVER loads an ASIO driver: names come from the registry, and
// channels/rates/buffer sizes are reported only for the driver that is open (`openAsio`), i.e. after the person chose it.
juce::var describeBackendDevices (const juce::String& backend, juce::String& error, juce::AudioIODevice* openAsio = nullptr)
{
    const auto* def = findBackend (backend);
    if (def == nullptr) { error = "unknown backend"; return {}; }
    if (const auto st = backendStatus (*def); ! st.available) { error = st.reason; return {}; }
    auto type = makeType (backend);
    if (type == nullptr) { error = "backend not built"; return {}; }
    const auto t0 = juce::Time::getMillisecondCounterHiRes();
    type->scanForDevices();
    const auto scanMs = juce::Time::getMillisecondCounterHiRes() - t0;
    const bool asio = backend == "asio";
    juce::Array<juce::var> perDeviceMs; // FIX-QA-1.6.9c: where the time goes (createDevice + capability reads), in listing order

    auto build = [&] (bool input)
    {
        juce::Array<juce::var> a;
        const auto names = type->getDeviceNames (input);
        const int def2 = type->getDefaultDeviceIndex (input);
        for (int i = 0; i < names.size() && i < 32; ++i)
        {
            auto o = makeObject();
            put (o, "id", names[i]);
            put (o, "name", names[i]);
            put (o, "isDefault", i == def2);
            int channels = 0;
            juce::Array<juce::var> rates, buffers, channelNames;
            std::unique_ptr<juce::AudioIODevice> owned;
            juce::AudioIODevice* dev = nullptr;
            const auto d0 = juce::Time::getMillisecondCounterHiRes();
            if (asio) dev = openAsio != nullptr && openAsio->getName() == names[i] ? openAsio : nullptr;
            else
            {
                owned.reset (input ? type->createDevice ({}, names[i]) : type->createDevice (names[i], {}));
                dev = owned.get();
            }
            if (dev != nullptr)
            {
                const auto rawNames = input ? dev->getInputChannelNames() : dev->getOutputChannelNames();
                channels = rawNames.size();
                // §4: names only for the open ASIO driver (WASAPI listing unchanged).
                if (asio) for (auto& n : mmdev::channelNameList (rawNames)) channelNames.add (n);
                if (! input)
                {
                    for (auto r : dev->getAvailableSampleRates())
                        if (std::find (std::begin (kSampleRates), std::end (kSampleRates), (int) r) != std::end (kSampleRates)) rates.add ((int) r);
                    for (auto b : dev->getAvailableBufferSizes())
                        if (bufferSizeInRange (b)) buffers.add (b);
                }
            }
            perDeviceMs.add (juce::String (input ? "in " : "out ") + juce::String (i) + " " + juce::String ((int) (juce::Time::getMillisecondCounterHiRes() - d0)) + " ms");
            put (o, "channels", channels);
            put (o, "sampleRates", rates);
            put (o, "bufferSizes", buffers);
            if (asio) put (o, "channelNames", channelNames);
            a.add (o);
        }
        return a;
    };
    auto r = makeObject();
    put (r, "backend", backend);
    put (r, "outputs", build (false));
    put (r, "inputs", build (true));
    put (r, "scanMs", (int) scanMs);
    put (r, "totalMs", (int) (juce::Time::getMillisecondCounterHiRes() - t0));
    put (r, "deviceMs", perDeviceMs);
    return r;
}

bool deviceListed (const juce::String& backend, const juce::String& outId, const juce::String& inId)
{
    auto type = makeType (backend);
    if (type == nullptr) return false;
    type->scanForDevices();
    if (! type->getDeviceNames (false).contains (outId)) return false;
    return inId.isEmpty() || type->getDeviceNames (true).contains (inId);
}

// Transport + load numbers for the UI. cpu* are fractions of the time budget (1.0 = the callback used all of it).
// Reading stats() starts a new averaging window, so only the one place that reports (event loop / getEngineState) calls it.
juce::var engineStats (mmrt::Engine& rt, int deviceXruns)
{
    const auto s = rt.stats();
    auto o = makeObject();
    put (o, "playing", s.playing);
    put (o, "position", (juce::int64) s.playhead);
    put (o, "clock", (juce::int64) s.clock);
    put (o, "graphGen", (int) s.graphGen);
    put (o, "blocks", (juce::int64) s.blocks);
    put (o, "xruns", deviceXruns);
    put (o, "callbackOverruns", (juce::int64) s.overruns);
    put (o, "lateCommands", (juce::int64) s.lateCommands);
    put (o, "swaps", (juce::int64) s.swaps);
    put (o, "missingFrames", (juce::int64) s.missingFrames);
    put (o, "nodeFaults", (juce::int64) s.nodeFaults);
    put (o, "outputFaults", (juce::int64) s.outputFaults);
    put (o, "cpuLoad", std::round (s.cpuAvg * 10000.0) / 10000.0);
    put (o, "cpuPeak", std::round (s.cpuPeak * 10000.0) / 10000.0);
    const auto mc = rt.mcStats(); // DAW-MC2: graph workers and the worst level-barrier wait (EP-4)
    put (o, "workers", mc.workers);
    put (o, "parallelRuns", (juce::int64) mc.runs);
    put (o, "worstJoinUs", std::round ((double) mc.worstJoinNs / 100.0) / 10.0);
    return o;
}

// DAW-E6 (protocol 17) getPdc reply and DAW-E6-2 pdcChanged event body: graph ids and numbers only, never a path or name.
juce::var pdcJson (const mmrt::Controller& ctl)
{
    auto o = makeObject();
    put (o, "totalSamples", (int) ctl.pdcTotal());
    // 3589aa: the master chain's look-ahead (master limiter) delays the whole mix on top of the PDC total; outputSamples is the
    // live mix's full delay against the timeline (what video sync uses; the export drops exactly this many frames).
    put (o, "masterSamples", (int) ctl.masterLatency());
    put (o, "outputSamples", (int) ctl.outputLatency());
    put (o, "limited", ctl.pdcLimited());
    put (o, "replans", (juce::int64) ctl.pdcReplanCount());
    // Protocol 41 (R12b): low-latency record mode on/off and how late a live (monitored) signal is at the master before the
    // master chain and the device (live path latency in the mode, the PDC total otherwise).
    put (o, "lowLatency", ctl.lowLatency());
    put (o, "liveSamples", (int) ctl.liveLatency());
    juce::Array<juce::var> tracks;
    for (auto& [id, l] : ctl.trackLatencies())
    {
        auto t = makeObject();
        put (t, "track", juce::String (id));
        put (t, "latencySamples", (int) l);
        tracks.add (t);
    }
    o.getDynamicObject()->setProperty ("tracks", tracks);
    return o;
}

// ---- the device ----
class Engine : public juce::AudioIODeviceCallback
{
public:
    std::map<juce::String, std::unique_ptr<mmmidi::PortInput>> midiInputs;
    std::set<juce::String> selectedMidiInputs;
    double lastMidiInputPoll = 0;
    juce::var midiInputsJson()
    {
        auto o = makeObject(); juce::Array<juce::var> streams;
        for (const auto& pair : midiInputs)
        {
            const auto& input = *pair.second; auto s = makeObject();
            put (s, "id", input.id); put (s, "name", input.name);
            put (s, "selected", selectedMidiInputs.count (input.id) != 0);
            put (s, "open", input.isOpen()); put (s, "capturing", input.isCapturing());
            put (s, "interrupted", input.isInterrupted()); put (s, "pending", input.hasPending());
            put (s, "accepted", (juce::int64) input.acceptedCount()); put (s, "unsupported", (juce::int64) input.unsupportedCount()); put (s, "refused", (juce::int64) input.refusedCount());
            put (s, "timingMessages", (juce::int64) input.timingCount());
            { juce::Array<juce::var> held; for (int p = 0; p < 128; ++p) if (input.isHeld (p)) held.add (p); put (s, "heldNotes", held); }
            streams.add (s);
        }
        put (o, "streams", streams); return o;
    }
    std::string selectMidiInputs (const std::vector<juce::String>& ids)
    {
        if (rec.isRecording()) return "Stop recording before changing MIDI devices";
        for (const auto& pair : midiInputs) if (pair.second->isCapturing()) return "Stop MIDI capture before changing devices";
        const auto available = juce::MidiInput::getAvailableDevices();
        std::map<juce::String, std::unique_ptr<mmmidi::PortInput>> additions;
        std::set<juce::String> wanted (ids.begin(), ids.end());
        size_t stateBudget = 512;
        for (const auto& pair : midiInputs) stateBudget += size_t (pair.first.getNumBytesAsUTF8() + pair.second->name.getNumBytesAsUTF8()) * 6 + 900;
        for (const auto& id : ids)
        {
            const auto existing = midiInputs.find (id);
            if (existing != midiInputs.end() && existing->second->isOpen() && ! existing->second->isInterrupted()) continue;
            if (existing != midiInputs.end() && existing->second->hasPending()) return "Drain the interrupted MIDI events before reconnecting";
            const bool virtualTest = (testHooks && id == "mm-test-midi-input") || id == "mm-screen-keyboard";
            juce::String name;
            for (const auto& device : available) if (device.identifier == id) name = device.name;
            if (virtualTest) name = id == "mm-screen-keyboard" ? "On-screen keyboard" : "Test MIDI input (deterministic)";
            if (name.isEmpty()) return "Selected MIDI input is missing; no substitute was opened";
            stateBudget += size_t (id.getNumBytesAsUTF8() + name.getNumBytesAsUTF8()) * 6 + 900;
            if (stateBudget > 60000) return "MIDI input state exceeds protocol frame budget; existing inputs kept";
            if ((midiInputs.size() + additions.size() + 1) * sizeof (mmmidi::PortInput) > 16 * 1024 * 1024) return "MIDI inputs exceed the 16 MiB callback-memory budget";
            auto input = std::make_unique<mmmidi::PortInput> (id, name, hostNowNs);
            if (! input->open (virtualTest)) return "The selected MIDI input could not be opened; existing inputs kept";
            additions.emplace (id, std::move (input));
        }
        if (wanted == selectedMidiInputs && additions.empty()) return {};
        for (auto& pair : midiInputs) if (wanted.count (pair.first) == 0) pair.second->close();
        for (auto& pair : additions) midiInputs[pair.first] = std::move (pair.second);
        selectedMidiInputs = std::move (wanted);
        for (auto it = midiInputs.begin(); it != midiInputs.end();)
            if (! it->second->isOpen() && ! it->second->hasPending() && selectedMidiInputs.count (it->first) == 0) it = midiInputs.erase (it); else ++it;
        cancelMidi();
        return {};
    }
    void pollMidiInputs()
    {
        const auto now = juce::Time::getMillisecondCounterHiRes();
        if (now - lastMidiInputPoll < 1000 || midiInputs.empty()) return;
        lastMidiInputPoll = now;
        const auto devices = juce::MidiInput::getAvailableDevices();
        for (auto& pair : midiInputs)
        {
            auto& input = *pair.second;
            bool present = (testHooks && pair.first == "mm-test-midi-input") || pair.first == "mm-screen-keyboard";
            for (const auto& d : devices) if (d.identifier == pair.first) present = true;
            if (input.isOpen() && (! present || input.isInterrupted())) { input.disconnect(); cancelMidi(); }
        }
    }
    mmmidi::Handoff midi;
    // DAW-D8c checkpoint 2b: the optional instrument SourceHost. DORMANT: nothing publishes a host yet (the
    // authenticated instrumentPrepare/Activate path is checkpoint 4). With no host published the callback runs
    // exactly the old midi.process path. Control thread only, except HostSlot::with() in the audio callback.
    mmsynth::HostSlot instrumentHost;
    // R14xb: note-repeat settings (`noteRepeatSet`). Written by the control thread, read wait-free by the published host's
    // dispatch() in the audio callback. Kept across host replacement; default (never published) = off.
    mmrepeat::Cell noteRepeat;
    // The ONLY authorized MIDI cancel funnel (Stop/locate/device change/close). With a host published it bumps the
    // generation AND publishes it as the expected owner so sources panic and rebind once instead of latching muted.
    void cancelMidi() noexcept
    {
        if (auto* host = instrumentHost.controlHost()) host->cancelMidi(); else midi.cancel();
    }
    // Control thread. Builds a host over this engine's own Handoff (non-owning alias: the Engine owns its lifetime and
    // the slot is always unpublished before teardown). Returns null and sets error when unavailable.
    std::shared_ptr<mmsynth::SourceHost> createInstrumentHost (mmrt::Engine& graph, std::string& error)
    {
        return mmsynth::SourceHost::create (graph, std::shared_ptr<mmmidi::Handoff> (std::shared_ptr<void>(), &midi), midi.generation(), error);
    }
    bool publishInstrumentHost (std::shared_ptr<mmsynth::SourceHost> host) { return instrumentHost.publish (std::move (host)); }
    // Unpublish (mute), wait for any callback still inside the host, then reclaim retired graph storage.
    bool retireInstrumentHost (mmrt::Controller& ctl)
    {
        if (! instrumentHost.controlHost()) return true;
        auto host = instrumentHost.unpublish();
        if (! host) return false; // a callback is still inside: host stays owned and muted; retry
        host.reset(); ctl.reclaim(); return true;
    }
    mmmidi::OutputManager midiOutputs { midi, hostNowNs };
    mmrt::ClockSnap midiOutputAnchor;
    mmltc::Port ltc; // ST6b: LTC reader / leader on the device callback (LtcPort.h)
    std::atomic<int> midiOutputLatency { 0 };
    std::atomic<bool> midiAnchorValid { false };
    double lastMidiOutputPoll = 0;
    juce::var midiOutputsJson()
    {
        auto o = makeObject(); juce::Array<juce::var> streams;
        for (const auto& pair : midiOutputs.all())
        {
            const auto& port = *pair.second; auto s = makeObject();
            put (s, "id", port.id); put (s, "name", port.name); put (s, "handle", (juce::int64) port.handle);
            put (s, "selected", midiOutputs.isSelected (port.id)); put (s, "open", port.isOpen()); put (s, "failed", port.isFailed());
            put (s, "delivered", (juce::int64) port.deliveredCount()); put (s, "refused", (juce::int64) port.refusedCount());
            put (s, "panicGeneration", (juce::int64) port.acknowledgedPanic()); put (s, "maxLatenessNs", (juce::int64) port.latenessNs());
            streams.add (s);
        }
        put (o, "streams", streams); put (o, "generation", (juce::int64) midi.generation()); return o;
    }
    juce::var midiClockJson()
    {
        auto o = makeObject(); int64_t sample = 0, ns = 0; bool running = false;
        const bool valid = midiAnchorValid.load (std::memory_order_acquire) && (isOpen() || isNull()) && midiOutputAnchor.read (sample, ns, running);
        put (o, "valid", valid); put (o, "sample", (juce::int64) sample); put (o, "hostTimeNs", (juce::int64) ns);
        put (o, "sampleRate", rt->sampleRate()); put (o, "outputLatencySamples", midiOutputLatency.load (std::memory_order_relaxed));
        put (o, "nowHostNs", (juce::int64) hostNowNs()); return o;
    }
    juce::var midiStatusJson()
    {
        auto o = makeObject();
        put (o, "clock", (juce::int64) midi.outputClock());
        put (o, "consumed", (juce::int64) midi.consumedEvents());
        put (o, "late", (juce::int64) midi.lateEvents());
        put (o, "refused", (juce::int64) midi.refusedBatches());
        put (o, "observerDropped", (juce::int64) midi.observerDropped());
        put (o, "generation", (juce::int64) midi.generation());
        put (o, "appliedGeneration", (juce::int64) midi.acknowledgedGeneration());
        put (o, "cancelled", (juce::int64) midi.cancelledEvents());
        put (o, "productionConsumer", midiOutputs.hasConsumer());
        return o;
    }
    bool isOpen() const { return device != nullptr; }
    bool isDisconnected() const { return disconnected; }
    bool tone() const { return toneOn.load(); }
    // HW-SCARLETT-2f: the dropout count everything reports. WASAPI shared goes through mmxrun::Filter (JUCE's raw counter flags
    // ~12 discontinuities/s on a healthy Focusrite shared 441); every other backend reports the device counter as before.
    // Control thread only; refreshed once per tick by pollXruns().
    int xruns() const { return device != nullptr ? shownXruns : 0; }
    void pollXruns()
    {
        if (device == nullptr) { shownXruns = 0; return; }
        const int raw = std::max (0, device->getXRunCount());
        if (xrunFiltered && rt != nullptr)
            shownXruns = xrunFilter.poll (raw, rt->blocksRendered(), juce::Time::getMillisecondCounterHiRes());
        else
            shownXruns = raw;
    }
    mmxrun::Filter xrunFilter;
    bool xrunFiltered = false;
    int shownXruns = 0;
    int bufferFrames() const { return device != nullptr ? device->getCurrentBufferSizeSamples() : (nullOpen ? nullBuf : 0); }
    uint32_t perfAskedAt = 0; // DAW-E6c: last getPerf (ms counter); per-node timing switches off 3 s after it
    bool testHooks = false;
    // DAW-D8c 7d-i: product capability for instrument sources, independent of --test-hooks (which also enables virtual MIDI
    // test devices and test recording). Set only by --instruments or --test-hooks.
    bool instrumentsEnabled = false;
    // R12b: the sampler stream pool (owned by the control loop's StreamBroker, which outlives the engine's audio callbacks:
    // set when the pool is created, never cleared while the service runs). Audio thread: advance() only.
    std::atomic<mmstream::BlockPool*> streamPool { nullptr };
    bool retainTestRecording = true; // hash fixtures retain pulled samples; long soaks use the production queue
    bool unplugged = false; // simulated, test hook only
    mmrt::Engine* rt = nullptr; // graph, transport, mixing (RtEngine.h); outlives the device
    mmrt::Controller* ctl = nullptr; // control-thread owner of the track model (MX-1 meters); set once at start
    uint64_t lastPdcReplans = 0;     // DAW-E6-2: re-plans already announced with pdcChanged
    int32_t lastPdcOutput = 0;       // 3589aab: output latency (PDC + master chain + master plugins) already announced
    PluginSlots plugins;             // DAW-E3a2 hosted plugin slots (control thread)
    bool clockRunning() const { return device != nullptr || nullOpen; }
    int clockRate() const { return device != nullptr ? lastSr : nullRate; }
    int clockFrames() const { return device != nullptr ? device->getCurrentBufferSizeSamples() : nullBuf; }
    bool fallbackToNull = true; // device lost -> keep the clock running on the null device instead of stopping
    juce::String master { "audio" };
    int requestedWorkers = 0; // DAW-MC2: graph worker threads asked for (setEngineWorkers); 0 = single thread (default)

    ~Engine() { recHalt(); stopNull(); }

    // DAW-MC2. Control thread, only while nothing drives the engine (just before a device / the null clock starts, or when idle):
    // builds or removes the graph worker pool to match requestedWorkers. Output is bit-identical for any count.
    void applyWorkers()
    {
        if (rt == nullptr || rt->driven() || rt->workerCount() == requestedWorkers) return;
        if (requestedWorkers <= 0) rt->setWorkerHost (nullptr);
        else rt->setWorkerHost (std::make_unique<mmrt::GraphWorkers> (*rt, requestedWorkers));
    }

    // ---- multitrack input recording (DAW-C2b). The callback calls rec.process()/mixMonitor() only (RecEngine.h); a writer thread
    // drains the rings into the sink. Until the crash-safe capture sink exists (DAW-C5) the sink is a bounded memory buffer that
    // only a test-hooks service may start. ----
    mmrec::RecEngine rec;
    mmmon::MonitorMix mon; // MX-2b: input monitoring, cue mixes, talkback (header-only, atomics; the callback calls process() only)
    mmmon::CalibrationStage calibration; // IMM-calibration: N-speaker trim / delay / test burst at the device write (inactive = stereo path)
    mmmon::SpeakerStage speakers; // R12b-monitoring: speaker map / trim / delay / bass management at the device write (identity = old write)
    int monExtraFrames[mmmon::kMaxSources] = {}; // control thread only: plugin latency on the monitored path, as told by the client
    static constexpr size_t kSinkFloats = (size_t) 1 << 24; // 64 MiB shared by all tracks, test sink only
    std::vector<std::vector<float>> sink;
    size_t sinkCapFloats = 0;
    std::atomic<uint64_t> sinkDropped { 0 };
    // DAW-C5: the sink is a bounded queue that main empties with recPull (the service never writes captured audio to disk). In
    // test-hooks mode pulled frames stay in the vectors so recSinkRead can still hash the whole take. sinkMx guards sink/sinkPulled
    // between the writer thread, recPull and recSinkRead (never the audio callback).
    std::mutex sinkMx;
    std::vector<uint64_t> sinkPulled; // frames already handed out per track
    std::vector<char> sinkFull;       // 1 once a track's queue overflowed (the rest of that take is dropped)
    int64_t recStartPos = 0;
    int64_t recWindowOrigin = 0;
    std::vector<int> sinkTakesSent;   // takes already reported by recPull, per track (sinkMx)
    // R12b-resampling-b record sources (control thread): per configured recording track the source id ("" device inputs,
    // "@master", or a graph track id), the track a master print leaves out of the mix, and the tap latency latched at recStart
    // (samples the recorded signal is late against the playhead: placement compensation instead of the device round trip).
    std::vector<std::string> recSourceIds, recSilenceIds;
    std::vector<int32_t> recTapLatencyAtStart;
    const float* recTapPtrs[mmrec::kTapChannels] = {}; // audio thread: this chunk's tap channels (RecEngine::process)

    // Control thread. Resolves the internal sources to engine slots, starts the taps (for the meters; the silence of a master
    // print waits for recStart) and configures the recorder. Nothing changes when a source is not in the playing project.
    std::string recConfigure (std::vector<mmrec::RecEngine::TrackConfig> tracks, const std::vector<std::string>& sources, const std::vector<std::string>& silence)
    {
        if (rec.isRecording()) return "cannot reconfigure while recording";
        std::vector<std::string> tapIds;
        for (size_t k = 0; k < tracks.size() && k < sources.size(); ++k)
        {
            const auto& id = sources[k];
            if (id.empty() || id == "@master") continue;
            const int slot = ctl != nullptr ? ctl->nodeOf (id) : -1;
            if (slot < 0 || slot >= mmrt::kMaxTracks) return "a record source is not in the playing project";
            tracks[k] = mmrec::RecEngine::TrackConfig::fromTap (slot);
            if (std::find (tapIds.begin(), tapIds.end(), id) == tapIds.end()) tapIds.push_back (id);
        }
        for (const auto& s : silence)
            if (! s.empty() && std::find (tapIds.begin(), tapIds.end(), s) != tapIds.end()) return "a track recorded elsewhere cannot be silenced";
        const auto previousTaps = activeTapIds();
        if (ctl != nullptr)
            if (auto e = ctl->setRecordTaps (tapIds, {}); ! e.empty()) return e;
        if (auto e = rec.configure (tracks, inputCount()); ! e.empty())
        {
            if (ctl != nullptr) ctl->setRecordTaps (previousTaps, {}); // the old recorder setup stays: so do its taps
            return e;
        }
        recSourceIds = sources;
        recSilenceIds = silence;
        recSourceIds.resize (tracks.size());
        recSilenceIds.resize (tracks.size());
        recTapLatencyAtStart.assign (tracks.size(), 0);
        return {};
    }
    std::vector<std::string> activeTapIds() const
    {
        std::vector<std::string> ids;
        for (const auto& id : recSourceIds)
            if (! id.empty() && id != "@master" && std::find (ids.begin(), ids.end(), id) == ids.end()) ids.push_back (id);
        return ids;
    }
    // Control thread: taps stay (meters), every master-print silence ends. After a take and after a refused start.
    void recEndSilence()
    {
        if (ctl != nullptr) ctl->setRecordTaps (activeTapIds(), {});
    }

    int inputCount() const { return device != nullptr ? devIn : (nullOpen ? nullInCh.load() : 0); }

    // Test hook: the null clock now carries a deterministic input signal (mmrec test pattern, exact in float32). DAW-D18b: also on the
    // paced (real-time) null clock opened with manual=false, so a capture can run against wall time; never on a device-loss fallback.
    // The pattern restarts at 0 through `nullInRestart`, consumed by whichever thread drives the clock (no shared write of nullInPos).
    std::string setNullInput (int ch)
    {
        if (! nullOpen || nullFallback) return "no null clock is open";
        if (rec.isRecording()) return "recording is running";
        nullInCh.store (ch, std::memory_order_release);
        nullInRestart.store (true, std::memory_order_release);
        return {};
    }

    // Fills the null clock's test inputs for `n` frames (n <= kNullChunk) on the thread that drives the clock; returns the channel count.
    int fillNullInputs (const float** ins, int n) noexcept
    {
        if (nullInRestart.exchange (false, std::memory_order_acq_rel)) nullInPos = 0;
        const int ich = nullInCh.load (std::memory_order_acquire);
        for (int c = 0; c < ich; ++c)
        {
            float* b = nullInBuf.data() + (size_t) c * (size_t) kNullChunk;
            for (int i = 0; i < n; ++i)
                b[i] = (float) ((int) (((nullInPos + i) * 7 + c * 13) % 2048) - 1024) / 2048.0f; // = nullInputSample() in audioProtocol.ts
            ins[c] = b;
        }
        nullInPos += n;
        return ich;
    }

    // DAW-C11: `w` is the record window; without one the take records everything from the transport position (origin = playhead).
    std::string recStart (int& armed, const mmrec::RecEngine::Window* w, bool originGiven)
    {
        if (rec.isRecording() || recWriter.joinable()) return "already recording";
        if (rec.trackCount() == 0) return "no recording tracks are configured";
        if (! (isOpen() || nullOpen)) return "no device or clock is open";
        {
            mmrec::RecEngine::Window win = w != nullptr ? *w : mmrec::RecEngine::Window();
            if (w == nullptr || ! originGiven) win.origin = rt->publishedPlayhead();
            const auto e = rec.setWindow (win);
            if (! e.empty()) return e;
            recWindowOrigin = win.origin;
        }
        {
            std::lock_guard<std::mutex> lk (sinkMx);
            sink.assign ((size_t) rec.trackCount(), {});
            sinkPulled.assign ((size_t) rec.trackCount(), 0);
            sinkFull.assign ((size_t) rec.trackCount(), 0);
            sinkTakesSent.assign ((size_t) rec.trackCount(), 0);
        }
        sinkCapFloats = kSinkFloats / (size_t) rec.trackCount();
        for (auto& s : sink) s.reserve (std::min (sinkCapFloats, (size_t) 1 << 20));
        sinkDropped = 0;
        // R12b-resampling-b: every internal source must still be the slot it was configured with (a removed or replaced track is
        // never recorded in its place); armed master prints leave their own track out of the mix for the take.
        {
            std::vector<std::string> silence;
            for (int ti = 0; ti < rec.trackCount() && ti < (int) recSourceIds.size(); ++ti)
            {
                const auto& id = recSourceIds[(size_t) ti];
                if (! id.empty() && id != "@master" && (ctl == nullptr || ctl->nodeOf (id) != rec.tapOf (ti)))
                    return "a record source left the project: choose the source again";
                if (! recSilenceIds[(size_t) ti].empty() && rec.isArmed (ti)) silence.push_back (recSilenceIds[(size_t) ti]);
            }
            if (ctl != nullptr)
                if (auto e = ctl->setRecordTaps (activeTapIds(), silence); ! e.empty()) return e;
            recTapLatencyAtStart.assign ((size_t) rec.trackCount(), 0);
            for (int ti = 0; ti < rec.trackCount() && ti < (int) recSourceIds.size(); ++ti)
                if (rec.tapOf (ti) >= 0 && ctl != nullptr)
                    recTapLatencyAtStart[(size_t) ti] = std::max<int32_t> (0, ctl->recordTapLatency (recSourceIds[(size_t) ti]));
        }
        recStartPos = rt->publishedPlayhead();
        armed = rec.start();
        if (armed == 0) { recEndSilence(); return "no track is armed"; }
        recWriterStop = false;
        recWriter = std::thread ([this] {
            for (;;)
            {
                const bool last = recWriterStop.load();
                drainAll();
                if (last) break;
                Sleep (3);
            }
        });
        return {};
    }

    // Stops the audio side, waits for the block in flight, then lets the writer drain everything and exit.
    void recHalt()
    {
        rec.stop();
        rec.quiesce();
        if (recWriter.joinable())
        {
            recWriterStop = true;
            recWriter.join();
        }
    }

    void drainAll()
    {
        for (int ti = 0; ti < rec.trackCount() && ti < (int) sink.size(); ++ti)
            rec.drain (ti, [&] (const float* p, size_t frames, int nc) {
                std::lock_guard<std::mutex> lk (sinkMx);
                auto& s = sink[(size_t) ti];
                const size_t room = sinkCapFloats > s.size() ? sinkCapFloats - s.size() : 0;
                // Once a track's queue overflowed, the rest of that take is dropped (counted) so what main pulls is always a gapless prefix.
                const size_t take = sinkFull[(size_t) ti] ? 0 : std::min (frames, room / (size_t) nc);
                s.insert (s.end(), p, p + take * (size_t) nc);
                if (take < frames) { sinkFull[(size_t) ti] = 1; sinkDropped.fetch_add ((uint64_t) (frames - take)); }
            });
    }

    // MX-2b monitorStatus: monitoring state, latency (device input + output + the extra the client reported for the monitored path)
    // and the warnings to show before / while monitoring. Control thread only; numbers and ids, never a name or path.
    juce::var monitorStatusJson()
    {
        auto o = makeObject();
        int inFrames = 0, outFrames = 0;
        const bool sameDevice = device != nullptr && choice.inputId.isNotEmpty() && choice.inputId == choice.outputId;
        if (device != nullptr)
        {
            outFrames = std::max (0, device->getOutputLatencyInSamples());
            inFrames = choice.inputId.isNotEmpty() ? std::max (0, device->getInputLatencyInSamples()) : 0;
        }
        int extra = 0;
        juce::Array<juce::var> sources;
        for (int s = 0; s < mmmon::kMaxSources; ++s)
        {
            if (mon.sourceInputL (s) < 0 && mon.sourceMode (s) == mmmon::Mode::Off) continue;
            auto so = makeObject();
            put (so, "source", s);
            put (so, "mode", mon.sourceMode (s) == mmmon::Mode::Off ? "off" : (mon.sourceMode (s) == mmmon::Mode::Auto ? "auto" : "manual"));
            put (so, "monitoring", mon.sourceMonitoring (s));
            if (mon.sourceMonitoring (s)) extra = std::max (extra, monExtraFrames[s]);
            sources.add (so);
        }
        const double sr = rt != nullptr ? (double) rt->sampleRate() : 0.0;
        const auto lat = mmmon::monitoringLatency (inFrames, outFrames, extra, sr);
        auto l = makeObject();
        put (l, "inputMs", std::round (lat.inputMs * 10.0) / 10.0);
        put (l, "outputMs", std::round (lat.outputMs * 10.0) / 10.0);
        put (l, "extraMs", std::round (lat.extraMs * 10.0) / 10.0);
        put (l, "totalMs", std::round (lat.totalMs * 10.0) / 10.0);
        o.getDynamicObject()->setProperty ("latency", l);
        o.getDynamicObject()->setProperty ("sources", sources);
        const bool any = mon.anyMonitoring();
        put (o, "active", any);
        put (o, "talkback", mon.talkbackActive());
        const bool feedback = mon.feedbackTripped(); // MX-2i cp2: latched until a monitorSection { clearFeedback: true }
        put (o, "feedback", feedback);
        juce::Array<juce::var> warnings;
        for (auto& w : mmmon::MonitorMix::warnings (sameDevice, mon.anyMonitoring(), any)) warnings.add (juce::String (w));
        if (feedback) warnings.add (juce::String ("Feedback detected: the speakers were muted. Lower the level or use headphones, then resume."));
        o.getDynamicObject()->setProperty ("warnings", warnings);
        return o;
    }

    juce::var recStatusJson (bool resetPeak)
    {
        auto o = makeObject();
        put (o, "recording", rec.isRecording());
        put (o, "deviceInputs", inputCount());
        put (o, "samplePosition", (juce::int64) rt->publishedPlayhead());
        put (o, "startPosition", (juce::int64) recStartPos);
        put (o, "recPosition", (juce::int64) rec.position());   // DAW-C11: the recorder's timeline position (may be negative in a count-in)
        put (o, "recOrigin", (juce::int64) recWindowOrigin);
        put (o, "loopCycle", (juce::int64) rec.loopCycle());
        put (o, "sinkDroppedFrames", (juce::int64) sinkDropped.load());
        juce::Array<juce::var> tracks;
        for (int ti = 0; ti < rec.trackCount(); ++ti)
        {
            const auto s = rec.status (ti, resetPeak);
            auto t = makeObject();
            put (t, "armed", rec.isArmed (ti));
            put (t, "gain", (double) rec.gain (ti));
            put (t, "monitor", rec.monitorMode (ti) == mmrec::MonitorMode::Software ? "software" : "off");
            put (t, "peak", (double) s.peak);
            put (t, "clipped", s.clipped);
            put (t, "clippedSamples", (juce::int64) s.clippedSamples);
            put (t, "recordedFrames", (juce::int64) s.recordedFrames);
            put (t, "lostFrames", (juce::int64) s.lostFrames);
            if (rec.isRecordSafe (ti)) put (t, "recordSafe", true);
            if (rec.recordOnSignal (ti)) { put (t, "recordOnSignal", true); put (t, "waitingForSignal", rec.waitingForSignal (ti)); }
            // R12b-resampling-b: an internal source records no device latency; its own lateness (latched at recStart) is the
            // placement compensation of its takes.
            if (rec.tapOf (ti) >= 0)
            {
                put (t, "source", rec.tapOf (ti) == mmrec::kTapMaster ? "master" : "track");
                put (t, "tapLatency", (int) (ti < (int) recTapLatencyAtStart.size() ? recTapLatencyAtStart[(size_t) ti] : 0));
            }
            tracks.add (t);
        }
        put (o, "tracks", juce::var (tracks));
        if (ctl != nullptr && ctl->recordTapLost()) put (o, "sourceLost", true); // a recorded source left the project mid-take
        return o;
    }

    // DAW-C5: hands out up to `maxFrames` queued frames of one track (a reply stays under the 64 KiB JSON limit: <= 8000 floats).
    juce::var recPull (int ti, int64_t maxFrames)
    {
        auto o = makeObject();
        std::lock_guard<std::mutex> lk (sinkMx);
        const int nc = ti >= 0 && ti < rec.trackCount() ? rec.channels (ti) : 0;
        size_t take = 0;
        uint64_t offset = 0;
        size_t remaining = 0;
        std::vector<uint8_t> bytes;
        if (nc > 0 && ti < (int) sink.size())
        {
            auto& s = sink[(size_t) ti];
            const bool retain = testHooks && retainTestRecording;
            const size_t base = retain ? (size_t) (sinkPulled[(size_t) ti] * (uint64_t) nc) : 0;
            const size_t queued = (s.size() - base) / (size_t) nc;
            take = std::min<size_t> ({ queued, (size_t) maxFrames, (size_t) (8000 / nc) });
            offset = sinkPulled[(size_t) ti];
            bytes.resize (take * (size_t) nc * 4);
            if (take > 0) std::memcpy (bytes.data(), s.data() + base, bytes.size()); // little-endian float32 on every supported host
            sinkPulled[(size_t) ti] += take;
            if (! retain) s.erase (s.begin(), s.begin() + (std::ptrdiff_t) (take * (size_t) nc));
            remaining = queued - take;
        }
        put (o, "offset", (juce::int64) offset);
        put (o, "frames", (juce::int64) take);
        put (o, "channels", nc);
        put (o, "data", juce::Base64::toBase64 (bytes.data(), bytes.size()));
        put (o, "remaining", (juce::int64) remaining);
        // DAW-C11: take boundaries not reported yet (each once, in order): `startFrame` is the stream frame (the `offset` scale),
        // `timelinePos` the project sample of that frame. A reply stays small (at most 32 entries; the rest comes with the next pull).
        juce::Array<juce::var> takes;
        if (ti >= 0 && ti < (int) sinkTakesSent.size())
        {
            const int total = rec.takeCount (ti);
            int& sent = sinkTakesSent[(size_t) ti];
            for (; sent < total && takes.size() < 32; ++sent)
            {
                const auto info = rec.takeInfo (ti, sent);
                auto t = makeObject();
                put (t, "startFrame", (juce::int64) info.startFrame);
                put (t, "timelinePos", (juce::int64) info.timelinePos);
                put (t, "cycle", (juce::int64) info.cycle);
                takes.add (t);
            }
            put (o, "takesLeft", total - sent);
            put (o, "takesOverflow", rec.takesOverflowed (ti));
        }
        put (o, "takes", juce::var (takes));
        put (o, "dropped", (juce::int64) sinkDropped.load());
        put (o, "recording", rec.isRecording());
        return o;
    }

    // MU-7b tuner tap: the callback copies device input channel 0 into a fixed ring while the tap is on (atomic stores only, no allocation,
    // lock or IPC); the control thread reads the newest frames. Analysis only: nothing is monitored (never mixed into the output) or stored.
    static constexpr size_t kTapRing = 8192;
    std::array<std::atomic<float>, kTapRing> tapRing {};
    std::atomic<uint64_t> tapW { 0 };
    std::atomic<bool> tapOn { false };
    uint64_t tapBase = 0;

    void tunerTap (bool on)
    {
        if (on == tapOn.load()) return;
        tapBase = tapW.load (std::memory_order_acquire); // frames before this belong to an earlier session
        tapOn.store (on, std::memory_order_release);
    }

    void tapWrite (const float* ch0, int n) noexcept
    {
        const uint64_t w = tapW.load (std::memory_order_relaxed);
        for (int i = 0; i < n; ++i) tapRing[(size_t) ((w + (uint64_t) i) & (kTapRing - 1))].store (ch0 != nullptr ? ch0[i] : 0.0f, std::memory_order_relaxed);
        tapW.store (w + (uint64_t) n, std::memory_order_release);
    }

    juce::var tunerRead (int maxFrames)
    {
        auto o = makeObject();
        std::vector<float> v;
        uint64_t w1 = 0;
        const bool on = tapOn.load (std::memory_order_acquire);
        for (int attempt = 0; on && attempt < 3; ++attempt)
        {
            w1 = tapW.load (std::memory_order_acquire);
            const uint64_t sinceOn = w1 > tapBase ? w1 - tapBase : 0;
            const size_t take = (size_t) std::min<uint64_t> ({ sinceOn, (uint64_t) maxFrames, (uint64_t) (kTapRing / 2) });
            v.assign (take, 0.0f);
            for (size_t i = 0; i < take; ++i) v[i] = tapRing[(size_t) ((w1 - take + i) & (kTapRing - 1))].load (std::memory_order_relaxed);
            const uint64_t w2 = tapW.load (std::memory_order_acquire);
            if (w2 - (w1 - take) <= kTapRing) break; // the writer did not lap the part we copied
            v.clear();
        }
        put (o, "on", on);
        put (o, "sampleRate", sr);
        put (o, "frames", (juce::int64) v.size());
        put (o, "position", (juce::int64) w1);
        put (o, "data", juce::Base64::toBase64 (v.data(), v.size() * 4)); // little-endian float32 on every supported host
        return o;
    }

    // ---- DAW-GAP-MT1: master loudness (control thread only) ----
    // The audio thread copies its final output into rt->masterTap; here (tick / loudnessRead) the copy is drained into the
    // BS.1770 meter. Nothing of this runs on the audio thread.
    mmloud::Meter loud;
    std::vector<float> loudBuf;
    bool loudOn = false;
    uint64_t loudDropsBase = 0, loudDroppedBase = 0; // tap counters at the last reset

    void loudnessReset()
    {
        if (rt == nullptr) return;
        rt->masterTap.clear();
        loud.prepare (rt->sampleRate());
        scopes.prepare (rt->sampleRate());
        loudDropsBase = rt->masterTap.drops.load();
        loudDroppedBase = rt->masterTap.droppedFrames.load();
    }

    void loudnessTap (bool on)
    {
        if (rt == nullptr || on == loudOn) return;
        if (on)
        {
            if (loudBuf.empty()) loudBuf.assign (2 * 8192, 0.0f);
            rt->enableMasterTap (true); // allocates the ring on first use (control thread)
            loudnessReset();
        }
        else rt->enableMasterTap (false);
        loudOn = on;
    }

    // Bounded per call: at most the ring's size is drained, so a tick never spins on a producer that keeps writing.
    void drainLoudness()
    {
        if (! loudOn || rt == nullptr) return;
        if (rt->sampleRate() != loud.sampleRate()) loudnessReset(); // the device changed rate: a new measurement
        for (uint32_t total = 0; total < mmrt::MeterTap::kFrames;)
        {
            const int n = rt->masterTap.read (loudBuf.data(), 8192);
            if (n <= 0) break;
            loud.process (loudBuf.data(), n);
            scopes.process (loudBuf.data(), n);
            total += (uint32_t) n;
        }
    }

    juce::var loudnessJson()
    {
        drainLoudness();
        auto o = makeObject();
        const auto num = [] (double v) { return std::isfinite (v) ? juce::var (std::round (v * 1000.0) / 1000.0) : juce::var(); }; // -inf (silence) = null
        const auto r = loud.read();
        put (o, "on", loudOn);
        put (o, "sampleRate", (int) std::lround (loud.sampleRate()));
        put (o, "oversampling", loud.oversampling());
        put (o, "momentary", num (r.momentary));
        put (o, "shortTerm", num (r.shortTerm));
        put (o, "integrated", num (r.integrated));
        put (o, "lra", num (r.lra));
        put (o, "momentaryMax", num (r.momentaryMax));
        put (o, "shortTermMax", num (r.shortTermMax));
        put (o, "truePeakL", num (mmloud::dbOf (r.truePeak[0])));
        put (o, "truePeakR", num (mmloud::dbOf (r.truePeak[1])));
        put (o, "samplePeakL", num (mmloud::dbOf (r.samplePeak[0])));
        put (o, "samplePeakR", num (mmloud::dbOf (r.samplePeak[1])));
        put (o, "frames", (juce::int64) r.frames);
        put (o, "drops", (juce::int64) (rt != nullptr ? rt->masterTap.drops.load() - loudDropsBase : 0));
        put (o, "droppedFrames", (juce::int64) (rt != nullptr ? rt->masterTap.droppedFrames.load() - loudDroppedBase : 0));
        put (o, "scopes", scopesJson());
        return o;
    }

    // Mastering scopes from the same drained tap (MeterScopes.h). Levels dBFS (sine RMS), null = silence/undefined.
    // peakL/peakR cover the interval since the previous reading.
    mmscope::Scopes scopes;
    juce::var scopesJson()
    {
        auto o = makeObject();
        const auto num = [] (double v, double q) { return std::isfinite (v) ? juce::var (std::round (v * q) / q) : juce::var(); };
        const auto s = scopes.read();
        const auto p = scopes.takePeaks();
        put (o, "rmsL", num (s.rmsL, 100.0));
        put (o, "rmsR", num (s.rmsR, 100.0));
        put (o, "mid", num (s.mid, 100.0));
        put (o, "side", num (s.side, 100.0));
        put (o, "vuL", num (s.vuL, 100.0));
        put (o, "vuR", num (s.vuR, 100.0));
        put (o, "peakL", num (mmloud::dbOf (p[0]), 100.0));
        put (o, "peakR", num (mmloud::dbOf (p[1]), 100.0));
        put (o, "correlation", num (s.correlation, 1000.0));
        put (o, "correlationMin", num (s.correlationMin, 1000.0));
        put (o, "balance", num (s.balance, 1000.0));
        juce::Array<juce::var> bands;
        for (double b : s.bands) bands.add (num (b, 10.0));
        put (o, "bands", bands);
        juce::Array<juce::var> gonio;
        scopes.forEachGonioPoint ([&] (float side, float mid) { gonio.add (num (side, 1000.0)); gonio.add (num (mid, 1000.0)); });
        put (o, "gonio", gonio);
        return o;
    }

    // Test hook: what the memory sink holds for one track (frames, FNV-1a over the float bits, peak).
    juce::var recSinkRead (int ti)
    {
        auto o = makeObject();
        uint64_t hash = 1469598103934665603ull;
        double peak = 0.0;
        size_t frames = 0;
        std::lock_guard<std::mutex> lk (sinkMx);
        if (ti >= 0 && ti < (int) sink.size())
        {
            const int nc = rec.channels (ti);
            for (float v : sink[(size_t) ti])
            {
                uint32_t bits;
                std::memcpy (&bits, &v, 4);
                hash = (hash ^ bits) * 1099511628211ull;
                peak = std::max (peak, (double) std::abs (v));
            }
            frames = nc > 0 ? sink[(size_t) ti].size() / (size_t) nc : 0;
        }
        put (o, "frames", (juce::int64) frames);
        put (o, "floatHash", juce::String::toHexString ((juce::int64) hash));
        put (o, "peak", peak);
        return o;
    }

    // ---- null device: a clock with no hardware (silent). Paced = a thread plays the audio thread's part at real time;
    // manual (test hooks) = it moves only with advance(), so tests are exact and independent of the machine's speed. ----
    bool isNull() const { return nullOpen; }
    bool isNullManual() const { return nullOpen && nullManual; }
    bool isNullFallback() const { return nullOpen && nullFallback; }

    void stopNull()
    {
        if (nullThread.joinable())
        {
            nullStop = true;
            nullThread.join();
            nullStop = false;
            rt->setDriven (false);
        }
        nullOpen = nullManual = nullFallback = false;
        nullLoopback = -1;
    }

    // ---- DAW-ASIO2c §5: measured round trip. Plays the impulse once on the open output pair and records input 1 for impulse
    // + 1 s (RoundTripCapture: lock-free on the audio thread). Main correlates the recording (findRoundTrip in audioRoundTrip.ts).
    // Control thread only; it waits here (a manual null clock is advanced by this thread instead). ----
    // outputChannel (R12b-hardware-inserts ping): the pair outputChannel, outputChannel + 1 carries the impulse instead of 1 + 2.
    std::string measureRoundTrip (int inputChannel = 1, int outputChannel = 1)
    {
        if (! isOpen() && ! nullOpen) return "no device or clock is open";
        if (rec.isRecording()) return "recording is running";
        const int rate = isOpen() ? lastSr : nullRate;
        return runCapture (mmdev::kImpulseLength + rate, inputChannel, nullptr, rate, outputChannel);
    }

    // Acoustic Space Designer (protocol 29): plays the room sweep once and records `inputChannel` for sweep + tail. Main
    // deconvolves the recording (spaceMeasure.ts); the chunks are read like the round trip's. Control thread only.
    std::string measureSweep (double startHz, double endHz, double seconds, double level, double tailSeconds, int inputChannel)
    {
        if (! isOpen() && ! nullOpen) return "no device or clock is open";
        if (rec.isRecording()) return "recording is running";
        const int rate = isOpen() ? lastSr : nullRate;
        const auto bad = mmdev::sweepProblem (startHz, endHz, seconds, level, tailSeconds, rate);
        if (bad.isNotEmpty()) return bad.toStdString();
        const auto sweep = mmdev::sweepSignal (startHz, endHz, seconds, level, rate);
        return runCapture ((int) sweep.size() + (int) std::floor (tailSeconds * rate + 0.5), inputChannel, &sweep, rate);
    }

    // Shared by both measurements: prepares the lock-free capture, runs it to the end (or a deadline) and keeps the recording.
    std::string runCapture (int frames, int inputChannel, const std::vector<float>* signal, int rate, int outputChannel = 1)
    {
        roundTripInputIdx.store (std::max (0, inputChannel - 1), std::memory_order_relaxed);
        roundTripOutputIdx.store (std::clamp (outputChannel - 1, 0, mmdsp::kHwCh - 1), std::memory_order_relaxed);
        roundTrip.disarm();
        roundTrip.prepare (frames, isNull() ? nullLoopback : -1, signal);
        roundTripRate = rate;
        roundTripValid = false;
        roundTrip.arm();
        if (isNullManual()) advance (roundTrip.frames() + std::max (nullBuf, 1));
        else
        {
            const auto deadline = juce::Time::getMillisecondCounter() + 2500u + (uint32_t) (1000.0 * roundTrip.frames() / std::max (1, rate));
            while (! roundTrip.finished() && juce::Time::getMillisecondCounter() < deadline)
            {
                Sleep (5);
                if (needsMessagePump())
                {
                    MSG m;
                    for (int i = 0; i < 64 && PeekMessageW (&m, nullptr, 0, 0, PM_REMOVE); ++i)
                        if (m.message != WM_QUIT) { TranslateMessage (&m); DispatchMessageW (&m); }
                }
            }
        }
        const bool ok = roundTrip.finished();
        roundTrip.disarm();
        if (! ok) return "the device did not run the measurement (no audio callbacks)";
        roundTripValid = true;
        return {};
    }

    // Up to 8000 frames of the last recording from `offset` (a reply stays under the 64 KiB JSON limit), float32 base64.
    juce::var roundTripChunk (int64_t offset)
    {
        auto o = makeObject();
        const auto& r = roundTrip.recording();
        const int64_t total = roundTripValid ? (int64_t) roundTrip.frames() : 0;
        const int64_t from = std::min (std::max<int64_t> (0, offset), total);
        const int64_t take = std::min<int64_t> (8000, total - from);
        put (o, "frames", (juce::int64) total);
        put (o, "sampleRate", roundTripRate);
        put (o, "offset", (juce::int64) from);
        put (o, "count", (juce::int64) take);
        put (o, "data", take > 0 ? juce::Base64::toBase64 (r.data() + from, (size_t) take * 4) : juce::String()); // little-endian float32
        return o;
    }
    bool hasRoundTrip() const { return roundTripValid; }

    void startNull (int rate, int bufferFrames, bool manualClock, bool fallback, int loopbackDelay = -1)
    {
        stopNull();
        nullLoopback = fallback ? -1 : loopbackDelay;
        nullRate = rate;
        nullBuf = bufferFrames;
        nullManual = manualClock;
        nullFallback = fallback;
        nullOpen = true;
        sr = (double) rate;
        midiOutputLatency.store (0, std::memory_order_relaxed);
        midiAnchorValid.store (false, std::memory_order_release);
        phase = 0.0;
        toneOn = false;
        toneGain = 0.0f;
        nullA.assign ((size_t) kNullChunk, 0.0f);
        nullB.assign ((size_t) kNullChunk, 0.0f);
        nullInBuf.assign ((size_t) kNullChunk * mmrec::kMaxTrackChannels, 0.0f);
        nullInCh.store (0);
        nullInRestart.store (false);
        nullInPos = 0;
        rt->setSampleRate ((double) rate);
        ltc.setSampleRate ((double) rate); // ST6b
        applyWorkers();
        plugins.onClock (rate, bufferFrames); // DAW-E3a2: before the null thread runs
        if (! manualClock)
        {
            rt->setDriven (true); // from here the null thread is the only consumer of the command queue
            nullThread = std::thread ([this] { runNull(); });
        }
        publishNow();
    }

    // Test hook: moves the manual null clock by exactly `frames` (in blocks of the opened buffer size).
    void advance (int64_t frames)
    {
        float* outs[2] = { nullA.data(), nullB.data() };
        const juce::AudioIODeviceCallbackContext ctx {};
        while (frames > 0)
        {
            const int n = (int) std::min<int64_t> (frames, (int64_t) std::min (nullBuf, kNullChunk));
            const float* ins[mmrec::kMaxTrackChannels] = {};
            const int ich = fillNullInputs (ins, n);
            audioDeviceIOCallbackWithContext (ich > 0 ? ins : nullptr, ich, outs, 2, n, ctx);
            frames -= n;
        }
    }

    // Publishes the current position (a block of zero frames): so a report exists before the first block.
    void publishNow() { clockSnap.publish (rt->publishedPlayhead(), hostNowNs(), rt->publishedPlaying()); }

    // Test hook (DAW-B8, `--test-hooks`): records the engine's float output exactly as the device callback received it, so a test can
    // compare the real-time path with the offline render. Sized once in captureStart; the callback never allocates.
    std::vector<float> capL, capR;
    size_t capN = 0;
    std::atomic<bool> capOn { false };
    void captureStart (size_t frames)
    {
        capOn.store (false, std::memory_order_release);
        capL.assign (frames, 0.0f);
        capR.assign (frames, 0.0f);
        capN = 0;
        capOn.store (true, std::memory_order_release);
    }
    // DAW-D16b real-time bounce (product path, not a test hook). While armed, the callback copies the engine mix (before the input
    // monitor and the device test tone) of every frame whose timeline sample lies in [bStart, bEnd) into a fixed single-producer /
    // single-consumer ring; the control thread drains it with bounceRead. The ring is allocated in bounceArm on the control thread;
    // the callback never allocates, locks or waits. A frame that does not follow the previous one (locate, loop) or a full ring marks
    // the capture broken, so the bounce fails instead of writing audio with a gap. Audio stays in RAM; main writes the file.
    static constexpr size_t kBounceRing = (size_t) 1 << 18; // frames (about 5.4 s at 48 kHz, 2 MiB)
    std::vector<float> bRing; // interleaved stereo, 2 * kBounceRing floats
    std::atomic<uint64_t> bW { 0 }, bR { 0 };
    std::atomic<bool> bOn { false }, bBusy { false }, bBroken { false };
    int64_t bStart = 0, bEnd = 0; // written by the control thread only while disarmed
    int64_t bNext = 0;            // audio thread while armed

    void bounceWrite (const float* l, const float* r, const int64_t* pos, int m) noexcept
    {
        bBusy.store (true, std::memory_order_seq_cst);
        if (bOn.load (std::memory_order_seq_cst) && ! bBroken.load (std::memory_order_relaxed))
        {
            uint64_t w = bW.load (std::memory_order_relaxed);
            const uint64_t rd = bR.load (std::memory_order_acquire);
            for (int i = 0; i < m; ++i)
            {
                const int64_t p = pos[i];
                if (p < bStart || p >= bEnd || bNext >= bEnd) continue;
                if (p != bNext || w - rd >= kBounceRing) { bBroken.store (true, std::memory_order_release); break; }
                const size_t k = (size_t) (w & (kBounceRing - 1)) * 2;
                bRing[k] = l[i];
                bRing[k + 1] = r[i];
                ++w;
                ++bNext;
            }
            bW.store (w, std::memory_order_release);
        }
        bBusy.store (false, std::memory_order_release);
    }

    // Control thread. length 0 disarms (and frees the ring). Arming waits only for a callback that is inside bounceWrite right now.
    void bounceArm (int64_t start, int64_t length)
    {
        bOn.store (false, std::memory_order_seq_cst);
        while (bBusy.load (std::memory_order_seq_cst)) std::this_thread::yield();
        if (length <= 0) { std::vector<float>().swap (bRing); return; }
        if (bRing.size() != kBounceRing * 2) bRing.assign (kBounceRing * 2, 0.0f);
        bStart = start;
        bEnd = start + length;
        bNext = start;
        bW.store (0, std::memory_order_relaxed);
        bR.store (0, std::memory_order_relaxed);
        bBroken.store (false, std::memory_order_relaxed);
        bOn.store (true, std::memory_order_seq_cst);
    }

    juce::var bounceRead (int64_t maxFrames)
    {
        auto o = makeObject();
        const bool on = bOn.load (std::memory_order_acquire);
        const uint64_t w = bW.load (std::memory_order_acquire), rd = bR.load (std::memory_order_relaxed);
        const size_t take = on ? (size_t) std::min<uint64_t> (w - rd, (uint64_t) maxFrames) : 0;
        std::vector<float> v (take * 2);
        for (size_t i = 0; i < take; ++i)
        {
            const size_t k = (size_t) ((rd + i) & (kBounceRing - 1)) * 2;
            v[i * 2] = bRing[k];
            v[i * 2 + 1] = bRing[k + 1];
        }
        if (on) bR.store (rd + take, std::memory_order_release);
        const int64_t got = (int64_t) (rd + take);
        put (o, "armed", on);
        put (o, "frames", (juce::int64) take);
        put (o, "captured", (juce::int64) got);
        put (o, "done", on && got == bEnd - bStart);
        put (o, "broken", bBroken.load (std::memory_order_acquire));
        put (o, "data", juce::Base64::toBase64 (v.data(), v.size() * 4)); // little-endian float32 stereo interleaved
        return o;
    }

    juce::var captureRead()
    {
        capOn.store (false, std::memory_order_release);
        uint64_t hash = 1469598103934665603ull;
        double peak = 0.0;
        int64_t firstLeft = -1, firstRight = -1;
        auto mix = [&] (float v) { uint32_t bits; std::memcpy (&bits, &v, 4); hash = (hash ^ bits) * 1099511628211ull; };
        for (size_t i = 0; i < capN; ++i)
        {
            mix (capL[i]);
            mix (capR[i]);
            if (firstLeft < 0 && capL[i] != 0.0f) firstLeft = (int64_t) i;
            if (firstRight < 0 && capR[i] != 0.0f) firstRight = (int64_t) i;
            peak = std::max ({ peak, (double) std::abs (capL[i]), (double) std::abs (capR[i]) });
        }
        auto o = makeObject();
        put (o, "frames", (juce::int64) capN);
        put (o, "floatHash", juce::String::toHexString ((juce::int64) hash));
        put (o, "peak", peak);
        put (o, "firstNonZeroLeft", (juce::int64) firstLeft);
        put (o, "firstNonZeroRight", (juce::int64) firstRight);
        return o;
    }

    mmrt::ClockSnap clockSnap;
    int reportHz = 30;
    uint32_t reportSeq = 0;
    std::vector<juce::var> outbox;

    // Control thread: builds the transportState payload from the audio thread's last published triple. Never blocks it.
    juce::var transportJson()
    {
        int64_t pos = 0, ns = 0;
        bool playing = false;
        if (! clockSnap.read (pos, ns, playing))
        {
            pos = rt->publishedPlayhead();
            ns = hostNowNs();
            playing = rt->publishedPlaying();
        }
        const bool dev = device != nullptr;
        int outLat = 0, inLat = 0;
        if (dev)
        {
            outLat = std::max (0, device->getOutputLatencyInSamples());
            inLat = choice.inputId.isNotEmpty() ? std::max (0, device->getInputLatencyInSamples()) : 0;
        }
        auto o = makeObject();
        put (o, "samplePosition", (juce::int64) pos);
        put (o, "hostTimeNs", (juce::int64) ns);
        put (o, "reportTimeNs", (juce::int64) hostNowNs());
        put (o, "outputLatencySamples", outLat);
        put (o, "inputLatencySamples", inLat);
        put (o, "sampleRate", (int) rt->sampleRate());
        put (o, "playing", playing);
        put (o, "xruns", dev ? xruns() : 0);
        put (o, "seq", (juce::int64) ++reportSeq);
        put (o, "clockSource", dev ? "device" : "null");
        put (o, "master", master);
        put (o, "syncState", (! dev && nullFallback) ? "fallback" : (master == "video" ? "following" : "locked"));
        return o;
    }

    // Rate-limited report: every 1/hz while playing or moving, a 4 Hz heartbeat otherwise. Control thread only.
    void reportTransport (HANDLE h, uint32_t now)
    {
        if (reportHz <= 0 || ! (isOpen() || nullOpen)) return;
        const bool playing = rt->publishedPlaying();
        const int64_t pos = rt->publishedPlayhead();
        const bool moving = playing || pos != lastReportPos || playing != lastReportPlaying;
        if (now - lastReport < (moving ? (uint32_t) (1000 / reportHz) : 250u)) return;
        lastReport = now;
        lastReportPos = pos;
        lastReportPlaying = playing;
        sendJson (h, eventMsg ("transportState", transportJson()));
    }

    bool flush (HANDLE h)
    {
        bool ok = true;
        for (auto& e : outbox)
            ok = sendJson (h, e) && ok;
        outbox.clear();
        return ok;
    }

    // `wantRate`/`wantBuffer` (ASIO only, after a driver reset): open at what the driver now runs instead of c's values,
    // while `choice` keeps the session's rate so the mismatch is reported (sampleRateChangedTo).
    juce::String open (const Choice& c, const juce::String& reason, int wantRate = 0, int wantBuffer = 0)
    {
        const bool asio = c.backend == "asio";
        const int lastGoodRate = asio && asioGood ? lastSr : 0, lastGoodBuffer = asio && asioGood && device != nullptr ? device->getCurrentBufferSizeSamples() : 0;
        close (false);
        const auto* def = findBackend (c.backend);
        if (def == nullptr) return "unknown backend";
        if (const auto st = backendStatus (*def); ! st.available) return st.reason;
        if (asio) if (const auto e = mmdev::asioPairRule (c.outputId, c.inputId); e.isNotEmpty()) return e;
        auto t = makeType (c.backend);
        if (t == nullptr) return "backend not built";
        t->scanForDevices();
        if (! t->getDeviceNames (false).contains (c.outputId)) return "output device not found";
        if (c.inputId.isNotEmpty() && ! t->getDeviceNames (true).contains (c.inputId)) return "input device not found";
        // ASIO: one driver for both directions; with input off JUCE still loads it by the output name.
        std::unique_ptr<juce::AudioIODevice> d (t->createDevice (c.outputId, asio ? c.outputId : c.inputId));
        if (d == nullptr) return asio ? mmdev::asioOpenError (c.outputId, "could not load the driver") : juce::String ("could not create the device");
        juce::BigInteger ins, outs;
        const int nOut = std::min (2, d->getOutputChannelNames().size());
        // DAW-C11: every input channel the device offers (up to the recorder's limit) is opened, so multichannel interfaces can record
        // discrete channels. Verified headless with the null device only; real multichannel hardware is untested.
        const int nIn = c.inputId.isNotEmpty() ? std::min (mmrec::kMaxDeviceInputs, d->getInputChannelNames().size()) : 0;
        if (nOut < 1) return "the output device has no channels";
        if (asio) { if (const auto e = mmdev::outputPair (c.outputChannelStart, d->getOutputChannelNames().size(), outs); e.isNotEmpty()) return e; } // §4
        else outs.setRange (0, nOut, true); // WASAPI: unchanged (first pair)
        if (nIn > 0) ins.setRange (0, nIn, true);
        juce::String note;
        if (asio)
        {
            // §3: only what the driver reports; a refused request reverts to the last working setup with the driver's text.
            const auto r = mmdev::openNegotiated (*d, ins, outs, wantRate > 0 ? wantRate : c.sampleRate, wantBuffer > 0 ? wantBuffer : c.bufferFrames, lastGoodRate, lastGoodBuffer);
            if (r.error.isNotEmpty() && ! r.reverted) { asioGood = false; return mmdev::asioOpenError (c.outputId, r.error).substring (0, 160); }
            if (r.reverted) note = ("the driver refused that setup (" + r.error.trim().substring (0, 60) + "); kept the last working one").substring (0, 120);
            else if (r.used.bufferChanged && wantBuffer == 0) note = "the driver does not offer a " + juce::String (c.bufferFrames) + "-frame buffer; using " + juce::String (r.used.buffer);
        }
        else
        {
            const auto err = d->open (ins, outs, (double) c.sampleRate, c.bufferFrames);
            if (err.isNotEmpty()) return err.substring (0, 160);
        }
        asioGood = asio;
        choice = c;
        type = std::move (t);
        device = std::move (d);
        devIn = nIn;
        errorFlag = false;
        disconnected = false;
        xrunsBase = 0;
        lastSr = (int) device->getCurrentSampleRate();
        lastXruns = 0;
        shownXruns = 0;
        xrunFiltered = rt != nullptr && choice.backend == "wasapi-shared";
        if (xrunFiltered)
            xrunFilter.reset (rt->blocksRendered(), juce::Time::getMillisecondCounterHiRes(), device->getCurrentBufferSizeSamples(), device->getCurrentSampleRate());
        outPeak = 0.0f;
        inPeak = 0.0f;
        toneOn = false;
        toneGain = 0.0f;
        rt->setSampleRate ((double) lastSr);
        ltc.setSampleRate ((double) lastSr); // ST6b
        applyWorkers();
        plugins.onClock (lastSr, device->getCurrentBufferSizeSamples()); // DAW-E3a2: before the callback runs
        rt->setDriven (true); // from here the device callback is the only consumer of the command queue
        device->start (this);
        lastReason = note.isNotEmpty() ? note : reason;
        if (asio) { resetWatch.arm(); asioSnap = mmdev::snapshot (*device); }
        return {};
    }

    juce::AudioIODevice* openAsioDevice() const { return device != nullptr && choice.backend == "asio" ? device.get() : nullptr; }
    // The ASIO driver and JUCE's ASIO reset timer need the Win32 message queue of this (the creating) thread pumped.
    bool needsMessagePump() const { return openAsioDevice() != nullptr; }

    // §6: called each tick while an ASIO device is open. A driver-initiated restart (JUCE already re-opened it on the message
    // thread) is re-done through open() so the engine rate, driven flag and meters follow; transport stops (no IPC/disk/lock
    // on the audio thread: the stop is a queued command). Returns true when the device state changed.
    bool checkAsioReset()
    {
        if (openAsioDevice() == nullptr) return false;
        const bool restarted = resetWatch.takeRestart();
        const auto now = mmdev::snapshot (*device);
        const auto why = mmdev::resetReason (restarted, asioSnap, now);
        if (why.isEmpty()) return false;
        if (ctl != nullptr && rt->publishedPlaying()) ctl->stop();
        const auto c = choice;
        const auto err = open (c, why, now.rate, now.buffer);
        if (err.isNotEmpty()) { markDisconnected ("driver reset failed: " + err.substring (0, 100)); return true; }
        lastReason = why;
        auto d = makeObject();
        put (d, "reason", why);
        put (d, "sampleRate", lastSr);
        put (d, "bufferFrames", device->getCurrentBufferSizeSamples());
        put (d, "recording", rec.isRecording());
        outbox.push_back (eventMsg ("deviceReset", d));
        return true;
    }

    // §7: the ASIO driver's own settings window (modal, message thread). A change made there re-opens the device so the
    // buffer sizes/rates/latencies are re-read.
    juce::String showControlPanel()
    {
        auto* d = openAsioDevice();
        if (d == nullptr) return "driver settings are only available for an open ASIO device";
        if (! d->hasControlPanel()) return "this driver has no settings window";
        const bool changed = d->showControlPanel();
        if (! changed && ! resetWatch.takeRestart()) return {};
        const auto c = choice;
        const auto snap = mmdev::snapshot (*d);
        const auto err = open (c, "driver settings changed", snap.rate, d->getDefaultBufferSize());
        if (err.isNotEmpty()) markDisconnected ("driver settings: " + err.substring (0, 100));
        return {};
    }

    void close (bool keepChoice)
    {
        cancelMidi();
        if (device != nullptr)
        {
            device->stop();
            device->close();
            device.reset();
            rt->setDriven (false); // the callback has stopped: the control thread consumes commands again
        }
        type.reset();
        toneOn = false;
        if (! keepChoice) { haveChoice = false; disconnected = false; stopNull(); }
        midiAnchorValid.store (false, std::memory_order_release);
    }

    // The device vanished or failed: stop it cleanly, remember the choice, wait for it to come back. Playback does not stop:
    // the engine keeps its clock on the null device (silent) until the device returns, and the app is told (deviceLost).
    void markDisconnected (const juce::String& reason)
    {
        const int rate = lastSr > 0 ? lastSr : choice.sampleRate, frames = choice.bufferFrames > 0 ? choice.bufferFrames : 256;
        close (true);
        haveChoice = true;
        disconnected = true;
        lastReason = reason;
        if (fallbackToNull)
            startNull (rate, frames, false, true);
        auto d = makeObject();
        put (d, "reason", reason.substring (0, 160));
        put (d, "fallback", fallbackToNull ? "null" : "none");
        put (d, "playing", rt->publishedPlaying());
        put (d, "position", (juce::int64) rt->publishedPlayhead());
        outbox.push_back (eventMsg ("deviceLost", d));
    }

    void setTone (bool on) { toneOn = on; toneStarted = juce::Time::getMillisecondCounter(); }

    void unplug (bool plugged)
    {
        unplugged = ! plugged;
        if (unplugged && device != nullptr) markDisconnected ("device removed (simulated)");
    }

    juce::var state (const juce::String& reasonOverride = {})
    {
        auto s = makeObject();
        const bool open = device != nullptr;
        put (s, "state", open ? "open" : (disconnected ? "disconnected" : "closed"));
        if (open || disconnected)
        {
            put (s, "backend", choice.backend);
            put (s, "outputId", choice.outputId);
            if (choice.inputId.isNotEmpty()) put (s, "inputId", choice.inputId);
        }
        put (s, "sampleRate", open ? lastSr : choice.sampleRate);
        put (s, "bufferFrames", open ? device->getCurrentBufferSizeSamples() : choice.bufferFrames);
        put (s, "xruns", lastXruns);
        if (open)
        {
            const double sr = std::max (1.0, device->getCurrentSampleRate());
            const int ol = device->getOutputLatencyInSamples(), il = device->getInputLatencyInSamples();
            if (ol > 0) put (s, "outputLatencyMs", std::round (ol * 10000.0 / sr) / 10.0);
            if (il > 0 && choice.inputId.isNotEmpty()) put (s, "inputLatencyMs", std::round (il * 10000.0 / sr) / 10.0);
            if (lastSr != choice.sampleRate) put (s, "sampleRateChangedTo", lastSr);
            if (openAsioDevice() != nullptr && device->hasControlPanel()) put (s, "controlPanel", true);
            // DAW-ASIO2c §4: the first channel of the open output pair (the active output bitmask's lowest bit).
            put (s, "outputChannelStart", std::max (0, device->getActiveOutputChannels().findNextSetBit (0)));
        }
        put (s, "tone", toneOn.load());
        put (s, "nullClock", nullOpen);
        put (s, "fallback", nullOpen && nullFallback);
        const auto r = reasonOverride.isNotEmpty() ? reasonOverride : lastReason;
        if (r.isNotEmpty()) put (s, "reason", r);
        return s;
    }

    // Called every loop turn. Returns events to send.
    // Control thread: which real-time priority the audio thread got, and (at most every 10 s) the worst blocks when a worse
    // deadline miss than any logged before appears. stderr only (the app spawns the service with stdio ignored; visible in
    // manual runs); never a protocol field.
    void logRtState()
    {
        const DWORD t = rtThreadId.load (std::memory_order_acquire);
        if (t != 0 && t != rtLoggedThread)
        {
            rtLoggedThread = t;
            std::fprintf (stderr, "mm-audio-service: audio thread priority: %s\n", mmrt::rtPriorityName ((mmrt::RtPriority) rtPriority.load (std::memory_order_relaxed)));
            std::fflush (stderr);
        }
        const auto now = juce::Time::getMillisecondCounter();
        if (rt == nullptr || now - lastStallLog < 10000) return;
        lastStallLog = now;
        mmrt::StallRecord r[mmrt::Engine::kStallSlots];
        const int n = rt->stalls (r);
        if (n == 0 || r[0].score <= lastStallScore) return;
        lastStallScore = r[0].score;
        for (int i = 0; i < std::min (n, 3); ++i)
            std::fprintf (stderr, "mm-audio-service: stall %d: %.2fx budget, phase %s, busy %.0f us, late start %.0f us, %u frames at sample %lld\n", i + 1,
                          r[i].score, mmrt::stallPhaseName ((mmrt::StallPhase) r[i].phase), r[i].busyNs / 1000.0, r[i].lateNs / 1000.0, r[i].frames, (long long) r[i].clock);
        std::fflush (stderr);
    }

    void tick (HANDLE h)
    {
        logRtState();
        drainLoudness(); // DAW-GAP-MT1: keep the measurement going on any clock (device, null, fallback)
        pollMidiInputs();
        const auto midiNow = juce::Time::getMillisecondCounterHiRes();
        if (midiNow - lastMidiOutputPoll >= 1000) { lastMidiOutputPoll = midiNow; midiOutputs.poll (testHooks); }
        const auto now = juce::Time::getMillisecondCounter();
        if (rt != nullptr && rt->perfTiming() && now - perfAskedAt > 3000) rt->setPerfTiming (false); // DAW-E6c: panel closed
        pollXruns();
        const uint64_t xr = (uint64_t) xruns(); // DAW-E6-2 cp4
        for (auto& ev : plugins.tick (clockRunning(), (int64_t) now, xr)) sendJson (h, eventMsg ("pluginSlot", slotEventJson (ev))); // DAW-E3a2
        // DAW-E6-2 cp2: every PDC re-plan (a hosted plugin changed its latency, a slot came or went, an insert with look-ahead)
        // is announced once; while recording the UI warns that the take's alignment changed (3560c).
        // 3589aab: a change of the whole-mix output latency alone (master limiter added/removed by setInsert on "@master", a
        // graph swap with another master chain, a hosted plugin on the master) is announced too; no PDC re-plan happens there.
        if (ctl != nullptr && (ctl->pdcReplanCount() != lastPdcReplans || ctl->outputLatency() != lastPdcOutput))
        {
            lastPdcReplans = ctl->pdcReplanCount();
            lastPdcOutput = ctl->outputLatency();
            auto o = pdcJson (*ctl);
            put (o, "duringRecording", rec.isRecording());
            sendJson (h, eventMsg ("pdcChanged", o));
        }
        for (auto& ev : plugins.takeStateEvents()) sendJson (h, eventMsg ("pluginState", stateEventJson (ev))); // DAW-E4a
        for (auto& ev : plugins.takeEditorEvents()) sendJson (h, eventMsg ("pluginEditor", editorEventJson (ev))); // DAW-E5a
        // Control thread, about 10 Hz: output/input peak, per-track post- and pre-fader levels (linear) and, while the tap is on,
        // loudness. Sent for a real device and for the null clock (test device, or the silent fallback after an unplug), which
        // renders the same graph.
        const auto sendMeters = [&]
        {
            lastMeter = now;
            auto m = makeObject();
            put (m, "outputPeak", (double) outPeak.exchange (0.0f));
            put (m, "inputPeak", (double) inPeak.exchange (0.0f));
            if (ctl != nullptr) // MX-1 cp1: post-fader peak and RMS per track since the previous report (whole blocks, RT-safe)
            {
                juce::Array<juce::var> list;
                for (auto& [tid, r] : ctl->takeMeters())
                {
                    if (r.frames == 0) continue; // nothing played: the UI shows silence
                    auto t = makeObject();
                    put (t, "id", juce::String (tid));
                    put (t, "peakL", (double) r.peakL);
                    put (t, "peakR", (double) r.peakR);
                    put (t, "rmsL", r.rmsL);
                    put (t, "rmsR", r.rmsR);
                    // Pre-fader level (linear, same units as peakL/rmsL); its presence tells the UI the service can meter pre-fader.
                    put (t, "prePeakL", (double) r.prePeakL);
                    put (t, "prePeakR", (double) r.prePeakR);
                    put (t, "preRmsL", r.preRmsL);
                    put (t, "preRmsR", r.preRmsR);
                    if (auto gr = ctl->takeInsertGr (tid); ! gr.empty()) // MX5a: per insert position, dB <= 0; absent = none
                    {
                        juce::Array<juce::var> g;
                        for (float v : gr) g.add ((double) v);
                        t.getDynamicObject()->setProperty ("gr", g);
                    }
                    if (auto pg = plugins.gainReduction (tid); ! pg.empty()) // MX5d: hosted plugin slots, null = that slot reports none
                    {
                        juce::Array<juce::var> g;
                        for (float v : pg) g.add (std::isnan (v) ? juce::var() : juce::var ((double) v));
                        t.getDynamicObject()->setProperty ("pgr", g);
                    }
                    list.add (t);
                }
                m.getDynamicObject()->setProperty ("tracks", list);
            }
            if (loudOn) put (m, "loudness", loudnessJson()); // DAW-GAP-MT1 (protocol 11), only while the tap is on
            sendJson (h, eventMsg ("meters", m));
        };
        if (device == nullptr && nullOpen && now - lastMeter > 100) sendMeters();
        bool changed = checkAsioReset(); // ASIO only; WASAPI never enters it
        if (device != nullptr)
        {
            if (tone() && now - toneStarted > 3000) { toneOn = false; changed = true; }
            const int sr = (int) device->getCurrentSampleRate();
            const int x = xruns();
            if (sr != lastSr) { lastSr = sr; changed = true; }
            if (x != lastXruns) { lastXruns = x; changed = true; }
            if (errorFlag.load()) { markDisconnected ("device error: it stopped or was removed"); changed = true; }
            else if (now - lastScan > 1000)
            {
                lastScan = now;
                if (unplugged || ! deviceListed (choice.backend, choice.outputId, choice.inputId))
                { markDisconnected ("device removed"); changed = true; }
            }
            if (changed) sendJson (h, eventMsg ("deviceState", state()));
            if (now - lastMeter > 100) sendMeters();
            if (device != nullptr && now - lastStats > 250)
            {
                lastStats = now;
                sendJson (h, eventMsg ("engineStats", engineStats (*rt, lastXruns)));
            }
        }
        else if (disconnected && haveChoice && now - lastScan > 1000)
        {
            lastScan = now;
            if (! unplugged && deviceListed (choice.backend, choice.outputId, choice.inputId))
            {
                const auto c = choice;
                const bool hadFallback = nullFallback;
                const int playheadRate = nullRate, frames = nullBuf;
                const auto err = open (c, "device reconnected"); // stops the fallback clock first (close(false) -> stopNull)
                if (err.isEmpty())
                {
                    auto d = makeObject();
                    put (d, "sampleRate", lastSr);
                    put (d, "bufferFrames", device->getCurrentBufferSizeSamples());
                    put (d, "playing", rt->publishedPlaying());
                    outbox.push_back (eventMsg ("deviceRestored", d));
                    sendJson (h, eventMsg ("deviceState", state()));
                }
                else
                {
                    // Could not reopen yet: remember the choice, keep (or restart) the silent clock, try again next scan.
                    choice = c; haveChoice = true; disconnected = true; lastReason = err;
                    if (hadFallback && fallbackToNull) startNull (playheadRate, frames, false, true);
                }
            }
        }
        else if (nullOpen && now - lastStats > 250)
        {
            lastStats = now;
            sendJson (h, eventMsg ("engineStats", engineStats (*rt, 0)));
        }
        reportTransport (h, now);
        // Recording meters and counts, 10 Hz while any track is armed or recording, plus one last report when that ends.
        const bool recActive = (isOpen() || nullOpen) && rec.trackCount() > 0 && (rec.isRecording() || rec.anyArmed());
        if ((recActive || recWasActive) && now - lastRecStatus >= 100)
        {
            lastRecStatus = now;
            recWasActive = recActive;
            sendJson (h, eventMsg ("recStatus", recStatusJson (true)));
        }
        flush (h);
    }

    void remember (const Choice& c) { choice = c; haveChoice = true; }

    // AudioIODeviceCallback: audio thread. Atomics only.
    void audioDeviceAboutToStart (juce::AudioIODevice* d) override
    {
        sr = std::max (1.0, d->getCurrentSampleRate());
        midiAnchorValid.store (false, std::memory_order_release);
        midiOutputLatency.store (std::max (0, d->getOutputLatencyInSamples()), std::memory_order_relaxed);
        phase = 0.0;
        rtThreadId.store (0, std::memory_order_relaxed); // a new device thread (even one reusing an old id) is raised again
    }
    void audioDeviceStopped() override { resetWatch.onStopped(); } // atomic counter only (DAW-ASIO2 §6)
    void audioDeviceError (const juce::String&) override { errorFlag = true; }

    void audioDeviceIOCallbackWithContext (const float* const* in, int nIn, float* const* out, int nOut, int n, const juce::AudioIODeviceCallbackContext&) override
    {
        // NATIVE-rt-thread-priority-and-stall-fix: once per device thread (first callback on a fresh thread), raise it to MMCSS
        // "Pro Audio" at HIGH (JUCE's WASAPI thread registers at NORMAL), else TIME_CRITICAL. One kernel call per thread, never
        // per block; MMCSS releases the registration when the device thread exits. The control thread logs the result.
        const DWORD tid = GetCurrentThreadId();
        if (tid != rtThreadId.load (std::memory_order_relaxed))
        {
            void* mmcss = nullptr;
            rtPriority.store ((int) mmrt::applyRtPriority (mmcss), std::memory_order_relaxed);
            rtThreadId.store (tid, std::memory_order_release);
        }
        // R12b disk streaming: one audio epoch per callback, before any source renders (frees evicted blocks safely).
        if (auto* sp = streamPool.load (std::memory_order_acquire)) sp->advance();
        float ip = 0.0f;
        for (int c = 0; c < nIn; ++c)
            if (in[c] != nullptr)
                for (int i = 0; i < n; ++i) ip = std::max (ip, std::abs (in[c][i]));
        if (ip > inPeak.load()) inPeak = ip;
        if (tapOn.load (std::memory_order_relaxed)) tapWrite (nIn > 0 ? in[0] : nullptr, n);

        // 1. the engine's mix (graph, transport), stereo; chunked so the fixed buffers always suffice
        // 2. the device test tone is added on top (it is a device test, not part of the graph)
        const float target = toneOn.load() ? kToneLevel : 0.0f;
        const float step = kToneLevel / (float) (0.05 * sr); // 50 ms fade in and out
        const double inc = 2.0 * juce::MathConstants<double>::pi * 440.0 / sr;
        float op = 0.0f;
        int off = 0;
        const int nInRec = std::min (nIn, mmrec::kMaxDeviceInputs);
        const float* inOff[mmrec::kMaxDeviceInputs];
        // DAW-ASIO2c §5: while a round-trip measurement runs, outputs 1 + 2 carry only the impulse (mix, monitor and tone are
        // muted so nothing else reaches the loopback cable) and input 1 is recorded. Atomics + preallocated buffers only.
        const bool measuring = roundTrip.begin();
        const int rtIdx = roundTripInputIdx.load (std::memory_order_relaxed);
        const float* in0 = rtIdx < nIn ? in[rtIdx] : nullptr; // default channel 1 = in[0] as before
        const int rtOut = roundTripOutputIdx.load (std::memory_order_relaxed); // impulse pair: rtOut, rtOut + 1 (default 0, 1)
        const auto midiCallbackNs = hostNowNs();
        midiOutputAnchor.publish ((int64_t) midi.outputClock(), midiCallbackNs, true);
        midiAnchorValid.store (true, std::memory_order_release);
        while (off < n)
        {
            const int m = std::min (mmrt::kMaxBlock, n - off);
            const auto midiBlockNs = midiCallbackNs + int64_t (double (off) * 1000000000.0 / sr);
            auto hardware = [&] (const mmmidi::Event& event, int offset) noexcept { midiOutputs.enqueue (event, int64_t (offset) + midiOutputLatency.load (std::memory_order_relaxed), midiBlockNs, sr); };
            // One Handoff consumer per chunk: the published host (instrument tracks to sources, the rest to the same
            // hardware path) or, with no host, exactly the previous midi.process call.
            if (! instrumentHost.with ([&] (mmsynth::SourceHost& host) noexcept { host.dispatch (m, testHooks, hardware, &noteRepeat); }))
                midi.process (m, testHooks, hardware);
            // R12b-hardware-inserts: this chunk's device inputs and the send staging for hardware inserts (pointer stores only).
            // A fresh chunk id per chunk; reset to 0 after the chunk so a render outside the callback never reads these pointers.
            auto& hwio = rt->hardwareIo();
            hwio.frames = m;
            for (int c = 0; c < mmdsp::kHwCh; ++c)
            {
                hwio.in[c] = (in != nullptr && c < nIn && in[c] != nullptr) ? in[c] + off : nullptr;
                hwio.out[c] = hwStage.data() + (size_t) c * mmrt::kMaxBlock;
            }
            const uint64_t hwChunk = ++hwChunkId;
            hwio.chunk.store (hwChunk, std::memory_order_release);
            rt->render (mixL, mixR, m);
            if (capOn.load (std::memory_order_acquire))
                for (int i = 0; i < m && capN < capL.size(); ++i) { capL[capN] = mixL[i]; capR[capN] = mixR[i]; ++capN; } // buffers sized in captureStart
            if (bOn.load (std::memory_order_relaxed)) bounceWrite (mixL, mixR, rt->blockPositions(), m); // DAW-D16b (m <= kMaxBlock: one block)
            // MX-2b: input monitoring / cue mixes / talkback sit beside the track graph, never in it (MonitorMix.h, lock-free). While a
            // round trip is measured nothing but the impulse may reach the outputs.
            const float* soloL = measuring ? nullptr : rt->soloL(); // MX-2i cp1c: AFL/PFL solo bus of this chunk (nullptr when no track is tapped)
            const float* soloR = measuring ? nullptr : rt->soloR();
            const bool monOn = ! measuring && (mon.anyMonitoring() || soloL != nullptr);
            if (rec.trackCount() > 0 || monOn) // input recording and software monitor: lock-free, no allocation (RecEngine.h)
            {
                for (int c = 0; c < nInRec; ++c) inOff[c] = in[c] != nullptr ? in[c] + off : nullptr;
                if (rec.trackCount() > 0)
                {
                    // R12b-resampling-b internal sources of this chunk: the tapped track slots (nullptr when not tapped) and the
                    // master mix before the monitor section. Pointer stores only.
                    for (int s = 0; s < mmrt::kMaxTracks; ++s) { recTapPtrs[2 * s] = rt->recTapL (s); recTapPtrs[2 * s + 1] = rt->recTapR (s); }
                    recTapPtrs[2 * mmrec::kTapMaster] = mixL;
                    recTapPtrs[2 * mmrec::kTapMaster + 1] = mixR;
                    rec.process (inOff, nInRec, m, recTapPtrs);
                    rec.mixMonitor (inOff, nInRec, mixL, mixR, m);
                }
                if (monOn) mon.process (inOff, nInRec, m, nullptr, 0, mixL, mixR, soloL, soloR); // main monitor bus; the cue pairs follow the device write
            }
            // R12b-monitoring-soak: the monitor section (trim x dim, mute, feedback auto-mute, mono check) acts on the whole speaker
            // signal, song playback included. mixL/mixR are the speaker copy from here on (bounce and capture were tapped above, cues
            // are added after the write); the device test tone is added below, outside the section. Default section: untouched.
            if (! measuring) mon.applySection (mixL, mixR, m);
            // R12b-monitoring: a non-default speaker map routes the speaker signal through the speaker stage (map, trim, delay,
            // bass management). The default map, a mono device and a round-trip measurement keep the plain write below.
            // IMM-calibration: a configured non-stereo layout replaces the stereo speaker stage (the stereo project never sends it).
            const bool calStaged = ! measuring && nOut > 1 && calibration.active();
            const bool staged = calStaged || (! measuring && nOut > 1 && ! speakers.identity());
            if (! staged || calStaged) speakers.idle(); // the next staged chunk starts from silence, never from stale delay/filter state
            if (! calStaged) calibration.idle();
            for (int i = 0; i < m; ++i)
            {
                if (toneGain < target) toneGain = std::min (target, toneGain + step);
                else if (toneGain > target) toneGain = std::max (target, toneGain - step);
                const float t = toneGain > 0.0f ? toneGain * (float) std::sin (phase) : 0.0f;
                phase += inc;
                if (phase > 2.0 * juce::MathConstants<double>::pi) phase -= 2.0 * juce::MathConstants<double>::pi;
                float l = mixL[i] + t, r = mixR[i] + t;
                if (measuring) l = r = roundTrip.step (in0 != nullptr ? in0[off + i] : 0.0f);
                if (staged) { spkL[i] = l; spkR[i] = r; continue; }
                for (int c = 0; c < nOut; ++c)
                {
                    if (out[c] == nullptr) continue;
                    const int lc = measuring ? rtOut : 0; // a ping on a hardware insert's send pair plays there only
                    const float v = nOut == 1 ? 0.5f * (l + r) : (c == lc ? l : (c == lc + 1 ? r : 0.0f));
                    out[c][off + i] = v;
                    op = std::max (op, std::abs (v));
                }
            }
            if (staged)
            {
                float* spkOut[64];
                const int nSpk = std::min (nOut, 64);
                for (int c = 0; c < nSpk; ++c)
                {
                    spkOut[c] = out[c] != nullptr ? out[c] + off : nullptr;
                    if (spkOut[c] != nullptr) std::fill (spkOut[c], spkOut[c] + m, 0.0f);
                }
                for (int c = nSpk; c < nOut; ++c) if (out[c] != nullptr) std::fill (out[c] + off, out[c] + off + m, 0.0f);
                if (calStaged) calibration.process (spkL, spkR, m, spkOut, nSpk, sr);
                else speakers.process (spkL, spkR, m, spkOut, nSpk, sr);
                for (int c = 0; c < nSpk; ++c)
                    if (spkOut[c] != nullptr)
                        for (int i = 0; i < m; ++i) op = std::max (op, std::abs (spkOut[c][i]));
            }
            if (monOn)
            {
                // cue pairs: added on top of the device outputs of this chunk (a cue never reaches an output nobody assigned to it)
                float* outOff[mmrec::kMaxDeviceInputs];
                const int nOutMon = std::min (nOut, mmrec::kMaxDeviceInputs);
                for (int c = 0; c < nOutMon; ++c) outOff[c] = out[c] != nullptr ? out[c] + off : nullptr;
                mon.process (inOff, nInRec, m, outOff, nOutMon, nullptr, nullptr);
            }
            // R12b-hardware-inserts: hardware insert sends go out on the outputs their insert claimed this chunk, added on top of
            // whatever is there (the send pair should not be the speaker pair; the UI says so). Muted while a round trip is measured.
            if (! measuring)
                for (int c = 0; c < std::min (nOut, mmdsp::kHwCh); ++c)
                {
                    if (out[c] == nullptr || hwio.claim[c].load (std::memory_order_acquire) != hwChunk) continue;
                    const float* s = hwio.out[c];
                    for (int i = 0; i < m; ++i) { out[c][off + i] += s[i]; op = std::max (op, std::abs (out[c][off + i])); }
                }
            hwio.chunk.store (0, std::memory_order_release);
            // ST6b: LTC reader / leader (dedicated output channel, overwritten). Muted while a round trip is measured.
            if (! measuring) ltc.process (in, nIn, out, nOut, off, m, rt->publishedPlayhead(), rt->publishedPlaying(), midiBlockNs);
            off += m;
        }
        if (measuring) roundTrip.end();
        if (op > outPeak.load()) outPeak = op;
        // Position report for the control thread: three relaxed atomic stores, no waiting (seqlock, see RtEngine.h).
        clockSnap.publish (rt->publishedPlayhead(), hostNowNs(), rt->publishedPlaying());
    }

private:
    static constexpr int kNullChunk = 2048;

    // The null clock's thread: renders the blocks that are due by the wall clock (catching up exactly, so a late wake-up never
    // loses time; a stall longer than a few blocks is skipped instead of being replayed in a burst).
    void runNull()
    {
        float* outs[2] = { nullA.data(), nullB.data() };
        const juce::AudioIODeviceCallbackContext ctx {};
        const auto t0 = std::chrono::steady_clock::now();
        const int64_t rate = nullRate, buf = nullBuf;
        int64_t done = 0;
        while (! nullStop.load())
        {
            const double elapsed = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
            int64_t due = (int64_t) (elapsed * (double) rate) - done;
            if (due > 8 * buf) { done += due - 8 * buf; due = 8 * buf; }
            while (due >= buf && ! nullStop.load())
            {
                // DAW-D18b: test-pattern inputs when setNullInput chose channels (0 = no inputs, as before).
                const float* ins[mmrec::kMaxTrackChannels] = {};
                const int ich = fillNullInputs (ins, (int) std::min<int64_t> (buf, kNullChunk));
                audioDeviceIOCallbackWithContext (ich > 0 ? ins : nullptr, ich, outs, 2, (int) buf, ctx);
                done += buf;
                due -= buf;
            }
            Sleep (2);
        }
    }

    std::atomic<DWORD> rtThreadId { 0 };   // audio thread that last got applyRtPriority
    std::atomic<int> rtPriority { 0 };      // mmrt::RtPriority of that thread
    DWORD rtLoggedThread = 0;               // control thread: last thread whose priority was logged
    uint32_t lastStallLog = 0;              // control thread
    float lastStallScore = 1.0f;            // control thread: log a stall list only when a worse miss than this appears

    std::thread nullThread;
    std::atomic<bool> nullStop { false };
    bool nullOpen = false, nullManual = false, nullFallback = false;
    int nullRate = 48000, nullBuf = 256;
    std::vector<float> nullA, nullB, nullInBuf;
    std::atomic<int> nullInCh { 0 };
    std::atomic<bool> nullInRestart { false };
    int64_t nullInPos = 0; // written only by the thread that drives the null clock
    std::atomic<int> roundTripInputIdx { 0 }; // 0-based input recorded by measureRoundTrip (HW-SCARLETT-2d)
    std::atomic<int> roundTripOutputIdx { 0 }; // 0-based first output of the impulse pair (hardware insert ping)
    int nullLoopback = -1; // DAW-ASIO2c test hook: simulated cable delay for measureRoundTrip (-1 = none: silence comes back)
    mmdev::RoundTripCapture roundTrip;
    int roundTripRate = 0;
    bool roundTripValid = false;
    int devIn = 0;
    std::thread recWriter;
    std::atomic<bool> recWriterStop { false };
    bool recWasActive = false;
    uint32_t lastRecStatus = 0;
    uint32_t lastReport = 0;
    int64_t lastReportPos = -1;
    bool lastReportPlaying = false;
    static constexpr float kToneLevel = 0.0631f; // -24 dBFS
    std::unique_ptr<juce::AudioIODeviceType> type;
    std::unique_ptr<juce::AudioIODevice> device;
    Choice choice;
    bool haveChoice = false, disconnected = false;
    juce::String lastReason;
    int lastSr = 0, lastXruns = 0, xrunsBase = 0;
    // DAW-ASIO2: driver-initiated restarts (audioDeviceStopped counter), the setup last seen, and whether the open ASIO setup
    // is a known-good one to revert to.
    mmdev::ResetWatch resetWatch;
    mmdev::Snapshot asioSnap;
    bool asioGood = false;
    uint32_t lastScan = 0, lastMeter = 0, lastStats = 0, toneStarted = 0;
    std::atomic<bool> errorFlag { false }, toneOn { false };
    std::atomic<float> outPeak { 0.0f }, inPeak { 0.0f };
    float toneGain = 0.0f;
    double phase = 0.0, sr = 48000.0;
    float mixL[mmrt::kMaxBlock] = {}, mixR[mmrt::kMaxBlock] = {}; // callback scratch, preallocated
    // R12b-hardware-inserts: send staging, kHwCh device outputs x kMaxBlock frames (allocated here, used by the callback only).
    std::vector<float> hwStage = std::vector<float> ((size_t) mmdsp::kHwCh * mmrt::kMaxBlock, 0.0f);
    uint64_t hwChunkId = 0; // audio thread: id of the last chunk (never 0 for a real chunk)
    float spkL[mmrt::kMaxBlock] = {}, spkR[mmrt::kMaxBlock] = {}; // speaker stage input (mix + monitor + tone), preallocated
};

juce::var engineState (mmrt::Engine& rt, mmrt::Controller& ctl, Engine& dev)
{
    auto o = engineStats (rt, dev.isOpen() ? std::max (0, dev.xruns()) : 0);
    put (o, "tracks", ctl.trackCount());
    put (o, "deviceOpen", dev.isOpen());
    put (o, "nullClock", dev.isNull());
    put (o, "sampleRate", rt.sampleRate());
    auto loop = makeObject();
    put (loop, "start", (juce::int64) ctl.loopStartOf());
    put (loop, "end", (juce::int64) ctl.loopEndOf());
    put (loop, "enabled", ctl.loopEnabled());
    put (o, "loop", loop);
    return o;
}

// Renders frames through the engine in blocks of blockSize on the control thread (nothing else touches the engine then).
// Returns a checksum of the exact float output so tests can compare runs without moving audio over the pipe.
// DAW-E6c (protocol 18) getPerf reply: per-node and per-core load since the previous getPerf. A getPerf switches the engine's
// per-node timing on; the event loop switches it off again 3 s after the last one (panel closed). Graph ids and numbers only.
juce::var perfJson (mmrt::Engine& rt, const mmrt::Controller& ctl, Engine& dev)
{
    const auto p = rt.perfRead();
    const double budget = (double) std::max<uint64_t> (1, p.budgetNs);
    auto frac = [&] (uint64_t ns) { return std::round ((double) ns / budget * 10000.0) / 10000.0; };
    auto o = makeObject();
    put (o, "windowMs", std::round ((double) p.budgetNs / 1.0e5) / 10.0);
    put (o, "sampleRate", rt.sampleRate());
    put (o, "bufferFrames", dev.bufferFrames());
    put (o, "workers", p.workers);
    put (o, "cpuLoad", frac (p.busyNs));
    put (o, "xruns", dev.isOpen() ? std::max (0, dev.xruns()) : 0);
    put (o, "callbackOverruns", (juce::int64) p.overruns);
    put (o, "lateCommands", (juce::int64) p.lateCommands);
    put (o, "missingFrames", (juce::int64) p.missingFrames);
    put (o, "playing", p.playing);
    put (o, "position", (juce::int64) p.playhead);
    juce::Array<juce::var> nodes;
    for (auto& [id, slot] : ctl.trackSlots())
    {
        if (slot < 0 || slot >= mmrt::kMaxTracks) continue;
        auto t = makeObject();
        put (t, "track", juce::String (id));
        put (t, "load", frac (p.nodeNs[(size_t) slot]));
        put (t, "peak", std::round ((double) p.nodePeak[(size_t) slot] * 10000.0) / 10000.0);
        nodes.add (t);
    }
    o.getDynamicObject()->setProperty ("nodes", nodes);
    auto m = makeObject();
    put (m, "load", frac (p.nodeNs[(size_t) mmrt::kMaxTracks]));
    put (m, "peak", std::round ((double) p.nodePeak[(size_t) mmrt::kMaxTracks] * 10000.0) / 10000.0);
    put (o, "master", m);
    juce::Array<juce::var> cores; // [0] = the audio thread (whole callback), then one entry per graph worker (its node time)
    cores.add (frac (p.busyNs));
    for (int i = 1; i <= std::min (p.workers, mmrt::kMaxWorkers); ++i) cores.add (frac (p.partNs[(size_t) i]));
    o.getDynamicObject()->setProperty ("cores", cores);
    return o;
}

juce::var renderOffline (mmrt::Engine& rt, mmrt::Controller& ctl, int sampleRate, int frames, int blockSize)
{
    rt.setSampleRate ((double) sampleRate);
    std::vector<float> l ((size_t) blockSize), r ((size_t) blockSize);
    uint64_t hash = 1469598103934665603ull;
    double peak = 0.0;
    int64_t firstNonZero = -1;
    int done = 0;
    const int64_t startPos = rt.stats().playhead;
    auto mix = [&] (float v) { uint32_t bits; std::memcpy (&bits, &v, 4); hash = (hash ^ bits) * 1099511628211ull; };
    while (done < frames)
    {
        const int n = std::min (blockSize, frames - done);
        rt.render (l.data(), r.data(), n);
        for (int i = 0; i < n; ++i)
        {
            mix (l[(size_t) i]);
            mix (r[(size_t) i]);
            peak = std::max ({ peak, (double) std::abs (l[(size_t) i]), (double) std::abs (r[(size_t) i]) });
            if (firstNonZero < 0 && (l[(size_t) i] != 0.0f || r[(size_t) i] != 0.0f)) firstNonZero = done + i;
        }
        done += n;
    }
    ctl.reclaim();
    auto o = engineStats (rt, 0);
    put (o, "frames", frames);
    put (o, "startPosition", (juce::int64) startPos);
    put (o, "checksum", juce::String::toHexString ((juce::int64) hash));
    put (o, "peak", peak);
    put (o, "firstNonZero", (juce::int64) firstNonZero);
    return o;
}

// ---- the pipe: created by this process, current user only (ARCH-1; closes the "pipe ACL" item of DAW-B1a) ----
struct UserSid
{
    std::vector<BYTE> buf;
    PSID sid = nullptr;
    std::wstring text;
};

bool currentUserSid (UserSid& u)
{
    HANDLE tok = nullptr;
    if (! OpenProcessToken (GetCurrentProcess(), TOKEN_QUERY, &tok)) return false;
    DWORD n = 0;
    GetTokenInformation (tok, TokenUser, nullptr, 0, &n);
    u.buf.resize (n);
    const bool ok = n > 0 && GetTokenInformation (tok, TokenUser, u.buf.data(), n, &n);
    CloseHandle (tok);
    if (! ok) return false;
    u.sid = ((TOKEN_USER*) u.buf.data())->User.Sid;
    LPWSTR s = nullptr;
    if (! ConvertSidToStringSidW (u.sid, &s)) return false;
    u.text = s;
    LocalFree (s);
    return true;
}

// Protected DACL with ONE ACE (generic-all for the current user): no SYSTEM, no Administrators, no Everyone, no inherited entries.
// PIPE_REJECT_REMOTE_CLIENTS: no network clients. FILE_FLAG_FIRST_PIPE_INSTANCE + max 1 instance: nobody can squat the name or
// add a second server instance. The pipe name carries 96 random bits and is only ever passed on our own command line.
HANDLE createSecurePipe (const std::wstring& name, const UserSid& u)
{
    const std::wstring sddl = L"D:P(A;;GA;;;" + u.text + L")";
    SECURITY_ATTRIBUTES sa {};
    sa.nLength = sizeof (sa);
    sa.bInheritHandle = FALSE;
    if (! ConvertStringSecurityDescriptorToSecurityDescriptorW (sddl.c_str(), SDDL_REVISION_1, &sa.lpSecurityDescriptor, nullptr))
        return INVALID_HANDLE_VALUE;
    HANDLE h = CreateNamedPipeW (name.c_str(), PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE,
                                 PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS, 1, 1 << 16, 1 << 16, 0, &sa);
    LocalFree (sa.lpSecurityDescriptor);
    return h;
}

DWORD parentProcessId()
{
    HANDLE snap = CreateToolhelp32Snapshot (TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return 0;
    PROCESSENTRY32W e {};
    e.dwSize = sizeof (e);
    const DWORD me = GetCurrentProcessId();
    DWORD parent = 0;
    if (Process32FirstW (snap, &e))
        do { if (e.th32ProcessID == me) { parent = e.th32ParentProcessID; break; } } while (Process32NextW (snap, &e));
    CloseHandle (snap);
    return parent;
}

// What the pipe's security really is, read back from the live handle (not from what we meant to set). Used by tests and diagnostics.
juce::var describePipeSecurity (HANDLE h, const UserSid& u, bool clientVerified)
{
    auto o = makeObject();
    PSECURITY_DESCRIPTOR psd = nullptr;
    PACL dacl = nullptr;
    int aces = -1;
    bool only = false, prot = false;
    if (GetSecurityInfo (h, SE_KERNEL_OBJECT, DACL_SECURITY_INFORMATION, nullptr, nullptr, &dacl, nullptr, &psd) == ERROR_SUCCESS && dacl != nullptr)
    {
        aces = (int) dacl->AceCount;
        if (aces == 1)
        {
            void* ace = nullptr;
            if (GetAce (dacl, 0, &ace) && ((ACE_HEADER*) ace)->AceType == ACCESS_ALLOWED_ACE_TYPE)
                only = EqualSid ((PSID) &((ACCESS_ALLOWED_ACE*) ace)->SidStart, u.sid) != FALSE;
        }
        LPWSTR str = nullptr;
        if (ConvertSecurityDescriptorToStringSecurityDescriptorW (psd, SDDL_REVISION_1, DACL_SECURITY_INFORMATION, &str, nullptr))
        {
            put (o, "sddl", juce::String (str));
            LocalFree (str);
        }
        SECURITY_DESCRIPTOR_CONTROL ctl = 0;
        DWORD rev = 0;
        if (GetSecurityDescriptorControl (psd, &ctl, &rev)) prot = (ctl & SE_DACL_PROTECTED) != 0;
    }
    if (psd != nullptr) LocalFree (psd);
    put (o, "daclPresent", aces >= 0);
    put (o, "aceCount", aces);
    put (o, "onlyCurrentUser", only);
    put (o, "daclProtected", prot);
    put (o, "remoteClientsRejected", true); // PIPE_REJECT_REMOTE_CLIENTS at creation
    put (o, "maxInstances", 1);
    put (o, "clientVerified", clientVerified); // the connected client is the process that started us
    return o;
}

std::atomic<bool> gConnected { false };

int run (const juce::String& pipeName, bool testHooks, bool streamTestRecording, bool instruments)
{
    std::wstring wname = pipeName.toWideCharPointer();
    UserSid user;
    if (! currentUserSid (user)) return 3;
    HANDLE h = createSecurePipe (wname, user);
    if (h == INVALID_HANDLE_VALUE)
        return 3;
    // Nobody connected (the parent died or lost the name): do not linger as an orphan.
    std::thread ([] { for (int i = 0; i < 400 && ! gConnected.load(); ++i) Sleep (50); if (! gConnected.load()) ExitProcess (5); }).detach();
    if (! ConnectNamedPipe (h, nullptr) && GetLastError() != ERROR_PIPE_CONNECTED)
    {
        CloseHandle (h);
        return 3;
    }
    gConnected = true;
    // Only the process that started us may talk to us (the DACL already limits it to this user).
    DWORD clientPid = 0;
    const DWORD parentPid = parentProcessId();
    const bool clientVerified = GetNamedPipeClientProcessId (h, &clientPid) && parentPid != 0 && clientPid == parentPid;
    if (! clientVerified)
    {
        DisconnectNamedPipe (h);
        CloseHandle (h);
        return 6;
    }
    int negotiated = 1; // protocol version agreed by hello

    // Instrument sources exist only when the service was started with --instruments or --test-hooks (DAW-D8c 7d-i).
    auto rtOwner = std::make_unique<mmrt::Engine> (testHooks || instruments); // declared before `engine`: outlives the device
    mmrt::Engine* rt = rtOwner.get();
    rt->dcBlock.store (! testHooks); // MX-0 cp5: DC offset protection on the real output; test-hook sessions keep exact levels
    // NATIVE-rt-thread-priority-and-stall-fix: 1 ms timer resolution for the service lifetime (the null clock's timed waits), a
    // working-set floor so idle periods do not trim the audio pages, and the engine's lifetime buffers prefaulted + locked
    // before any device starts (delay/reverb buffers are locked when claimed). Failures only reduce protection; logged.
    mmrt::ScopedTimerResolution timerResolution;
    const int wsFloor = mmrt::reserveWorkingSet();
    const size_t rtRegionBytes = rt->lockRealtimeRegions (&mmrt::lockRealtimeMemory);
    std::fprintf (stderr, "mm-audio-service: timer 1 ms %s, working-set floor %s, engine buffers %.1f MB locked %.1f MB (failures %llu)\n",
                  timerResolution.active() ? "on" : "refused", wsFloor == 2 ? "hard" : (wsFloor == 1 ? "soft" : "refused"),
                  (double) rtRegionBytes / 1048576.0, (double) mmrt::rtMemoryCounters().lockedBytes / 1048576.0,
                  (unsigned long long) mmrt::rtMemoryCounters().lockFailures);
    std::fflush (stderr);
    mmrt::Controller ctl (*rt);
    mmrt::ClipStore clipStore; // decoded clip audio streamed in by main (protocol v3); buffers outlive the graphs that use them
    ctl.store = &clipStore;
    // R12b: disk-streamed sampler samples (protocol 42). Declared before `engine` so its pool outlives every audio callback.
    mmstream::StreamBroker streams;
    std::vector<mmstream::StreamBroker::Ask> streamAsks; // control loop scratch
    mmrt::GraphSpec lastSpec; // the graph as the real-time engine has it (setGraph / setTrack / setMaster), what an offline render mixes
    bool haveSpec = false;
    // DAW-E7c setAutomation staging: the parts of one snapshot in order (same rules as AutomationStager in
    // shared/music/automationWire.ts); dropped on any problem, on another gen, or 5 s after the previous part.
    struct AutoStage { int64_t gen = -1; int next = 0; mmrt::AutomationSpec spec; size_t points = 0; std::chrono::steady_clock::time_point last {}; };
    AutoStage autoStage;
    // DAW-D8c checkpoint 4 (test hooks only). The instrument graph is lastSpec plus sources; lastSpec itself never
    // carries sources, so offline renders (own Engine, no sources) stay valid and never claim live parity.
    std::shared_ptr<mmsynth::SourceHost> pendingHost; // prepared, not yet published
    uint64_t pendingGeneration = 0;
    bool instrumentGraphLive = false;
    std::map<std::string, std::shared_ptr<mmsynth::RackInstrumentSource>> liveRacks; // MX-racksd: graph track id -> its rack (rackSet publishes here); control thread only
    mmrt::OfflineRender offline; // at most one offline render at a time; its own Engine, so playback is never touched
    // DAW-E3a2 cp4: the render's plugin hosts still starting (owned by `offline`); renderPull attaches each once ready.
    // DAW-E3b: `link` set = an instrument slot of the render (published on the render's own link when ready, not attached).
    struct RenderPluginWait { std::string track; int slot; mmph::SlotRunner* r; std::shared_ptr<mmsynth::PluginInstrumentLink> link {}; };
    std::vector<RenderPluginWait> offlineWaiting;
    std::map<std::pair<std::string, int>, std::shared_ptr<mmsynth::PluginInstrumentLink>> renderLinks; // DAW-E3b: per plugin instrument track (+ rack slot) of the render
    std::map<std::string, std::vector<std::string>> renderOutputLinks; // DAW-G2: plugin instrument track -> linked output tracks
    auto endRender = [&]() { offlineWaiting.clear(); offline.end(); renderLinks.clear(); renderOutputLinks.clear(); };
    Engine engine;
    engine.rt = rt;
    engine.ctl = &ctl;
    engine.plugins.rt = rt;   // DAW-E3a2
    engine.plugins.ctl = &ctl;
    {
        wchar_t self[MAX_PATH]; const DWORD n = GetModuleFileNameW (nullptr, self, MAX_PATH);
        const std::wstring p (self, n);
        engine.plugins.hostExe = p.substr (0, p.find_last_of (L'\\')) + L"\\mm-plugin-host.exe"; // packaged beside the service
        // DAW-E3d: sandboxed slots run from copies under the stage root main passed; each copy must hash like this host.
        if (! gPluginStageRoot.empty())
        {
            // Main starts the service with a minimal environment (SystemRoot, PATH, TEMP, TMP). CreateProcess for an
            // AppContainer builds the container's environment from the user's profile variables and fails with 203
            // (ERROR_ENVVAR_NOT_FOUND) without them (measured DAW-E3d). Missing ones are filled from the known folders
            // (no secrets: the same variables the sandboxed scanner launcher passes).
            const struct { const wchar_t* name; REFKNOWNFOLDERID id; } profileVars[] = {
                { L"USERPROFILE", FOLDERID_Profile }, { L"APPDATA", FOLDERID_RoamingAppData }, { L"LOCALAPPDATA", FOLDERID_LocalAppData },
            };
            for (const auto& v : profileVars)
            {
                if (GetEnvironmentVariableW (v.name, nullptr, 0) != 0) continue;
                PWSTR folder = nullptr;
                if (SUCCEEDED (SHGetKnownFolderPath (v.id, 0, nullptr, &folder)) && folder != nullptr) SetEnvironmentVariableW (v.name, folder);
                if (folder != nullptr) CoTaskMemFree (folder);
            }
            engine.plugins.stageRoot = mmsb::canonicalRoot (gPluginStageRoot);
            engine.plugins.hostSha = mmsb::sha256File (engine.plugins.hostExe);
        }
    }
    engine.testHooks = testHooks;
    engine.instrumentsEnabled = testHooks || instruments;
    engine.retainTestRecording = ! streamTestRecording;
    // Unpublish (mute, wait for the callback), drop the prepared host, then replace the live graph by the clean lastSpec
    // and reclaim the retired storage. Returns an error text when the host is still busy (retry) or the graph swap failed.
    // DAW-D10 cp4d: sampler frames reserved by the prepared/live host (cap = SamplerBudget::kCapFrames), released when it retires.
    mmsampler::SamplerBudget samplerBudget;
    std::set<uint32_t> reservedClips;
    std::vector<std::pair<uint32_t, int64_t>> samplerReserved;
    auto releaseSamplerBudget = [&]() {
        for (const auto& r : samplerReserved) samplerBudget.release (r.second);
        samplerReserved.clear();
        reservedClips.clear();
    };
    auto retireInstruments = [&]() -> std::string {
        if (! engine.retireInstrumentHost (ctl)) return "instrument host is busy; retry";
        pendingHost.reset();
        liveRacks.clear();
        releaseSamplerBudget();
        pendingGeneration = 0;
        engine.plugins.outputLinks.clear(); // DAW-G2: the linked tracks lose their taps with the instrument graph
        if (instrumentGraphLive)
        {
            if (haveSpec) { const auto e = ctl.setGraph (lastSpec); if (! e.empty()) return e; } // flag stays set: retire can be retried
            instrumentGraphLive = false;
            ctl.reclaim();
        }
        return {};
    };
    auto instrumentStatus = [&]() {
        auto o = makeObject();
        auto* host = engine.instrumentHost.controlHost();
        if (host == nullptr) host = pendingHost.get();
        put (o, "state", juce::String (engine.instrumentHost.published() ? "active" : pendingHost ? "prepared" : "none"));
        if (host != nullptr)
        {
            const auto& s = host->stats();
            put (o, "routed", (juce::int64) s.routed.load()); put (o, "unsupported", (juce::int64) s.unsupported.load());
            put (o, "unknownTrack", (juce::int64) s.unknownTrack.load()); put (o, "lateEvents", (juce::int64) s.lateEvents.load());
            put (o, "refusals", (juce::int64) s.refusals.load()); put (o, "dispatches", (juce::int64) s.dispatches.load());
            put (o, "silenced", s.silenced.load());
            // DAW-E3e: where a live note stops (test-visible, no paths): dormant renders before the first span, the last
            // source failure (ClockMismatch, HostMuted, ...) and the hosted plugin instruments' link counters.
            static const char* const kStates[] = { "ready", "playing", "transportStopped", "needsChase", "clockMismatch", "rateChanged",
                                                   "generationRevoked", "dspRefused", "hostMuted", "mailboxOverflow" };
            const int f = s.lastFailure.load();
            put (o, "dormantRenders", (juce::int64) s.dormantRenders.load());
            put (o, "sourceFailure", juce::String (f >= 0 && f < (int) std::size (kStates) ? kStates[f] : "none"));
            const auto p = host->pluginStats();
            if (p.sources > 0)
            {
                auto l = makeObject();
                put (l, "sources", p.sources); put (l, "connected", p.connected);
                put (l, "blocks", (juce::int64) p.blocks); put (l, "silentBlocks", (juce::int64) p.silentBlocks);
                put (l, "lateEvents", (juce::int64) p.lateEvents); put (l, "droppedEvents", (juce::int64) p.droppedEvents);
                int linked = 0; // DAW-G2: tracks playing extra output buses of the hosted instruments
                for (const auto& [track, outs] : engine.plugins.outputLinks) linked += (int) outs.size();
                put (l, "linkedOutputs", linked);
                put (o, "plugin", l);
            }
        }
        {   // R12b (protocol 42): disk-streamed sampler samples; block counters are cumulative for the service's life
            const auto st = streams.stats();
            auto s = makeObject();
            put (s, "budgetBytes", (juce::int64) st.budgetBytes); put (s, "samples", st.samples); put (s, "inFlight", st.inFlight);
            put (s, "loadedBlocks", (juce::int64) st.loaded); put (s, "evictedBlocks", (juce::int64) st.evicted);
            put (s, "starved", (juce::int64) st.starved); put (s, "readFailures", (juce::int64) st.failures);
            put (o, "stream", s);
        }
        return o;
    };
    int code = 0;
    // R12b: block asks of streamed sampler samples go to main as `streamNeed { handle, frame, frames }` events (protocol 42).
    auto sendStreamAsks = [&]() -> bool {
        streamAsks.clear();
        streams.drainAsks (streamAsks);
        for (const auto& a : streamAsks)
        {
            auto d = makeObject();
            put (d, "handle", (juce::int64) a.handle); put (d, "frame", (juce::int64) a.frame); put (d, "frames", (juce::int64) a.frames);
            if (! sendJson (h, eventMsg ("streamNeed", d))) return false;
        }
        return true;
    };
    for (;;)
    {
        if (! sendStreamAsks()) break;
        DWORD avail = 0;
        if (! PeekNamedPipe (h, nullptr, 0, nullptr, &avail, nullptr)) break; // peer closed: exit quietly
        if (avail == 0)
        {
            Sleep (streams.busy() ? 1 : 10); // asks outstanding: answers are latency critical (head + prefetch cover ~0.4 s)
            if (engine.needsMessagePump()) // DAW-ASIO2: ASIO only; WASAPI sessions never pump (unchanged)
            {
                MSG m;
                for (int i = 0; i < 64 && PeekMessageW (&m, nullptr, 0, 0, PM_REMOVE); ++i)
                    if (m.message != WM_QUIT) { TranslateMessage (&m); DispatchMessageW (&m); }
            }
            engine.tick (h);
            continue;
        }
        uint8_t head[4];
        if (! readExact (h, head, 4)) break;
        const uint32_t len = (uint32_t) head[0] | ((uint32_t) head[1] << 8) | ((uint32_t) head[2] << 16) | ((uint32_t) head[3] << 24);
        if (len < 1 || len - 1 > kMaxBinaryBytes) { code = 4; break; }
        std::vector<uint8_t> body (len);
        if (! readExact (h, body.data(), len)) break;
        const uint8_t type = body[0];
        if (type == kFrameBinary)
        {
            // PCM chunk (protocol v3): u32 handle, u32 offsetFrames, u32 frames, u32 flags(0), frames*2 float32, little endian.
            // The same rules as decodeClipChunk() in shared/audioStream.ts. Always answered with a clipAck event (ok:false on a refusal),
            // so main's credit window never leaks.
            auto u32 = [&] (size_t at) { return (uint32_t) body[at] | ((uint32_t) body[at + 1] << 8) | ((uint32_t) body[at + 2] << 16) | ((uint32_t) body[at + 3] << 24); };
            const size_t payload = (size_t) len - 1;
            std::string why;
            uint32_t chHandle = 0, chOffset = 0, chFrames = 0, chFlags = 0;
            if (negotiated < 3) why = "needs protocol 3";
            else if (payload < 16 + 8) why = "chunk too short";
            else
            {
                chHandle = u32 (1);
                chOffset = u32 (5);
                chFrames = u32 (9);
                const uint32_t flags = chFlags = u32 (13);
                const size_t maxFrames = (kMaxBinaryBytes - 16) / 8;
                // flags 1 (protocol 42): answer to a streamNeed ask - offset = first frame of the asked block
                if (flags > 1 || (flags == 1 && negotiated < 42)) why = "unknown chunk flags";
                else if (chHandle < 1) why = "bad handle";
                else if (chFrames < 1 || chFrames > maxFrames) why = "bad chunk frame count";
                else if (payload != 16 + (size_t) chFrames * 8) why = "chunk length mismatch";
                else
                {
                    std::vector<float> samples ((size_t) chFrames * 2);
                    for (size_t i = 0; i < samples.size() && why.empty(); ++i)
                    {
                        const uint32_t bits = u32 (17 + i * 4);
                        std::memcpy (&samples[i], &bits, 4);
                        if (! std::isfinite (samples[i])) why = "non-finite sample";
                    }
                    if (why.empty()) why = flags == 1 ? streams.answer (chHandle, chOffset, chFrames, samples.data())
                                                      : clipStore.write (chHandle, chOffset, chFrames, samples.data());
                }
            }
            // Stream answers are not credit-counted by main (it answers asks one by one), so they get no clipAck.
            if (chFlags == 1 && negotiated >= 42) continue;
            auto ack = makeObject();
            put (ack, "handle", (juce::int64) chHandle);
            put (ack, "offset", (juce::int64) chOffset);
            put (ack, "frames", (juce::int64) chFrames);
            put (ack, "ok", why.empty());
            if (! why.empty()) put (ack, "error", juce::String (why));
            if (! sendJson (h, eventMsg ("clipAck", ack))) break;
            continue;
        }
        if (type != kFrameJson || len - 1 > kMaxJsonBytes) { code = 4; break; }

        const auto text = juce::String::fromUTF8 ((const char*) body.data() + 1, (int) (len - 1));
        juce::var parsed;
        Request req;
        juce::String error;
        if (! juce::JSON::parse (text, parsed).wasOk() || ! validateRequest (parsed, req, error))
        {
            int64_t id = 0;
            if (auto* o = parsed.getDynamicObject()) if (isSafeId (o->getProperty ("id"))) id = (int64_t) (double) o->getProperty ("id");
            if (! sendJson (h, replyError (id, error.isEmpty() ? "json parse error" : error))) break;
            continue;
        }

        bool shutdown = false;
        juce::var reply;
        if (requiredVersion (req.type) > negotiated)
            reply = replyError (req.id, "needs protocol " + juce::String (requiredVersion (req.type)));
        else if (negotiated < 14 && ((req.type.startsWith ("pluginSlot") && req.pluginSlot == -1)
                 || std::find (req.instrumentPlugins.begin(), req.instrumentPlugins.end(), true) != req.instrumentPlugins.end()))
            reply = replyError (req.id, "needs protocol 14"); // DAW-E3b instrument slot / plugin instrument track
        else if (negotiated < 42 && ((req.type.startsWith ("pluginSlot") && req.pluginSlot < -1)
                 || std::any_of (req.instrumentRacks.begin(), req.instrumentRacks.end(), [] (const auto& r) { return r.has_value(); })))
            reply = replyError (req.id, "needs protocol 42"); // MX-racksd instrument rack
        else if (req.type == "hello")
        {
            if (req.version < kMinProtocolVersion)
                reply = replyError (req.id, "unsupported protocol version");
            else
            {
                negotiated = std::min (req.version, kProtocolVersion); // the lower of the two; a v1 client keeps working
                auto r = makeObject();
                put (r, "version", negotiated);
                put (r, "engine", "juce-" + juce::String (JUCE_MAJOR_VERSION) + "." + juce::String (JUCE_MINOR_VERSION) + "." + juce::String (JUCE_BUILDNUMBER));
                reply = replyOk (req.id, r);
            }
        }
        else if (req.type == "ping")
            reply = replyOk (req.id, makeObject());
        else if (req.type == "getState")
        {
            auto r = describeDevices();
            put (r, "engine", "juce");
            put (r, "headless", true);
            put (r, "audioOpen", engine.isOpen());
            reply = replyOk (req.id, r);
        }
        else if (req.type == "selfTest")
        {
            // Enumeration only; the tone is a separate request (testTone) on an open device.
            auto r = describeDevices();
            put (r, "tone", "none");
            reply = replyOk (req.id, r);
        }
        else if (req.type == "listBackends")
            reply = replyOk (req.id, describeBackends());
        else if (req.type == "listDevices")
        {
            juce::String e;
            auto r = describeBackendDevices (req.backend, e, engine.openAsioDevice());
            reply = e.isNotEmpty() ? replyError (req.id, e) : replyOk (req.id, r);
        }
        else if (req.type == "openDevice")
        {
            const auto retired = retireInstruments(); // a new device may change the rate: the host never survives
            const auto e = retired.empty() ? engine.open (req.choice, {}) : juce::String (retired);
            if (e.isNotEmpty())
            {
                if (retired.empty()) engine.remember (req.choice);
                reply = replyError (req.id, e);
            }
            else
                reply = replyOk (req.id, engine.state());
        }
        else if (req.type == "closeDevice")
        {
            const auto retired = retireInstruments(); // device/rate change: the host never survives (Main re-prepares)
            if (! retired.empty()) reply = replyError (req.id, retired);
            else { engine.close (false); reply = replyOk (req.id, engine.state()); }
        }
        else if (req.type == "getDeviceState")
            reply = replyOk (req.id, engine.state());
        else if (req.type == "deviceControlPanel")
        {
            const auto retired = engine.openAsioDevice() != nullptr ? retireInstruments() : std::string(); // settings may change the rate
            const auto e = retired.empty() ? engine.showControlPanel() : juce::String (retired);
            reply = e.isNotEmpty() ? replyError (req.id, e) : replyOk (req.id, engine.state());
        }
        else if (req.type == "testTone")
        {
            if (! engine.isOpen()) reply = replyError (req.id, "no device is open");
            else { engine.setTone (req.flag); reply = replyOk (req.id, engine.state()); }
        }
        else if (req.type == "debugUnplug")
        {
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else { engine.unplug (req.flag); reply = replyOk (req.id, engine.state()); }
        }
        else if (req.type == "setGraph")
        {
            // Built and validated here (control thread), published to the audio thread by a Swap command.
            // A new graph replaces the instrument sources: retire the host first (re-prepare afterwards).
            auto e = retireInstruments();
            if (e.empty()) e = ctl.setGraph (req.graph);
            if (! e.empty()) reply = replyError (req.id, e);
            else
            {
                lastSpec = req.graph;
                haveSpec = true;
                engine.plugins.onGraph(); // DAW-E3a2: slots follow their track; slots of removed tracks are removed
                auto r = makeObject();
                put (r, "tracks", ctl.trackCount());
                put (r, "graphGen", (int) rt->currentGen());
                reply = replyOk (req.id, r);
            }
        }
        else if (req.type == "setAutomation")
        {
            // DAW-E7c: stage the part; on the last one the whole snapshot is validated again and published (Controller).
            auto& st = autoStage;
            const auto now = std::chrono::steady_clock::now();
            std::string e;
            if (req.autoPart == 0) { st = AutoStage {}; st.gen = (int64_t) req.autoGen; }
            else if (st.gen != (int64_t) req.autoGen || st.next != req.autoPart || now - st.last > std::chrono::seconds (5)) e = "automation part out of order";
            for (auto& w : req.autoLanes)
            {
                if (! e.empty()) break;
                auto& lanes = st.spec.lanes;
                const size_t np = w.lane.at.size();
                if (! lanes.empty() && w.i == (int) lanes.size() - 1)
                {
                    auto& last = lanes.back();
                    if (last.track != w.lane.track || last.kind != w.lane.kind || last.pos != w.lane.pos || last.param != w.lane.param) { e = "lane header changed between parts"; break; }
                    if (last.at.size() + np > mmrt::kMaxAutoPoints) { e = "lane points are invalid"; break; }
                    last.at.insert (last.at.end(), w.lane.at.begin(), w.lane.at.end());
                    last.v.insert (last.v.end(), w.lane.v.begin(), w.lane.v.end());
                    last.hold.insert (last.hold.end(), w.lane.hold.begin(), w.lane.hold.end());
                }
                else
                {
                    if (w.i != (int) lanes.size() || lanes.size() >= (size_t) mmrt::kMaxAutoLanes) { e = "lane index is invalid"; break; }
                    lanes.push_back (std::move (w.lane));
                }
                st.points += np;
                if (st.points > mmrt::kMaxAutoTotal) e = "too many points";
            }
            if (! e.empty()) { st = AutoStage {}; reply = replyError (req.id, juce::String (e)); }
            else if (++st.next < req.autoParts)
            {
                st.last = now;
                auto r = makeObject();
                put (r, "more", true);
                reply = replyOk (req.id, r);
            }
            else
            {
                mmrt::AutomationSpec spec = std::move (st.spec);
                spec.gen = req.autoGen;
                st = AutoStage {};
                int applied = 0, ignored = 0;
                const auto ce = ctl.setAutomation (spec, &applied, &ignored);
                if (! ce.empty()) reply = replyError (req.id, juce::String (ce));
                else
                {
                    auto r = makeObject();
                    put (r, "gen", (juce::int64) spec.gen);
                    put (r, "lanes", (int) spec.lanes.size());
                    put (r, "applied", applied);
                    put (r, "ignored", ignored);
                    reply = replyOk (req.id, r);
                }
            }
        }
        else if (req.type == "setTrack" || req.type == "setMaster")
        {
            const auto e = req.type == "setTrack" ? ctl.setTrack (req.track.toStdString(), req.update) : ctl.setMaster (req.gain);
            if (e.empty() && haveSpec)
            {
                if (req.type == "setMaster") lastSpec.master = req.gain;
                else
                    for (auto& t : lastSpec.tracks)
                        if (t.id == req.track.toStdString())
                        {
                            if (req.update.gain) t.gain = *req.update.gain;
                            if (req.update.pan) t.pan = *req.update.pan;
                            if (req.update.mute) t.mute = *req.update.mute;
                            if (req.update.solo) t.solo = *req.update.solo;
                        }
            }
            reply = e.empty() ? replyOk (req.id, makeObject()) : replyError (req.id, e);
        }
        else if (req.type == "pluginEditor") // DAW-E5a (protocol 16), design section 15
        {
            std::string e;
            auto r = makeObject();
            if (auto* run = engine.plugins.stateRunner (req.track.toStdString(), req.pluginSlot, req.pluginEpoch, e))
            {
                e = run->editorCommand (req.editorOp, req.editorRect, req.editorTitle, req.editorActivate);
                if (e.empty()) put (r, "accepted", true);
            }
            reply = e.empty() ? replyOk (req.id, r) : replyError (req.id, e);
        }
        else if (req.type.startsWith ("pluginState")) // DAW-E4a (protocol 15), design section 10
        {
            std::string e;
            auto r = makeObject();
            if (auto* run = engine.plugins.stateRunner (req.track.toStdString(), req.pluginSlot, req.pluginEpoch, e))
            {
                if (req.type == "pluginStatePut") e = run->statePut (req.stateOffset, req.stateTotal, req.stateData.data(), req.stateData.size());
                else if (req.type == "pluginStateApply") { e = run->stateApply (req.stateBytes, req.stateCrc); if (e.empty()) put (r, "accepted", true); }
                else if (req.type == "pluginStateGet") { run->stateGet(); put (r, "accepted", true); }
                else if (req.type == "pluginStateParams") { run->paramsGet(); put (r, "accepted", true); }
                else if (req.type == "pluginStateRelease") run->stateRelease (req.stateParams);
                else if (req.type == "pluginStatePull")
                {
                    std::vector<uint8_t> chunk; uint32_t total = 0;
                    e = run->statePull (req.stateOffset, chunk, total, req.stateParams);
                    if (e.empty())
                    {
                        put (r, "offset", (juce::int64) req.stateOffset);
                        put (r, "total", (juce::int64) total);
                        put (r, "data", juce::Base64::toBase64 (chunk.data(), chunk.size()));
                    }
                }
            }
            reply = e.empty() ? replyOk (req.id, r) : replyError (req.id, e);
        }
        else if (req.type.startsWith ("pluginSlot")) // DAW-E3a2 (protocol 13), design section 14
        {
            const auto track = req.track.toStdString();
            std::string e;
            auto r = makeObject();
            if (req.type == "pluginSlotAdd")
            {
                e = engine.plugins.add (track, req.pluginSlot, req.pluginAdd, engine.clockRunning(), engine.clockRate(), engine.clockFrames());
                if (e.empty()) { put (r, "accepted", true); put (r, "epoch", (juce::int64) engine.plugins.lastEpoch()); }
            }
            else if (req.type == "pluginSlotRemove")
            {
                if (req.pluginAll) engine.plugins.removeAll (true);
                else put (r, "removed", engine.plugins.remove (track, req.pluginSlot));
            }
            else if (req.type == "pluginSlotUnlock") engine.plugins.unlock();
            else if (req.type == "pluginSlotSet") e = engine.plugins.set (track, req.pluginSlot, req.pluginBypass, req.pluginMix);
            else if (req.type == "pluginSlotKill") e = engine.testHooks ? engine.plugins.kill (track, req.pluginSlot) : std::string ("test hooks are off");
            else if (req.type == "pluginSlotStatus")
            {
                juce::Array<juce::var> list;
                for (auto& s : engine.plugins.status()) list.add (slotEventJson (s));
                r.getDynamicObject()->setProperty ("slots", list);
            }
            else e = "unknown plugin slot request";
            reply = e.empty() ? replyOk (req.id, r) : replyError (req.id, e);
        }
        else if (req.type == "setInsert")
        {
            const auto e = ctl.setInsert (req.track.toStdString(), req.insertPos, req.insert);
            if (e.empty())
            {
                // 3589a: the graph an offline render mixes follows the live chain (only when the graph is chain-authoritative)
                if (haveSpec) mmrt::patchSpecInsert (lastSpec, req.track.toStdString(), req.insertPos, req.insert);
                auto r = makeObject();
                put (r, "latencySamples", ctl.chainLatency (req.track.toStdString(), rt->sampleRate()));
                reply = replyOk (req.id, r);
            }
            else reply = replyError (req.id, e);
        }
        else if (req.type == "transport")
        {
            std::string e;
            if (req.action == "play") e = ctl.play (req.atSample);
            else if (req.action == "stop") e = ctl.stop (req.atSample);
            else if (req.action == "locate") e = ctl.locate (req.position, req.atSample);
            else e = ctl.setLoop (req.loopStart, req.loopEnd, req.flag, req.atSample);
            if (e.empty() && (req.action == "stop" || req.action == "locate")) engine.cancelMidi();
            reply = e.empty() ? replyOk (req.id, engineState (*rt, ctl, engine)) : replyError (req.id, e);
        }
        else if (req.type == "midiOutputSelect")
        {
            std::string error;
            if (engine.rec.isRecording()) error = "Stop recording before changing MIDI outputs";
            for (const auto& pair : engine.midiInputs) if (pair.second->isCapturing()) error = "Stop MIDI capture before changing outputs";
            if (error.empty()) error = engine.midiOutputs.select (req.midiInputIds, engine.testHooks);
            reply = error.empty() ? replyOk (req.id, engine.midiOutputsJson()) : replyError (req.id, error);
        }
        else if (req.type == "midiOutputState")
        {
            engine.midiOutputs.poll (engine.testHooks);
            reply = replyOk (req.id, engine.midiOutputsJson());
        }
        else if (req.type == "midiClock") reply = replyOk (req.id, engine.midiClockJson());
        else if (req.type == "midiOutputSystem")
        {
            // Control thread: only an output already selected in MIDI devices is used (never opens one, never substitutes).
            const auto found = engine.midiOutputs.all().find (req.midiDeviceId);
            if (found == engine.midiOutputs.all().end() || ! engine.midiOutputs.isSelected (req.midiDeviceId)) reply = replyError (req.id, "MIDI output is not selected");
            else if (! found->second->isOpen()) reply = replyError (req.id, "MIDI output is not open");
            else
            {
                auto& port = *found->second;
                const int queued = port.enqueueSystem (req.midiSystemPackets, req.flag);
                auto o = makeObject();
                put (o, "queued", queued); put (o, "refused", (juce::int64) port.systemRefusedCount()); put (o, "sent", (juce::int64) port.systemSentCount());
                put (o, "nowHostNs", (juce::int64) hostNowNs()); reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "midiOutputTestRead" || req.type == "midiOutputTestHold" || req.type == "midiOutputDisconnect")
        {
            const auto found = engine.midiOutputs.all().find (req.midiDeviceId);
            if (! engine.testHooks || req.midiDeviceId != "mm-test-midi-output") reply = replyError (req.id, "test hooks are off or not a virtual test output");
            else if (found == engine.midiOutputs.all().end()) reply = replyError (req.id, "MIDI output is not selected");
            else
            {
                auto& port = *found->second;
                if (req.type == "midiOutputDisconnect") engine.midiOutputs.disconnected (req.midiDeviceId);
                if (req.type == "midiOutputTestHold") port.holdForTest (req.flag);
                auto o = engine.midiOutputsJson(); juce::Array<juce::var> events; mmmidi::SentPacket packet;
                if (req.type == "midiOutputTestRead") for (int n = 0; n < 128 && port.popSent (packet); ++n)
                {
                    auto p = makeObject(); juce::Array<juce::var> bytes;
                    for (int k = 0; k < packet.size; ++k) bytes.add ((int) packet.bytes[(size_t) k]);
                    put (p, "bytes", bytes); put (p, "eventId", (juce::int64) packet.eventId); put (p, "generation", (juce::int64) packet.generation);
                    put (p, "dueNs", (juce::int64) packet.dueNs); put (p, "sentNs", (juce::int64) packet.sentNs); put (p, "panic", packet.panic); put (p, "system", packet.system); events.add (p);
                }
                put (o, "events", events); put (o, "held", port.isHeldForTest()); put (o, "observerDropped", (juce::int64) port.observerLost()); reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "midiInputSelect")
        {
            const auto error = engine.selectMidiInputs (req.midiInputIds);
            reply = error.empty() ? replyOk (req.id, engine.midiInputsJson()) : replyError (req.id, error);
        }
        else if (req.type == "midiInputState")
        {
            engine.pollMidiInputs();
            reply = replyOk (req.id, engine.midiInputsJson());
        }
        else if (req.type == "midiRetroSet" || req.type == "midiRetroRead" || req.type == "midiRetroClear")
        {
            // Protocol 40: retrospective MIDI history (RAM only, MidiRetroRing.h). Independent of capture, takes and leases;
            // reads are non-destructive (a capture never changes the history). Control thread only.
            const auto found = engine.midiInputs.find (req.midiDeviceId);
            if (found == engine.midiInputs.end()) reply = replyError (req.id, "MIDI input is not selected or has no retained stream");
            else
            {
                auto& ring = found->second->retroRing();
                if (req.type == "midiRetroSet") ring.setEnabled (req.flag);
                else if (req.type == "midiRetroClear") ring.clear();
                auto o = makeObject(); juce::Array<juce::var> packets;
                uint64_t resume = ring.oldestSeq(), skipped = 0;
                if (req.type == "midiRetroRead")
                {
                    std::array<mmmidi::RetroPacket, 256> page;
                    const int count = ring.read (req.midiLeaseId, page.data(), (int) page.size(), resume, skipped);
                    for (int n = 0; n < count; ++n)
                    {
                        const auto& packet = page[(size_t) n];
                        auto p = makeObject(); juce::Array<juce::var> bytes;
                        for (int k = 0; k < packet.size; ++k) bytes.add ((int) packet.data[(size_t) k]);
                        put (p, "seq", (juce::int64) packet.seq); put (p, "data", bytes);
                        put (p, "deviceTimeSeconds", packet.deviceTimeSeconds); put (p, "receivedDeviceTimeSeconds", packet.receivedDeviceTimeSeconds);
                        put (p, "receivedHostNs", (juce::int64) packet.receivedHostNs); packets.add (p);
                    }
                }
                put (o, "enabled", ring.isEnabled()); put (o, "packets", packets);
                put (o, "next", (juce::int64) resume); put (o, "end", (juce::int64) ring.nextSeq()); put (o, "oldest", (juce::int64) ring.oldestSeq());
                put (o, "skipped", (juce::int64) skipped); put (o, "collisions", (juce::int64) ring.collisionCount());
                put (o, "capacity", (int) ring.capacity); put (o, "nowHostNs", (juce::int64) hostNowNs());
                reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "midiSyncSet" || req.type == "midiSyncPull")
        {
            // ST6a: MIDI clock / MTC bytes for the TS sync follower. Independent of capture; never touches takes or the lease.
            const auto found = engine.midiInputs.find (req.midiDeviceId);
            if (found == engine.midiInputs.end()) reply = replyError (req.id, "MIDI input is not selected or has no retained stream");
            else
            {
                auto& sync = found->second->syncInput();
                if (req.type == "midiSyncSet") sync.setEnabled (req.flag);
                auto o = makeObject(); juce::Array<juce::var> packets; mmmidi::SyncPacket packet;
                for (int n = 0; req.type == "midiSyncPull" && n < 256 && sync.pop (packet); ++n)
                {
                    auto p = makeObject(); juce::Array<juce::var> bytes;
                    for (int k = 0; k < packet.size; ++k) bytes.add ((int) packet.data[(size_t) k]);
                    put (p, "data", bytes); put (p, "receivedHostNs", (juce::int64) packet.receivedHostNs); packets.add (p);
                }
                put (o, "packets", packets); put (o, "enabled", sync.isEnabled());
                put (o, "accepted", (juce::int64) sync.acceptedCount()); put (o, "dropped", (juce::int64) sync.droppedCount());
                put (o, "nowHostNs", (juce::int64) hostNowNs());
                reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "ltcSet" || req.type == "ltcPull")
        {
            // ST6b: LTC reader / leader settings and decoded frames for the TS chase engine (timecodeChase.ts).
            auto& port = engine.ltc;
            if (req.type == "ltcSet")
            {
                auto s = port.settings();
                if (req.ltcReader) s.reader = *req.ltcReader;
                if (req.ltcLeader) s.leader = *req.ltcLeader;
                if (req.ltcLoopback) s.loopback = *req.ltcLoopback;
                if (req.ltcReaderCh) s.readerChannel = (int32_t) *req.ltcReaderCh;
                if (req.ltcLeaderCh) s.leaderChannel = (int32_t) *req.ltcLeaderCh;
                if (req.ltcRate) s.rateId = (int32_t) *req.ltcRate;
                if (req.ltcUserBits) s.userBits = (uint32_t) *req.ltcUserBits;
                if (req.ltcOffset) s.offsetFrames = *req.ltcOffset;
                if (req.ltcLevel) s.level = *req.ltcLevel;
                port.set (s);
            }
            const auto& s = port.settings();
            auto o = makeObject(); juce::Array<juce::var> frames; mmltc::Event e;
            for (int n = 0; req.type == "ltcPull" && n < 256 && port.pop (e); ++n)
            {
                auto f = makeObject();
                put (f, "tc", juce::Array<juce::var> { e.hours, e.minutes, e.seconds, e.frames });
                put (f, "userBits", (juce::int64) e.userBits); put (f, "dir", (int) e.dir); put (f, "drop", e.drop); put (f, "parityOk", e.parityOk);
                put (f, "hostNs", (juce::int64) e.hostNs); put (f, "frameSamples", (double) e.frameSamples);
                frames.add (f);
            }
            put (o, "frames", frames);
            put (o, "reader", s.reader); put (o, "readerChannel", s.readerChannel); put (o, "leader", s.leader); put (o, "leaderChannel", s.leaderChannel);
            put (o, "loopback", s.loopback); put (o, "rate", s.rateId); put (o, "userBits", (juce::int64) s.userBits); put (o, "level", (double) s.level);
            put (o, "offsetFrames", (juce::int64) s.offsetFrames);
            put (o, "decoded", (juce::int64) port.decoded()); put (o, "dropped", (juce::int64) port.dropped());
            put (o, "errors", (juce::int64) port.errors()); put (o, "dropouts", (juce::int64) port.dropouts());
            put (o, "leaderRunning", port.leaderRunning()); put (o, "leaderFrame", (juce::int64) port.leaderFrame());
            put (o, "nowHostNs", (juce::int64) hostNowNs());
            reply = replyOk (req.id, o);
        }
        else if (req.type == "midiInputPull" || req.type == "midiInputLease" || req.type == "midiInputAck" || req.type == "midiInputCapture" || req.type == "midiInputInject" || req.type == "midiInputDisconnect")
        {
            const auto found = engine.midiInputs.find (req.midiDeviceId);
            if (found == engine.midiInputs.end()) reply = replyError (req.id, "MIDI input is not selected or has no retained stream");
            else
            {
                auto& input = *found->second;
                if (req.type == "midiInputAck")
                {
                    reply = input.ackLease (req.midiLeaseId) ? replyOk (req.id, engine.midiInputsJson()) : replyError (req.id, "MIDI input acknowledgement does not match its outstanding batch");
                }
                else if (req.type == "midiInputPull" && input.hasLease())
                    reply = replyError (req.id, "A leased MIDI batch must be durably acknowledged before destructive pulls");
                else if (req.type == "midiInputCapture")
                {
                    if (! input.setCapture (req.flag)) reply = replyError (req.id, "MIDI input is interrupted, has pending events, or its callback did not stop in time");
                    else reply = replyOk (req.id, engine.midiInputsJson());
                }
                else if (req.type == "midiInputInject" || req.type == "midiInputDisconnect")
                {
                    const bool screenInput = req.midiDeviceId == "mm-screen-keyboard";
                    bool screenValid = true;
                    if (screenInput && req.type == "midiInputInject")
                    {
                        // Renderer-origin on-screen keyboard: only note on/off, pitch bend and CC1 (mod wheel), 3 bytes each.
                        if (req.midiTestMessages.size() > 64) screenValid = false;
                        for (const auto& b : req.midiTestMessages)
                        {
                            if (b.size() != 3 || b[1] > 127 || b[2] > 127) { screenValid = false; break; }
                            const int kind = b[0] & 0xF0;
                            if (! (kind == 0x80 || kind == 0x90 || kind == 0xE0 || (kind == 0xB0 && b[1] == 1))) { screenValid = false; break; }
                        }
                    }
                    if (screenInput && req.type == "midiInputDisconnect") reply = replyError (req.id, "the on-screen keyboard input cannot be disconnected this way");
                    else if (! screenInput && (! engine.testHooks || req.midiDeviceId != "mm-test-midi-input")) reply = replyError (req.id, "test hooks are off or not a virtual test input");
                    else if (! screenValid) reply = replyError (req.id, "on-screen keyboard messages are limited to note, pitch bend and mod wheel");
                    else if (req.type == "midiInputInject" && ! input.isOpen()) reply = replyError (req.id, "test MIDI input is closed");
                    else
                    {
                        if (req.type == "midiInputDisconnect") { input.disconnect(); engine.cancelMidi(); }
                        else for (const auto& bytes : req.midiTestMessages)
                        {
                            const juce::MidiMessage message (bytes.data(), (int) bytes.size(), juce::Time::getMillisecondCounterHiRes() / 1000.0);
                            input.handleIncomingMidiMessage (nullptr, message);
                        }
                        reply = replyOk (req.id, engine.midiInputsJson());
                    }
                }
                else
                {
                    if (req.type == "midiInputLease" && ! input.readLease()) { reply = replyError (req.id, "MIDI input lease identity exhausted; stop and retain this take"); }
                    else
                    {
                        auto o = makeObject(); juce::Array<juce::var> packets; mmmidi::InputPacket packet;
                        const bool leased = req.type == "midiInputLease";
                        for (int n = 0; n < 128; ++n)
                        {
                            if (leased) { if (size_t (n) >= input.leased().size()) break; packet = input.leased().at ((size_t) n); }
                            else if (! input.pop (packet)) break;
                            auto p = makeObject(); juce::Array<juce::var> bytes;
                            for (int k = 0; k < packet.size; ++k) bytes.add ((int) packet.data[(size_t) k]);
                            put (p, "data", bytes); put (p, "deviceTimeSeconds", packet.deviceTimeSeconds); put (p, "receivedDeviceTimeSeconds", packet.receivedDeviceTimeSeconds); put (p, "receivedHostNs", (juce::int64) packet.receivedHostNs); packets.add (p);
                        }
                        if (leased)
                        {
                            put (o, "leaseId", (juce::int64) input.leased().token());
                            put (o, "accepted", (juce::int64) input.acceptedCount()); put (o, "unsupported", (juce::int64) input.unsupportedCount());
                            put (o, "refused", (juce::int64) input.refusedCount()); put (o, "timing", (juce::int64) input.timingCount());
                        }
                        put (o, "packets", packets); put (o, "interrupted", input.isInterrupted()); put (o, "pending", input.hasPending()); put (o, "capturing", input.isCapturing());
                        reply = replyOk (req.id, o);
                    }
                }
            }
        }
        else if (req.type == "midiDevices")
        {
            // Explicit control-thread discovery only: never opens a port or starts capture.
            auto result = makeObject();
            auto inputs = juce::MidiInput::getAvailableDevices();
            if (engine.testHooks) inputs.add ({ "Test MIDI input (deterministic)", "mm-test-midi-input" });
            auto outputs = juce::MidiOutput::getAvailableDevices();
            if (engine.testHooks) outputs.add ({ "Test MIDI output (deterministic)", "mm-test-midi-output" });
            size_t bytes = 0;
            auto encode = [&] (const auto& devices) {
                juce::Array<juce::var> list;
                for (const auto& device : devices)
                {
                    auto d = makeObject();
                    put (d, "id", device.identifier); put (d, "name", device.name);
                    bytes += size_t (juce::JSON::toString (d, true).getNumBytesAsUTF8()) + 1;
                    list.add (d);
                }
                return list;
            };
            if (inputs.size() > 4096 || outputs.size() > 4096) reply = replyError (req.id, "MIDI device list exceeds discovery resource budget");
            else
            {
                put (result, "inputs", encode (inputs)); put (result, "outputs", encode (outputs));
                if (bytes > 60000) reply = replyError (req.id, "MIDI device list exceeds protocol frame budget; no devices omitted");
                else reply = replyOk (req.id, result);
            }
        }
        else if (req.type == "midiCancel")
        {
            engine.cancelMidi();
            reply = replyOk (req.id, engine.midiStatusJson());
        }
        else if (req.type == "midiStatus")
            reply = replyOk (req.id, engine.midiStatusJson());
        else if (req.type == "instrumentPrepare")
        {
            std::string error;
            if (! engine.instrumentsEnabled) error = "instruments are off";
            else if (! haveSpec) error = "no graph is set";
            else if (! engine.isOpen() && ! engine.isNull()) error = "a clock device must be open";
            else if (pendingHost || instrumentGraphLive || engine.instrumentHost.controlHost()) error = "an instrument host already exists";
            else
            {
                const auto generation = engine.midi.generation(); // captured before create; must still hold after the graph swap
                auto host = engine.createInstrumentHost (*rt, error);
                auto live = lastSpec;
                std::map<std::string, std::vector<std::string>> links; // DAW-G2: instrument track -> linked output tracks
                std::map<std::string, std::shared_ptr<mmsynth::RackInstrumentSource>> newRacks; // MX-racksd
                for (size_t n = 0; host && n < req.instrumentTracks.size(); ++n)
                {
                    auto spec = std::find_if (live.tracks.begin(), live.tracks.end(), [&] (const mmrt::TrackSpec& t) { return t.id == req.instrumentTracks[n].first; });
                    if (spec == live.tracks.end()) { error = "unknown graph track"; host.reset(); break; }
                    if (spec->instrument) { error = "graph track already has an instrument"; host.reset(); break; }
                    if (n < req.instrumentRacks.size() && req.instrumentRacks[n])
                    {
                        // MX-racksd: one hosted instrument per rack slot (plugin slots -1 .. -slots), played by one fan-out source.
                        std::vector<std::shared_ptr<mmsynth::PluginInstrumentLink>> rackLinks;
                        for (int k = 0; k < req.instrumentRacks[n]->slots; ++k)
                            rackLinks.push_back (engine.plugins.linkFor (req.instrumentTracks[n].first, PluginSlots::kInstrumentSlot - k));
                        auto rs = host->addRack (req.instrumentTracks[n].second, rackLinks, error);
                        if (rs) { rs->publish (req.instrumentRacks[n]->snap); newRacks[req.instrumentTracks[n].first] = rs; }
                        spec->instrument = rs;
                    }
                    else if (n < req.instrumentSamplers.size() && req.instrumentSamplers[n])
                    {
                        // Resolve clip handles against the ClipStore (shared_ptr pins the buffer); reserve each distinct clip once.
                        auto zones = std::vector<mmsynth::SamplerZoneSpec>();
                        for (const auto& wz : req.instrumentSamplers[n]->zones)
                        {
                            auto z = wz.second;
                            z.buf = clipStore.find (wz.first);
                            if (! z.buf) { error = "sampler zone references an unknown clip"; break; }
                            const int64_t residentFrames = z.buf->length.load();
                            if (streams.isStreamed (wz.first))
                            {
                                // R12b: a streamed clip's ClipBuf is only its head (reserved below); the rest lives in the pool,
                                // which has its own budget (streamBudget).
                                z.stream = streams.sampleFor (wz.first, z.buf, error);
                                if (! z.stream) break;
                                engine.streamPool.store (streams.poolPtr(), std::memory_order_release);
                                z.buf.reset();
                            }
                            if (reservedClips.insert (wz.first).second)
                            {
                                error = samplerBudget.reserve (residentFrames);
                                if (! error.empty()) { reservedClips.erase (wz.first); break; }
                                samplerReserved.emplace_back (wz.first, residentFrames);
                            }
                            zones.push_back (std::move (z));
                        }
                        if (! error.empty()) { host.reset(); break; }
                        spec->instrument = host->addSampler (req.instrumentTracks[n].second, zones, req.instrumentSamplers[n]->voices, error);
                    }
                    else if (n < req.instrumentPlugins.size() && req.instrumentPlugins[n])
                        // DAW-E3b: the hosted instrument plays once the track's instrument slot (pluginSlotAdd slot -1) is ready;
                        // until then (or while its host restarts) the track is silent.
                    {
                        const auto& outs = req.instrumentOutputs[n];
                        mmsynth::OfflineSourceFeed::Track shape { req.instrumentTracks[n].first, req.instrumentTracks[n].second };
                        shape.outputs = outs;
                        auto ps = host->addPlugin (req.instrumentTracks[n].second, engine.plugins.linkFor (req.instrumentTracks[n].first), error,
                                                   mmsynth::OfflineSourceFeed::outputsFor (shape));
                        spec->instrument = ps;
                        // DAW-G2: the linked tracks play the extra output buses (their sources are taps of this one)
                        if (ps && ! mmsynth::OfflineSourceFeed::attachOutputs (*host, ps, outs, live, error)) { host.reset(); break; }
                        if (ps && ! outs.empty()) for (const auto& o : outs) links[req.instrumentTracks[n].first].push_back (o.first);
                    }
                    else spec->instrument = host->addSource (req.instrumentTracks[n].second, req.instrumentVoices[n], error);
                    if (! spec->instrument) { host.reset(); break; }
                }
                if (! host) releaseSamplerBudget();
                if (host)
                {
                    error = ctl.setGraph (live); // publishes the graph with the sources (control thread; sources dormant until activate)
                    if (! error.empty()) releaseSamplerBudget();
                    else
                    {
                        pendingHost = std::move (host); pendingGeneration = generation; instrumentGraphLive = true;
                        engine.plugins.outputLinks = std::move (links); // DAW-G2: PDC of the linked tracks (syncLatency)
                        liveRacks = std::move (newRacks);
                        if (engine.midi.generation() != generation) { pendingGeneration = 0; error = "MIDI generation changed during prepare; retire and prepare again"; }
                    }
                }
            }
            if (! error.empty()) reply = replyError (req.id, error);
            else reply = replyOk (req.id, instrumentStatus());
        }
        else if (req.type == "instrumentActivate")
        {
            std::string error;
            if (! engine.instrumentsEnabled) error = "instruments are off";
            else if (! pendingHost) error = "no prepared instrument host";
            else if (engine.midi.generation() != pendingGeneration) error = "MIDI generation changed since prepare; retire and prepare again";
            else if (! pendingHost->activate()) error = "instrument host cannot activate";
            else if (! engine.publishInstrumentHost (pendingHost)) error = "an instrument host is already published";
            else pendingHost.reset(); // now owned by the slot; kept above until publish succeeded
            if (! error.empty()) reply = replyError (req.id, error);
            else reply = replyOk (req.id, instrumentStatus());
        }
        else if (req.type == "instrumentRetire")
        {
            const auto error = engine.instrumentsEnabled ? retireInstruments() : std::string ("instruments are off");
            if (! error.empty()) reply = replyError (req.id, error);
            else reply = replyOk (req.id, instrumentStatus());
        }
        else if (req.type == "instrumentStatus")
            reply = engine.instrumentsEnabled ? replyOk (req.id, instrumentStatus()) : replyError (req.id, "instruments are off");
        else if (req.type == "rackSet")
        {
            // MX-racksd: control thread publishes the compiled snapshot (macro changes arrive here); the callback reads it lock-free.
            const auto it = liveRacks.find (req.track.toStdString());
            if (! engine.instrumentsEnabled) reply = replyError (req.id, "instruments are off");
            else if (it == liveRacks.end()) reply = replyError (req.id, "no instrument rack on this track");
            else
            {
                bool fits = true;
                for (int k = 0; k < req.rackSnapshot.layerCount; ++k)
                {
                    const auto& l = req.rackSnapshot.layers[(size_t) k];
                    if (! l.passThrough && (l.slot < 0 || l.slot >= it->second->hosted())) fits = false;
                }
                if (! fits) reply = replyError (req.id, "rack layer names a slot the rack does not host");
                else
                {
                    it->second->publish (req.rackSnapshot);
                    auto o = makeObject();
                    put (o, "layers", req.rackSnapshot.layerCount);
                    reply = replyOk (req.id, o);
                }
            }
        }
        else if (req.type == "midiBatch")
        {
            bool routesValid = true;
            if (engine.midiOutputs.hasConsumer()) for (const auto& event : req.midiEvents) if (! engine.midiOutputs.accepts (event.track)) routesValid = false;
            if (! engine.testHooks && ! engine.midiOutputs.hasConsumer()) reply = replyError (req.id, "MIDI output consumer is unavailable in this build");
            else if (! routesValid) reply = replyError (req.id, "MIDI output target is unavailable; none enqueued");
            else if (! engine.isOpen() && ! engine.isNull()) reply = replyError (req.id, "a clock device must be open");
            else if (! engine.midi.pushBatch (req.midiEvents.data(), req.midiEvents.size())) reply = replyError (req.id, "MIDI queue full or batch precedes the previous batch; none enqueued");
            else reply = replyOk (req.id, engine.midiStatusJson());
        }
        else if (req.type == "noteRepeatSet")
        {
            // R14xb: control thread publishes; the audio callback picks it up at its next span (never waits on this).
            if (! engine.noteRepeat.publish (req.noteRepeat)) reply = replyError (req.id, "invalid note repeat settings");
            else
            {
                auto o = makeObject();
                put (o, "enabled", req.noteRepeat.enabled); put (o, "track", (juce::int64) req.noteRepeat.track);
                put (o, "rate", juce::String (mmrepeat::kRates[req.noteRepeat.rate])); put (o, "bpm", req.noteRepeat.bpm);
                reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "midiTestRead")
        {
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else
            {
                auto o = engine.midiStatusJson();
                juce::Array<juce::var> events;
                mmmidi::Observed observed;
                for (uint32_t n = 0; n < 128 && engine.midi.popObserved (observed); ++n)
                {
                    auto e = makeObject();
                    put (e, "eventId", (juce::int64) observed.event.id);
                    put (e, "sample", (juce::int64) observed.event.sample);
                    put (e, "offset", observed.offset);
                    events.add (e);
                }
                put (o, "events", events);
                reply = replyOk (req.id, o);
            }
        }
        else if (req.type == "getEngineState")
            reply = replyOk (req.id, engineState (*rt, ctl, engine));
        else if (req.type == "renderBlocks")
        {
            // Test hook: drives the engine on a fixed clock with no device (headless / null device). Refused while a device runs.
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else if (engine.isOpen() || engine.isNull()) reply = replyError (req.id, "a device is open");
            else reply = replyOk (req.id, renderOffline (*rt, ctl, req.sampleRate, (int) req.frames, (int) req.blockSize));
        }
        else if (req.type == "getLatency" || req.type == "getTransportState")
            reply = replyOk (req.id, engine.transportJson());
        else if (req.type == "getPdc") // DAW-E6 (protocol 17): graph ids and numbers only, never a path or plugin name
            reply = replyOk (req.id, pdcJson (ctl));
        else if (req.type == "pdcLowLatency")
        {
            // R12b (protocol 41): refused during a take (the take's alignment must not change under it); turning the mode off is
            // always allowed after the take. The re-plan swaps the graph with the usual crossfade; the audio thread never waits.
            if (engine.rec.isRecording() && (req.flag != ctl.lowLatency() || req.liveTracks != ctl.lowLatencyTracks()))
                reply = replyError (req.id, "stop recording to change the low-latency mode");
            else
            {
                const auto e = ctl.setLowLatency (req.flag, req.liveTracks);
                reply = e.empty() ? replyOk (req.id, pdcJson (ctl)) : replyError (req.id, juce::String (e));
            }
        }
        else if (req.type.startsWith ("monitor")) // MX-2b (protocol 22): atomic stores into MonitorMix; nothing here touches the track graph
        {
            std::string e;
            auto& mon = engine.mon;
            if (req.type == "monitorSource")
            {
                const int s = (int) req.monIndex;
                if (req.monHasInputs) e = mon.setSourceInputs (s, (int) req.monIn[0], (int) req.monIn[1]);
                if (req.monMode) mon.setSourceMode (s, *req.monMode);
                if (req.monArmed) mon.setSourceArmed (s, *req.monArmed);
                if (req.monGain) mon.setSourceGain (s, *req.monGain);
                if (req.monPan) mon.setSourcePan (s, *req.monPan);
                if (req.monMainLevel) mon.setSourceMainLevel (s, *req.monMainLevel);
                if (req.monHasExtra) engine.monExtraFrames[s] = (int) req.monExtra;
            }
            else if (req.type == "monitorCue")
            {
                const int c = (int) req.monIndex;
                if (req.monHasOutputs) e = mon.setCueOutputs (c, (int) req.monOut[0], (int) req.monOut[1]);
                if (req.monLevel) mon.setCueLevel (c, *req.monLevel);
                if (req.monMute) mon.setCueMute (c, *req.monMute);
                if (req.monLimiter) mon.setCueLimiter (c, *req.monLimiter, req.monCeilingDb ? *req.monCeilingDb : -6.0f);
            }
            else if (req.type == "monitorSend")
                mon.setSend ((int) req.monIndex, (int) req.monIndex2, *req.monLevel, req.monPost.value_or (true), req.monMute.value_or (false),
                             req.monFollowPan.value_or (true), req.monPan.value_or (0.0f));
            else if (req.type == "monitorCalibration") // IMM-calibration: atomic stores into the calibration stage; the mix and exports are untouched
                e = engine.calibration.configure (req.calCount, req.calOuts, req.calTrims, req.calDelays, req.calToneSpeaker, req.calToneDb, req.calToneSeconds);
            else if (req.type == "monitorSpeakers") // R12b-monitoring: atomic stores into the speaker stage; the mix and exports are untouched
            {
                e = engine.speakers.configure (req.spkOuts, req.spkTrims, req.spkDelays, req.spkBass, req.spkXover);
                if (e.empty()) engine.calibration.deactivate(); // back to a stereo layout: the stereo speaker stage plays again
            }
            else if (req.type == "monitorSection") // MX-2g: absent fields keep unity gain / stereo
            {
                if (req.monGain || req.monMono || (! req.monFbAutoMute && ! req.monFbClear)) // a pure feedback request keeps the speaker section as is
                    mon.setMonitorSection (req.monGain.value_or (1.0f), req.monMono.value_or (false));
                if (req.monFbAutoMute) mon.setFeedbackGuard (*req.monFbAutoMute);
                if (req.monFbClear && *req.monFbClear) mon.clearFeedback();
            }
            else if (req.type == "monitorTalkback")
            {
                if (req.monAction == "config")
                {
                    // absent fields keep the engine defaults: no input (talkback off), level 1, momentary, auto-dim -20 dB, no cues
                    e = mon.setTalkback (req.monHasInput ? (int) req.monInput : -1, req.monLevel.value_or (1.0f), req.monLatch.value_or (false),
                                         req.monAutoDim.value_or (true), req.monDimDb.value_or (-20.0f), req.monCueMask.value_or (0u));
                }
                else mon.talkbackButton (req.monAction == "press");
            }
            reply = e.empty() ? replyOk (req.id, engine.monitorStatusJson()) : replyError (req.id, juce::String (e));
        }
        else if (req.type == "getPerf") // DAW-E6c (protocol 18): turns per-node timing on (off 3 s after the last call)
        {
            engine.perfAskedAt = juce::Time::getMillisecondCounter();
            const bool wasOn = rt->perfTiming();
            rt->setPerfTiming (true);
            auto o = perfJson (*rt, ctl, engine);
            put (o, "timing", wasOn); // false = first call after a pause: node figures start with the next call
            reply = replyOk (req.id, o);
        }
        else if (req.type == "setClockMaster")
        {
            engine.master = req.master;
            reply = replyOk (req.id, engine.transportJson());
        }
        else if (req.type == "setTransportReports")
        {
            engine.reportHz = req.hz;
            reply = replyOk (req.id, makeObject());
        }
        else if (req.type == "setEngineWorkers") // DAW-MC2: now when nothing drives the engine, else at the next device (re)open
        {
            engine.requestedWorkers = req.workers;
            engine.applyWorkers();
            auto o = makeObject();
            put (o, "workers", rt->workerCount());
            put (o, "requested", engine.requestedWorkers);
            reply = replyOk (req.id, o);
        }
        else if (req.type == "openNullDevice")
        {
            if ((req.manual || req.loopbackDelay >= 0) && ! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else if (engine.isOpen()) reply = replyError (req.id, "a device is open");
            else if (const auto retired = retireInstruments(); ! retired.empty()) reply = replyError (req.id, retired);
            else
            {
                engine.startNull (req.sampleRate, req.bufferFrames, req.manual, false, req.loopbackDelay);
                reply = replyOk (req.id, engine.state());
            }
        }
        else if (req.type == "measureRoundTrip") // DAW-ASIO2c §5: no offset = measure now; offset = read the last recording
        {
            if (req.roundTripOffset < 0)
            {
                const auto e = engine.measureRoundTrip (req.roundTripInput, req.roundTripOutput);
                reply = e.empty() ? replyOk (req.id, engine.roundTripChunk (0)) : replyError (req.id, e);
            }
            else reply = engine.hasRoundTrip() ? replyOk (req.id, engine.roundTripChunk (req.roundTripOffset)) : replyError (req.id, "no round-trip recording");
        }
        else if (req.type == "measureSweep") // protocol 29: no offset = play the sweep and record; offset = read the recording
        {
            if (req.roundTripOffset < 0)
            {
                const auto e = engine.measureSweep (req.sweepStartHz, req.sweepEndHz, req.sweepSeconds, req.sweepLevel, req.sweepTail, req.roundTripInput);
                reply = e.empty() ? replyOk (req.id, engine.roundTripChunk (0)) : replyError (req.id, e);
            }
            else reply = engine.hasRoundTrip() ? replyOk (req.id, engine.roundTripChunk (req.roundTripOffset)) : replyError (req.id, "no sweep recording");
        }
        else if (req.type == "advanceNull")
        {
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else if (! engine.isNullManual()) reply = replyError (req.id, "no manual null clock is open");
            else
            {
                engine.advance (req.frames);
                reply = replyOk (req.id, engine.transportJson());
            }
        }
        else if (req.type == "streamBudget")
        {
            // R12b: the stream pool's RAM budget; fixed once the first streamed sample played (restart the service to change).
            const auto e = streams.setBudget (req.streamBudgetBytes);
            if (e.empty()) { auto r = makeObject(); put (r, "budgetBytes", (juce::int64) req.streamBudgetBytes); reply = replyOk (req.id, r); }
            else reply = replyError (req.id, juce::String (e));
        }
        else if (req.type == "loadClip" || req.type == "endClip" || req.type == "unloadClip" || req.type == "dropClipRange" || req.type == "streamClip")
        {
            std::string e;
            if (req.type == "loadClip" || req.type == "streamClip")
            {
                if ((engine.isOpen() || engine.isNull()) && (double) req.sampleRate != rt->sampleRate()) e = "clip sample rate differs from the engine rate";
                else if (req.type == "loadClip") e = clipStore.load ((uint32_t) req.handle, req.frames);
                else if (clipStore.find ((uint32_t) req.handle)) e = "clip handle already loaded";
                else
                {
                    // R12b: only the head is a ClipStore clip (main streams it like any clip, then endClip); the rest is asked
                    // for block by block once a sampler zone uses the handle.
                    e = streams.declare ((uint32_t) req.handle, req.frames, req.headFrames);
                    if (e.empty())
                    {
                        e = clipStore.load ((uint32_t) req.handle, streams.headCapacity ((uint32_t) req.handle));
                        if (! e.empty()) streams.forget ((uint32_t) req.handle);
                    }
                }
            }
            else if (req.type == "endClip") e = clipStore.end ((uint32_t) req.handle, req.frames);
            else if (req.type == "unloadClip") { e = clipStore.unload ((uint32_t) req.handle); streams.forget ((uint32_t) req.handle); }
            else e = clipStore.drop ((uint32_t) req.handle, req.clipOffset, req.frames);
            if (e.empty())
            {
                ctl.reclaim();
                auto r = makeObject();
                put (r, "clips", (int) clipStore.count());
                put (r, "frames", (juce::int64) clipStore.frames());
                if (req.type == "streamClip") put (r, "headFrames", (juce::int64) streams.headCapacity ((uint32_t) req.handle));
                reply = replyOk (req.id, r);
            }
            else
                reply = replyError (req.id, juce::String (e));
        }
        else if (req.type == "renderOffline")
        {
            // DAW-B8: starts a render session over the current graph; the PCM is fetched with renderPull (pull model: the
            // service never blocks on a slow reader, and a cancel is just the next request). The `events` form is a later release.
            endRender();
            if (parsedHasEvents(parsed)) reply = replyError (req.id, "an event list is not supported yet");
            else if (! haveSpec) reply = replyError (req.id, "no graph is set");
            else if (req.offlineInstruments && ! engine.instrumentsEnabled) reply = replyError (req.id, "instruments are off");
            else
            {
                // Instrument renders use a feed on the render's own private Engine; the live Engine, Handoff and sources are untouched.
                std::unique_ptr<mmrt::OfflineFeed> feed;
                std::string refusal;
                if (req.offlineInstruments)
                {
                    std::vector<mmsynth::OfflineSourceFeed::Track> tracks;
                    std::string zoneError;
                    for (size_t n = 0; n < req.instrumentTracks.size() && zoneError.empty(); ++n)
                    {
                        mmsynth::OfflineSourceFeed::Track tr { req.instrumentTracks[n].first, req.instrumentTracks[n].second, std::optional<mmsynth::Parameters> (req.instrumentVoices[n]) };
                        if (n < req.instrumentSamplers.size() && req.instrumentSamplers[n])
                        {
                            // Clip handles resolve against the ClipStore (shared_ptr pins the buffer for the render); no disk, no path.
                            std::vector<mmsynth::SamplerZoneSpec> zones;
                            for (const auto& wz : req.instrumentSamplers[n]->zones)
                            {
                                auto z = wz.second;
                                z.buf = clipStore.find (wz.first);
                                if (! z.buf) { zoneError = "sampler zone references an unknown clip"; break; }
                                // R12b: a streamed clip's ClipBuf is only its head; rendering it would silently cut the sample.
                                // Main loads offline samples fully (loadClip) until offline streaming exists.
                                if (streams.isStreamed (wz.first)) { zoneError = "streamed sampler zones cannot render offline"; break; }
                                zones.push_back (std::move (z));
                            }
                            tr.sampler = std::move (zones);
                            tr.samplerVoices = req.instrumentSamplers[n]->voices;
                        }
                        else if (n < req.instrumentRacks.size() && req.instrumentRacks[n])
                        {
                            // MX-racksd: one render link per hosted slot; the rack's snapshot is the live one at render start (preview = export)
                            for (int k = 0; k < req.instrumentRacks[n]->slots; ++k)
                            {
                                auto link = std::make_shared<mmsynth::PluginInstrumentLink>();
                                renderLinks[{ tr.graphId, PluginSlots::kInstrumentSlot - k }] = link;
                                tr.rackLinks.push_back (link);
                            }
                            tr.rackSnap = req.instrumentRacks[n]->snap;
                        }
                        else if (n < req.instrumentPlugins.size() && req.instrumentPlugins[n])
                        {
                            // DAW-E3b: the render's own link (never the live one); its host is started below from the slot
                            tr.plugin = std::make_shared<mmsynth::PluginInstrumentLink>();
                            renderLinks[{ tr.graphId, PluginSlots::kInstrumentSlot }] = tr.plugin;
                            if (n < req.instrumentOutputs.size()) tr.outputs = req.instrumentOutputs[n]; // DAW-G2: linked output tracks
                            for (const auto& o : tr.outputs) renderOutputLinks[tr.graphId].push_back (o.first);
                        }
                        tracks.push_back (std::move (tr));
                    }
                    if (zoneError.empty()) feed = std::make_unique<mmsynth::OfflineSourceFeed> (std::move (tracks), req.midiEvents);
                    else refusal = zoneError;
                }
                auto e = refusal.empty() ? offline.begin (lastSpec, &clipStore, req.offline, std::move (feed)) : refusal;
                if (e.empty())
                    if (const auto* a = ctl.automation()) e = offline.setAutomation (*a); // DAW-E7c: the live lanes, same engine code
                // DAW-E3a2 cp4: hosted plugins render through their own lockstep hosts (started now, attached by renderPull
                // once ready); bypassed / not running slots render dry and are listed.
                juce::Array<juce::var> bypassedList;
                if (e.empty())
                    for (const auto& s : engine.plugins.forRender())
                    {
                        // DAW-E3b: an instrument slot matters only when the render plays that track's plugin instrument
                        std::shared_ptr<mmsynth::PluginInstrumentLink> link;
                        if (PluginSlots::isInstrument (s.slot))
                        {
                            const auto it = renderLinks.find ({ s.track, s.slot });
                            if (it == renderLinks.end()) continue;
                            link = it->second;
                        }
                        if (s.bypassed)
                        {
                            if (link) link->bypassed.store (true); // renders silent, same as playback
                            auto b = makeObject();
                            put (b, "track", juce::String (s.track));
                            put (b, "slot", s.slot);
                            bypassedList.add (b);
                            continue;
                        }
                        std::string why;
                        auto runner = engine.plugins.renderRunner (s, req.offline.sampleRate, why);
                        if (! runner) { e = "plugin failed: " + s.track + " slot " + std::to_string (s.slot) + " (" + why + ")"; break; }
                        offlineWaiting.push_back ({ s.track, s.slot, runner.get(), link });
                        offline.hold (std::move (runner));
                    }
                // DAW-E3b: a plugin instrument track without a running instrument slot cannot render (main sends `plugin`
                // only for a track whose slot it added; this is the safety net, never silence presented as the plugin).
                if (e.empty())
                    for (const auto& [key, link] : renderLinks)
                        if (! link->bypassed.load() && std::none_of (offlineWaiting.begin(), offlineWaiting.end(), [&] (const RenderPluginWait& w) { return w.link == link; }))
                        { e = "plugin failed: " + key.first + " slot " + std::to_string (key.second) + " (not running)"; break; }
                if (! e.empty()) { endRender(); reply = replyError (req.id, juce::String (e)); }
                else
                {
                    auto r = makeObject();
                    put (r, "bypassedPlugins", bypassedList);
                    put (r, "plugins", (int) offlineWaiting.size());
                    put (r, "totalFrames", (juce::int64) offline.totalFrames());
                    put (r, "channels", mmrt::OfflineRender::kChannels);
                    put (r, "bitDepth", req.offline.bitDepth);
                    put (r, "sampleRate", req.offline.sampleRate);
                    put (r, "pullFrames", mmrt::OfflineRender::kPullFrames);
                    reply = replyOk (req.id, r);
                }
            }
        }
        else if (req.type == "renderPull")
        {
            // DAW-E3a2 cp4: plugin hosts of the render still starting -> attach the ready ones; a refused one fails the render;
            // otherwise reply `preparing` with no audio (main asks again; the pipe is never held by a host start).
            std::string pluginError;
            for (size_t i = 0; i < offlineWaiting.size() && pluginError.empty();)
            {
                auto& w = offlineWaiting[i];
                for (const auto& ev : w.r->takeEvents())
                    if (ev.state == "refused") pluginError = "plugin failed: " + w.track + " slot " + std::to_string (w.slot) + " (" + (ev.reason.empty() ? std::string ("refused") : ev.reason) + ")";
                if (! pluginError.empty()) break;
                if (w.r->readyNow() && w.link)
                {   // DAW-E3b: the render's plugin instrument source reads its host through the link
                    w.link->client.store (&w.r->host.client, std::memory_order_release);
                    offline.addPluginLatency (w.track, w.r->latencyNow()); // DAW-E6-2: same PDC as live (own latency only)
                    if (auto it = renderOutputLinks.find (w.track); it != renderOutputLinks.end()) // DAW-G2: every bus, same latency
                        for (const auto& t : it->second) offline.addPluginLatency (t, w.r->latencyNow());
                    offlineWaiting.erase (offlineWaiting.begin() + (std::ptrdiff_t) i);
                }
                else if (w.r->readyNow())
                {
                    const auto a = offline.attachPlugin (w.track, w.slot, &w.r->insert);
                    if (! a.empty()) { pluginError = "plugin failed: " + w.track + " slot " + std::to_string (w.slot) + " (" + a + ")"; break; }
                    offline.addPluginLatency (w.track, w.r->latencyNow()); // DAW-E6-2: lockstep = the plugin's own latency
                    offlineWaiting.erase (offlineWaiting.begin() + (std::ptrdiff_t) i);
                }
                else ++i;
            }
            if (! offline.active()) reply = replyError (req.id, "no render is running");
            else if (! pluginError.empty()) { endRender(); reply = replyError (req.id, juce::String (pluginError)); }
            else if (! offlineWaiting.empty())
            {
                auto r = makeObject();
                put (r, "frames", (juce::int64) 0);
                put (r, "rendered", (juce::int64) offline.renderedFrames());
                put (r, "data", juce::String());
                put (r, "done", false);
                put (r, "preparing", true);
                reply = replyOk (req.id, r);
            }
            else
            {
                std::vector<uint8_t> pcm;
                const auto n = offline.pull (req.frames, pcm);
                if (offline.feedFailed())
                {
                    // DAW-D10: a sample page was not ready (or the instrument feed failed): the render fails loudly, never a hole.
                    // DAW-E3a2 cp4: a plugin host that stopped answering fails it the same way, naming track + slot.
                    std::string why = offline.failure().empty() ? std::string ("an instrument sample was not ready; the render failed") : offline.failure();
                    for (const auto& [key, link] : renderLinks) // DAW-E3b: a hosted instrument that stopped answering
                        if (link->failed.load()) { why = "plugin failed: " + key.first + " slot " + std::to_string (key.second) + " (no answer)"; break; }
                    endRender();
                    reply = replyError (req.id, juce::String (why));
                }
                else
                {
                    auto r = makeObject();
                    put (r, "frames", (juce::int64) n);
                    put (r, "rendered", (juce::int64) offline.renderedFrames());
                    put (r, "data", juce::Base64::toBase64 (pcm.data(), pcm.size()));
                    const bool finished = offline.done();
                    put (r, "done", finished);
                    if (finished)
                    {
                        put (r, "floatHash", juce::String::toHexString ((juce::int64) offline.floatHash()));
                        put (r, "peak", offline.peakLevel());
                        put (r, "missingFrames", (juce::int64) offline.missingFrames());
                        put (r, "preRollSamples", (juce::int64) offline.preRollFrames()); // 3589aa: PDC + master look-ahead dropped
                        endRender();
                    }
                    reply = replyOk (req.id, r);
                }
            }
        }
        else if (req.type == "renderCancel")
        {
            endRender();
            reply = replyOk (req.id, makeObject());
        }
        else if (req.type == "captureStart")
        {
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else { engine.captureStart ((size_t) req.frames); reply = replyOk (req.id, makeObject()); }
        }
        else if (req.type == "captureRead")
            reply = engine.testHooks ? replyOk (req.id, engine.captureRead()) : replyError (req.id, "test hooks are off");
        else if (req.type == "bounceArm")
        {
            engine.bounceArm (req.position, req.frames);
            reply = replyOk (req.id, makeObject());
        }
        else if (req.type == "bounceRead")
            reply = replyOk (req.id, engine.bounceRead (req.frames));
        else if (req.type == "recConfigure")
        {
            const auto e = engine.recConfigure (req.recTracks, req.recSources, req.recSilence);
            reply = e.empty() ? replyOk (req.id, engine.recStatusJson (false)) : replyError (req.id, juce::String (e));
        }
        else if (req.type == "recTrack")
        {
            if (req.recTrack >= engine.rec.trackCount()) reply = replyError (req.id, "no such recording track");
            else if (req.hasSignal && engine.rec.isRecording()) reply = replyError (req.id, "cannot change record-on-signal while recording");
            else if (req.hasArmed && req.armed && (req.hasRecordSafe ? req.recordSafe : engine.rec.isRecordSafe ((int) req.recTrack)))
                reply = replyError (req.id, "record-safe is on for this track"); // nothing in the request is applied
            else
            {
                const int ti = (int) req.recTrack;
                std::string e;
                // Record-safe first (turning it on disarms); settings next, so an arm in the same request starts with them.
                // Record-on-signal is refused while recording (it applies between takes).
                if (req.hasRecordSafe) engine.rec.setRecordSafe (ti, req.recordSafe);
                if (req.hasSignal)
                    e = engine.rec.setRecordOnSignal (ti, req.signalEnabled, (float) std::pow (10.0, req.signalThresholdDb / 20.0), req.signalPreRoll);
                if (req.hasArmed && ! engine.rec.setArmed (ti, req.armed) && e.empty()) e = "record-safe is on for this track";
                if (req.hasRecGain) engine.rec.setGain (ti, req.recGain);
                if (req.hasMonitor) engine.rec.setMonitor (ti, req.monitorSoftware ? mmrec::MonitorMode::Software : mmrec::MonitorMode::Off);
                reply = e.empty() ? replyOk (req.id, engine.recStatusJson (false)) : replyError (req.id, juce::String (e));
            }
        }
        else if (req.type == "recStart")
        {
            // DAW-C5: the captured audio is pulled by main (recPull) and written there, encrypted for a protected profile; the service
            // keeps only a bounded in-memory queue and never writes it to disk.
            int armed = 0;
            {
                const auto e = engine.recStart (armed, req.hasRecWindow ? &req.recWindow : nullptr, req.hasRecOrigin);
                if (! e.empty()) reply = replyError (req.id, juce::String (e));
                else
                {
                    auto r = engine.recStatusJson (false);
                    put (r, "armed", armed);
                    reply = replyOk (req.id, r);
                }
            }
        }
        else if (req.type == "recStop")
        {
            if (! engine.rec.isRecording()) reply = replyError (req.id, "not recording");
            else { engine.recHalt(); engine.recEndSilence(); reply = replyOk (req.id, engine.recStatusJson (true)); }
        }
        else if (req.type == "recStatus")
            reply = replyOk (req.id, engine.recStatusJson (false));
        else if (req.type == "setNullInput")
        {
            const auto e = engine.testHooks ? engine.setNullInput ((int) req.channels) : std::string ("test hooks are off");
            reply = e.empty() ? replyOk (req.id, makeObject()) : replyError (req.id, juce::String (e));
        }
        else if (req.type == "recPull")
            reply = replyOk (req.id, engine.recPull ((int) req.recTrack, req.frames));
        else if (req.type == "tunerTap")
        {
            engine.tunerTap (req.armed);
            reply = replyOk (req.id, makeObject());
        }
        else if (req.type == "tunerRead")
            reply = replyOk (req.id, engine.tunerRead (req.frames));
        else if (req.type == "loudnessTap") // DAW-GAP-MT1
        {
            engine.loudnessTap (req.armed);
            reply = replyOk (req.id, engine.loudnessJson());
        }
        else if (req.type == "loudnessRead")
            reply = replyOk (req.id, engine.loudnessJson());
        else if (req.type == "loudnessReset")
        {
            engine.loudnessReset();
            reply = replyOk (req.id, engine.loudnessJson());
        }
        else if (req.type == "recSinkRead")
        {
            if (! engine.testHooks) reply = replyError (req.id, "test hooks are off");
            else if (engine.rec.isRecording()) reply = replyError (req.id, "recording is running");
            else reply = replyOk (req.id, engine.recSinkRead ((int) req.recTrack));
        }
        else if (req.type == "getSecurity")
            reply = replyOk (req.id, describePipeSecurity (h, user, clientVerified));
        else
        {
            engine.close (false);
            reply = replyOk (req.id, makeObject());
            shutdown = true;
        }

        if (! sendJson (h, reply)) break;
        if (req.type == "openDevice" || req.type == "closeDevice" || req.type == "testTone" || req.type == "debugUnplug" || req.type == "openNullDevice" || req.type == "deviceControlPanel")
            if (! sendJson (h, eventMsg ("deviceState", engine.state()))) break;
        if (! engine.flush (h)) break; // deviceLost / deviceRestored raised while handling the request
        if (shutdown) break;
    }
    engine.close (false);
    FlushFileBuffers (h);
    CloseHandle (h);
    return code;
}
} // namespace

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI juceInit;
    juce::String pipe, crashDir;
    bool headless = false, testHooks = false, streamTestRecording = false, instruments = false, crashTest = false;
    for (int i = 1; i < argc; ++i)
    {
        const juce::String a = juce::String::fromUTF8 (argv[i]);
        if (a == "--headless") headless = true;
        else if (a == "--crash-dir" && i + 1 < argc) crashDir = juce::String::fromUTF8 (argv[++i]);
        else if (a == "--plugin-stage-root" && i + 1 < argc)
        {
            // DAW-E3d: taken from the UTF-16 command line (argv is the ANSI code page; a profile path may not fit it)
            ++i;
            int wn = 0;
            if (LPWSTR* wa = CommandLineToArgvW (GetCommandLineW(), &wn))
            {
                if (i < wn) gPluginStageRoot = wa[i];
                LocalFree (wa);
            }
        }
        else if (a == "--crash-test") crashTest = true;
        else if (a == "--test-hooks") testHooks = true;
        else if (a == "--instruments") instruments = true;
        else if (a == "--stream-test-recording") streamTestRecording = true;
        else if (a == "--pipe" && i + 1 < argc) pipe = juce::String::fromUTF8 (argv[++i]);
    }
    if (! headless || ! pipe.startsWith ("\\\\.\\pipe\\mm-audio-") || (streamTestRecording && ! testHooks) || (crashTest && ! testHooks))
    {
        std::fputs ("usage: mm-audio-service --headless --pipe \\\\.\\pipe\\mm-audio-<id> [--test-hooks] [--crash-dir <existing dir>]\n", stderr);
        return 2;
    }
    // PQ-1: content-free native crash record (CrashHandler.h). Best effort: an unusable directory just means no record.
    if (crashDir.isNotEmpty()) mmcrash::install (crashDir.toWideCharPointer());
    if (crashTest)
    {
        // Test hook only (needs --test-hooks): deliberately faults so the record can be proven. Control thread, startup, never the
        // audio callback. It first holds a random 32-byte key on the heap and writes its hex to <crash-dir>/planted-key.hex so a
        // test can scan every dump for it (SEC-vault-real-crash-dumps); the key is never passed on the command line or environment.
        static juce::HeapBlock<juce::uint8> plantedKey (32);
        juce::Random::getSystemRandom().fillBitsRandomly (plantedKey.get(), 32);
        if (crashDir.isNotEmpty())
            juce::File (crashDir).getChildFile ("planted-key.hex").replaceWithText (juce::String::toHexString (plantedKey.get(), 32, 0));
        volatile int* bad = nullptr;
        *bad = 1;
    }
    return run (pipe, testHooks, streamTestRecording, instruments);
}
