// mm-audio-service: native audio service for Montage Maker (ADR docs/spec/2026-11-04-daw-engine-adr.md, tasks DAW-B1b, DAW-B2).
// Speaks the control protocol (src/shared/audioProtocol.ts, version 1) as a client of a named pipe created by the
// Electron main process: mm-audio-service.exe --headless --pipe \\.\pipe\<name> [--test-hooks]
// DAW-B2 adds device setup: backend/device listing, open/close, test tone, input level, xrun count, disconnect recovery.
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

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

namespace
{
constexpr int kProtocolVersion = 1;
constexpr uint32_t kMaxJsonBytes = 64 * 1024;
constexpr uint32_t kMaxBinaryBytes = 4 * 1024 * 1024;
constexpr uint8_t kFrameJson = 0;
constexpr uint8_t kFrameBinary = 1;

const int kSampleRates[] = { 44100, 48000, 88200, 96000 };
const int kBufferSizes[] = { 64, 128, 256, 512, 1024, 2048 };

struct BackendDef { const char* id; const char* label; bool available; const char* reason; };
const BackendDef kBackends[] = {
    { "wasapi-shared",    "WASAPI (shared)",    true,  "" },
    { "wasapi-exclusive", "WASAPI (exclusive)", true,  "" },
    { "asio",             "ASIO",               false, "not available in this build: the Steinberg ASIO licence agreement is not signed" },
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

struct Choice
{
    juce::String backend, outputId, inputId;
    int sampleRate = 0, bufferFrames = 0;
};

struct Request
{
    juce::String type;
    int64_t id = 0;
    int version = 0;
    juce::String backend;
    bool flag = false;
    Choice choice;
};

const char* fieldsFor (const juce::String& t)
{
    if (t == "hello") return "version";
    if (t == "listDevices") return "backend";
    if (t == "openDevice") return "backend,outputId,inputId,sampleRate,bufferFrames";
    if (t == "testTone") return "on";
    if (t == "debugUnplug") return "plugged";
    if (t == "ping" || t == "getState" || t == "shutdown" || t == "selfTest" || t == "listBackends" || t == "closeDevice" || t == "getDeviceState") return "";
    return nullptr;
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
        if (! isNumber (bf) || std::find (std::begin (kBufferSizes), std::end (kBufferSizes), (int) (double) bf) == std::end (kBufferSizes) || (double) bf != (double) (int) (double) bf)
        { error = "unsupported buffer size"; return false; }
        out.choice.backend = b.toString();
        out.choice.outputId = obj->getProperty ("outputId").toString();
        out.choice.inputId = obj->hasProperty ("inputId") ? obj->getProperty ("inputId").toString() : juce::String();
        out.choice.sampleRate = (int) (double) sr;
        out.choice.bufferFrames = (int) (double) bf;
    }
    return true;
}

std::unique_ptr<juce::AudioIODeviceType> makeType (const juce::String& backend)
{
    if (backend == "wasapi-shared")    return std::unique_ptr<juce::AudioIODeviceType> (juce::AudioIODeviceType::createAudioIODeviceType_WASAPI (juce::WASAPIDeviceMode::shared));
    if (backend == "wasapi-exclusive") return std::unique_ptr<juce::AudioIODeviceType> (juce::AudioIODeviceType::createAudioIODeviceType_WASAPI (juce::WASAPIDeviceMode::exclusive));
    return nullptr;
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
        put (o, "available", b.available);
        if (! b.available) put (o, "reason", b.reason);
        list.add (o);
    }
    auto r = makeObject();
    put (r, "backends", list);
    return r;
}

// Lists devices of one backend. Output devices are asked for their supported rates and buffer sizes.
juce::var describeBackendDevices (const juce::String& backend, juce::String& error)
{
    const auto* def = findBackend (backend);
    if (def == nullptr) { error = "unknown backend"; return {}; }
    if (! def->available) { error = def->reason; return {}; }
    auto type = makeType (backend);
    if (type == nullptr) { error = "backend not built"; return {}; }
    type->scanForDevices();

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
            juce::Array<juce::var> rates, buffers;
            std::unique_ptr<juce::AudioIODevice> dev (input ? type->createDevice ({}, names[i]) : type->createDevice (names[i], {}));
            if (dev != nullptr)
            {
                channels = (input ? dev->getInputChannelNames() : dev->getOutputChannelNames()).size();
                if (! input)
                {
                    for (auto r : dev->getAvailableSampleRates())
                        if (std::find (std::begin (kSampleRates), std::end (kSampleRates), (int) r) != std::end (kSampleRates)) rates.add ((int) r);
                    for (auto b : dev->getAvailableBufferSizes())
                        if (std::find (std::begin (kBufferSizes), std::end (kBufferSizes), b) != std::end (kBufferSizes)) buffers.add (b);
                }
            }
            put (o, "channels", channels);
            put (o, "sampleRates", rates);
            put (o, "bufferSizes", buffers);
            a.add (o);
        }
        return a;
    };
    auto r = makeObject();
    put (r, "backend", backend);
    put (r, "outputs", build (false));
    put (r, "inputs", build (true));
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

