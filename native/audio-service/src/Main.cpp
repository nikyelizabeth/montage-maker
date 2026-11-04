// mm-audio-service: native audio service for Montage Maker (ADR docs/spec/2026-11-04-daw-engine-adr.md, task DAW-B1b).
// Speaks the B1a control protocol (src/shared/audioProtocol.ts, version 1) as a client of a named pipe created by the
// Electron main process: mm-audio-service.exe --headless --pipe \\.\pipe\<name>
// This step: hello / ping / getState / selfTest / shutdown and a WASAPI device report. No audio is opened or played.
// Single-threaded and synchronous: one request, one reply, in order.
#include <juce_core/juce_core.h>
#include <juce_events/juce_events.h>
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_devices/juce_audio_devices.h>

#ifndef NOMINMAX
 #define NOMINMAX
#endif
#include <windows.h>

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

juce::var replyOk (int64_t id, juce::var result)
{
    auto* o = new juce::DynamicObject();
    o->setProperty ("type", "reply");
    o->setProperty ("id", id);
    o->setProperty ("ok", true);
    o->setProperty ("result", result);
    return juce::var (o);
}

juce::var replyError (int64_t id, const juce::String& error)
{
    auto* o = new juce::DynamicObject();
    o->setProperty ("type", "reply");
    o->setProperty ("id", id);
    o->setProperty ("ok", false);
    o->setProperty ("error", error.substring (0, 200));
    return juce::var (o);
}

juce::var makeObject() { return juce::var (new juce::DynamicObject()); }

// Same rules as validateRequest() in audioProtocol.ts: object, known type, safe non-negative integer id, no extra fields.
bool isSafeId (const juce::var& v)
{
    if (! (v.isInt() || v.isInt64() || v.isDouble()))
        return false;
    const double d = (double) v;
    return d >= 0 && d <= 9007199254740991.0 && d == (double) (int64_t) d;
}

struct Request { juce::String type; int64_t id = 0; int version = 0; };

bool validateRequest (const juce::var& v, Request& out, juce::String& error)
{
    auto* obj = v.getDynamicObject();
    if (obj == nullptr) { error = "message is not an object"; return false; }
    const auto type = obj->getProperty ("type");
    if (! type.isString()) { error = "unknown request type"; return false; }
    const auto t = type.toString();
    if (t != "hello" && t != "ping" && t != "getState" && t != "shutdown" && t != "selfTest")
    { error = "unknown request type"; return false; }
    if (! obj->hasProperty ("id") || ! isSafeId (obj->getProperty ("id"))) { error = "bad id"; return false; }
    const bool isHello = t == "hello";
    for (auto& nv : obj->getProperties())
    {
        const auto k = nv.name.toString();
        if (k != "type" && k != "id" && ! (isHello && k == "version")) { error = "unexpected field"; return false; }
    }
    if (isHello)
    {
        const auto ver = obj->getProperty ("version");
        if (! (ver.isInt() || ver.isInt64() || ver.isDouble()) || (double) ver != (double) (int64_t) (double) ver)
        { error = "bad version"; return false; }
        out.version = (int) (double) ver;
    }
    out.type = t;
    out.id = (int64_t) (double) obj->getProperty ("id");
    return true;
}

juce::var describeDevices()
{
    auto root = makeObject();
    juce::Array<juce::var> types;
    std::unique_ptr<juce::AudioIODeviceType> wasapi (juce::AudioIODeviceType::createAudioIODeviceType_WASAPI (juce::WASAPIDeviceMode::shared));
    if (wasapi != nullptr)
    {
        wasapi->scanForDevices();
        auto t = makeObject();
        t.getDynamicObject()->setProperty ("name", wasapi->getTypeName());
        auto names = [&] (bool input)
        {
            juce::Array<juce::var> a;
            for (auto& n : wasapi->getDeviceNames (input))
                a.add (n);
            return a;
        };
        t.getDynamicObject()->setProperty ("outputs", names (false));
        t.getDynamicObject()->setProperty ("inputs", names (true));
        t.getDynamicObject()->setProperty ("defaultOutput", wasapi->getDefaultDeviceIndex (false));
        t.getDynamicObject()->setProperty ("defaultInput", wasapi->getDefaultDeviceIndex (true));
        types.add (t);
    }
    root.getDynamicObject()->setProperty ("deviceTypes", types);
    return root;
}

int run (const juce::String& pipeName)
{
    std::wstring wname = pipeName.toWideCharPointer();
    HANDLE h = CreateFileW (wname.c_str(), GENERIC_READ | GENERIC_WRITE, 0, nullptr, OPEN_EXISTING, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE)
        return 3;

    int code = 0;
    for (;;)
    {
        uint8_t head[4];
        if (! readExact (h, head, 4)) break; // peer closed: exit quietly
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
                r.getDynamicObject()->setProperty ("version", kProtocolVersion);
                r.getDynamicObject()->setProperty ("engine", "juce-" + juce::String (JUCE_MAJOR_VERSION) + "." + juce::String (JUCE_MINOR_VERSION) + "." + juce::String (JUCE_BUILDNUMBER));
                reply = replyOk (req.id, r);
            }
        }
        else if (req.type == "ping")
            reply = replyOk (req.id, makeObject());
        else if (req.type == "getState")
        {
            auto r = describeDevices();
            r.getDynamicObject()->setProperty ("engine", "juce");
            r.getDynamicObject()->setProperty ("headless", true);
            r.getDynamicObject()->setProperty ("audioOpen", false);
            reply = replyOk (req.id, r);
        }
        else if (req.type == "selfTest")
        {
            // No tone yet: device I/O arrives with DAW-B2. This only proves device enumeration works.
            auto r = describeDevices();
            r.getDynamicObject()->setProperty ("tone", "none");
            reply = replyOk (req.id, r);
        }
        else
        {
            reply = replyOk (req.id, makeObject());
            shutdown = true;
        }

        if (! sendJson (h, reply)) break;
        if (shutdown) break;
    }
    FlushFileBuffers (h);
    CloseHandle (h);
    return code;
}
} // namespace

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI juceInit;
    juce::String pipe;
    bool headless = false;
    for (int i = 1; i < argc; ++i)
    {
        const juce::String a = juce::String::fromUTF8 (argv[i]);
        if (a == "--headless") headless = true;
        else if (a == "--pipe" && i + 1 < argc) pipe = juce::String::fromUTF8 (argv[++i]);
    }
    if (! headless || ! pipe.startsWith ("\\\\.\\pipe\\mm-audio-"))
    {
        std::fputs ("usage: mm-audio-service --headless --pipe \\\\.\\pipe\\mm-audio-<id>\n", stderr);
        return 2;
    }
    return run (pipe);
}