// ---- the device ----
class Engine : public juce::AudioIODeviceCallback
{
public:
    bool isOpen() const { return device != nullptr; }
    bool isDisconnected() const { return disconnected; }
    bool tone() const { return toneOn.load(); }
    bool testHooks = false;
    bool unplugged = false; // simulated, test hook only

    juce::String open (const Choice& c, const juce::String& reason)
    {
        close (false);
        const auto* def = findBackend (c.backend);
        if (def == nullptr) return "unknown backend";
        if (! def->available) return def->reason;
        auto t = makeType (c.backend);
        if (t == nullptr) return "backend not built";
        t->scanForDevices();
        if (! t->getDeviceNames (false).contains (c.outputId)) return "output device not found";
        if (c.inputId.isNotEmpty() && ! t->getDeviceNames (true).contains (c.inputId)) return "input device not found";
        std::unique_ptr<juce::AudioIODevice> d (t->createDevice (c.outputId, c.inputId));
        if (d == nullptr) return "could not create the device";
        juce::BigInteger ins, outs;
        const int nOut = std::min (2, d->getOutputChannelNames().size());
        const int nIn = c.inputId.isNotEmpty() ? std::min (2, d->getInputChannelNames().size()) : 0;
        if (nOut < 1) return "the output device has no channels";
        outs.setRange (0, nOut, true);
        if (nIn > 0) ins.setRange (0, nIn, true);
        const auto err = d->open (ins, outs, (double) c.sampleRate, c.bufferFrames);
        if (err.isNotEmpty()) return err.substring (0, 160);
        choice = c;
        type = std::move (t);
        device = std::move (d);
        errorFlag = false;
        disconnected = false;
        xrunsBase = 0;
        lastSr = (int) device->getCurrentSampleRate();
        lastXruns = 0;
        outPeak = 0.0f;
        inPeak = 0.0f;
        toneOn = false;
        toneGain = 0.0f;
        device->start (this);
        lastReason = reason;
        return {};
    }

    void close (bool keepChoice)
    {
        if (device != nullptr)
        {
            device->stop();
            device->close();
            device.reset();
        }
        type.reset();
        toneOn = false;
        if (! keepChoice) { haveChoice = false; disconnected = false; }
    }

    // The device vanished or failed: stop it cleanly, remember the choice, wait for it to come back.
    void markDisconnected (const juce::String& reason)
    {
        close (true);
        haveChoice = true;
        disconnected = true;
        lastReason = reason;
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
        }
        put (s, "tone", toneOn.load());
        const auto r = reasonOverride.isNotEmpty() ? reasonOverride : lastReason;
        if (r.isNotEmpty()) put (s, "reason", r);
        return s;
    }

    // Called every loop turn. Returns events to send.
    void tick (HANDLE h)
    {
        const auto now = juce::Time::getMillisecondCounter();
        bool changed = false;
        if (device != nullptr)
        {
            if (tone() && now - toneStarted > 3000) { toneOn = false; changed = true; }
            const int sr = (int) device->getCurrentSampleRate();
            const int x = std::max (0, device->getXRunCount());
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
            if (device != nullptr && now - lastMeter > 100)
            {
                lastMeter = now;
                auto m = makeObject();
                put (m, "outputPeak", (double) outPeak.exchange (0.0f));
                put (m, "inputPeak", (double) inPeak.exchange (0.0f));
                sendJson (h, eventMsg ("meters", m));
            }
        }
        else if (disconnected && haveChoice && now - lastScan > 1000)
        {
            lastScan = now;
            if (! unplugged && deviceListed (choice.backend, choice.outputId, choice.inputId))
            {
                const auto c = choice;
                if (open (c, "device reconnected").isEmpty())
                    sendJson (h, eventMsg ("deviceState", state()));
            }
        }
    }

    void remember (const Choice& c) { choice = c; haveChoice = true; }

    // AudioIODeviceCallback: audio thread. Atomics only.
    void audioDeviceAboutToStart (juce::AudioIODevice* d) override
    {
        sr = std::max (1.0, d->getCurrentSampleRate());
        phase = 0.0;
    }
    void audioDeviceStopped() override {}
    void audioDeviceError (const juce::String&) override { errorFlag = true; }

    void audioDeviceIOCallbackWithContext (const float* const* in, int nIn, float* const* out, int nOut, int n, const juce::AudioIODeviceCallbackContext&) override
    {
        float ip = 0.0f;
        for (int c = 0; c < nIn; ++c)
            if (in[c] != nullptr)
                for (int i = 0; i < n; ++i) ip = std::max (ip, std::abs (in[c][i]));
        if (ip > inPeak.load()) inPeak = ip;

        const float target = toneOn.load() ? kToneLevel : 0.0f;
        const float step = kToneLevel / (float) (0.05 * sr); // 50 ms fade in and out
        const double inc = 2.0 * juce::MathConstants<double>::pi * 440.0 / sr;
        float op = 0.0f;
        for (int i = 0; i < n; ++i)
        {
            if (toneGain < target) toneGain = std::min (target, toneGain + step);
            else if (toneGain > target) toneGain = std::max (target, toneGain - step);
            const float s = toneGain > 0.0f ? toneGain * (float) std::sin (phase) : 0.0f;
            phase += inc;
            if (phase > 2.0 * juce::MathConstants<double>::pi) phase -= 2.0 * juce::MathConstants<double>::pi;
            op = std::max (op, std::abs (s));
            for (int c = 0; c < nOut; ++c)
                if (out[c] != nullptr) out[c][i] = s;
        }
        if (op > outPeak.load()) outPeak = op;
    }

private:
    static constexpr float kToneLevel = 0.0631f; // -24 dBFS
    std::unique_ptr<juce::AudioIODeviceType> type;
    std::unique_ptr<juce::AudioIODevice> device;
    Choice choice;
    bool haveChoice = false, disconnected = false;
    juce::String lastReason;
    int lastSr = 0, lastXruns = 0, xrunsBase = 0;
    uint32_t lastScan = 0, lastMeter = 0, toneStarted = 0;
    std::atomic<bool> errorFlag { false }, toneOn { false };
    std::atomic<float> outPeak { 0.0f }, inPeak { 0.0f };
    float toneGain = 0.0f;
    double phase = 0.0, sr = 48000.0;
};

int run (const juce::String& pipeName, bool testHooks)
{
    std::wstring wname = pipeName.toWideCharPointer();
    HANDLE h = CreateFileW (wname.c_str(), GENERIC_READ | GENERIC_WRITE, 0, nullptr, OPEN_EXISTING, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE)
        return 3;

    Engine engine;
    engine.testHooks = testHooks;
    int code = 0;
    for (;;)
    {
        DWORD avail = 0;
        if (! PeekNamedPipe (h, nullptr, 0, nullptr, &avail, nullptr)) break; // peer closed: exit quietly
        if (avail == 0)
        {
            Sleep (10);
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
        if (type == kFrameBinary) continue; // reserved, ignored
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
        if (req.type == "hello")
        {
            if (req.version != kProtocolVersion)
                reply = replyError (req.id, "unsupported protocol version");
            else
            {
                auto r = makeObject();
                put (r, "version", kProtocolVersion);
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
            auto r = describeBackendDevices (req.backend, e);
            reply = e.isNotEmpty() ? replyError (req.id, e) : replyOk (req.id, r);
        }
        else if (req.type == "openDevice")
        {
            const auto e = engine.open (req.choice, {});
            if (e.isNotEmpty())
            {
                engine.remember (req.choice);
                reply = replyError (req.id, e);
            }
            else
                reply = replyOk (req.id, engine.state());
        }
        else if (req.type == "closeDevice")
        {
            engine.close (false);
            reply = replyOk (req.id, engine.state());
        }
        else if (req.type == "getDeviceState")
            reply = replyOk (req.id, engine.state());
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
        else
        {
            engine.close (false);
            reply = replyOk (req.id, makeObject());
            shutdown = true;
        }

        if (! sendJson (h, reply)) break;
        if (req.type == "openDevice" || req.type == "closeDevice" || req.type == "testTone" || req.type == "debugUnplug")
            if (! sendJson (h, eventMsg ("deviceState", engine.state()))) break;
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
    juce::String pipe;
    bool headless = false, testHooks = false;
    for (int i = 1; i < argc; ++i)
    {
        const juce::String a = juce::String::fromUTF8 (argv[i]);
        if (a == "--headless") headless = true;
        else if (a == "--test-hooks") testHooks = true;
        else if (a == "--pipe" && i + 1 < argc) pipe = juce::String::fromUTF8 (argv[++i]);
    }
    if (! headless || ! pipe.startsWith ("\\\\.\\pipe\\mm-audio-"))
    {
        std::fputs ("usage: mm-audio-service --headless --pipe \\\\.\\pipe\\mm-audio-<id> [--test-hooks]\n", stderr);
        return 2;
    }
    return run (pipe, testHooks);
}
