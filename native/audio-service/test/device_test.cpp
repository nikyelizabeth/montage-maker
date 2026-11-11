// DAW-ASIO2: device-session rules (src/DeviceSession.h) against a fake ASIO-like device, no hardware and no driver.
// The fake reports its own buffer sizes, rates and latencies, refuses setups it does not list, can fail to open (driver held
// by another application) and restarts itself the way JUCE's ASIO device does on a driver reset (stop -> close -> open -> start).
//   mm-device-test.exe   runs every test, exit code 0 = all passed
#include "../src/DeviceSession.h"
#include <cstdio>
#include <functional>
#include <vector>

namespace
{
int failures = 0;
void check (bool ok, const char* what)
{
    if (! ok) { ++failures; std::printf ("FAIL: %s\n", what); }
}

class FakeAsio : public juce::AudioIODevice
{
public:
    juce::Array<double> rates { 44100.0, 48000.0, 96000.0 };
    juce::Array<int> buffers { 64, 128, 256, 512 };
    int preferred = 256, inLat = 0, outLat = 0;
    bool failOpen = false;
    int opens = 0;

    FakeAsio() : juce::AudioIODevice ("Fake ASIO", "ASIO") {}
    juce::StringArray getOutputChannelNames() override { return { "Out 1", "Out 2" }; }
    juce::StringArray getInputChannelNames() override { return { "In 1", "In 2" }; }
    juce::Array<double> getAvailableSampleRates() override { return rates; }
    juce::Array<int> getAvailableBufferSizes() override { return buffers; }
    int getDefaultBufferSize() override { return preferred; }
    juce::String open (const juce::BigInteger&, const juce::BigInteger&, double sr, int buf) override
    {
        ++opens;
        if (failOpen) return "ASIOInit failed";
        if (! rates.contains (sr)) return "sample rate not supported";
        if (! buffers.contains (buf)) return "buffer size not supported";
        rate = sr; buffer = buf; isOpenNow = true;
        inLat = buf + 32; outLat = buf + 48; // driver latency follows the buffer, like real drivers
        return {};
    }
    void close() override { stop(); isOpenNow = false; }
    bool isOpen() override { return isOpenNow; }
    void start (juce::AudioIODeviceCallback* cb) override { if (cb != nullptr) { cb->audioDeviceAboutToStart (this); callback = cb; } }
    void stop() override { auto* cb = callback; callback = nullptr; if (cb != nullptr) cb->audioDeviceStopped(); }
    bool isPlaying() override { return callback != nullptr; }
    juce::String getLastError() override { return {}; }
    int getCurrentBufferSizeSamples() override { return buffer; }
    double getCurrentSampleRate() override { return rate; }
    int getCurrentBitDepth() override { return 24; }
    juce::BigInteger getActiveOutputChannels() const override { return 3; }
    juce::BigInteger getActiveInputChannels() const override { return 3; }
    int getOutputLatencyInSamples() override { return outLat; }
    int getInputLatencyInSamples() override { return inLat; }
    bool hasControlPanel() const override { return true; }

    // What JUCE's ASIOAudioIODevice::timerCallback does after kAsioResetRequest / kAsioBufferSizeChange / a rate change.
    void driverReset (double newRate, int newBuffer)
    {
        auto* old = callback;
        close();
        rate = newRate; buffer = newBuffer; isOpenNow = true;
        inLat = newBuffer + 32; outLat = newBuffer + 48;
        if (old != nullptr) start (old);
    }

private:
    double rate = 0; int buffer = 0; bool isOpenNow = false;
    juce::AudioIODeviceCallback* callback = nullptr;
};

struct Cb : juce::AudioIODeviceCallback
{
    mmdev::ResetWatch* watch = nullptr;
    int started = 0;
    void audioDeviceIOCallbackWithContext (const float* const*, int, float* const*, int, int, const juce::AudioIODeviceCallbackContext&) override {}
    void audioDeviceAboutToStart (juce::AudioIODevice*) override { ++started; }
    void audioDeviceStopped() override { watch->onStopped(); }
};

void backendList()
{
    std::printf ("backend list\n");
    const auto off = mmdev::asioStatus (false, 3);
    check (! off.available && off.reason.startsWith ("not available in this build"), "default build: asio unavailable, 'not available in this build'");
    check (! off.reason.containsIgnoreCase ("not signed"), "default build reason no longer says the agreement is not signed");
    const auto none = mmdev::asioStatus (true, 0);
    check (! none.available && none.reason == "no ASIO driver installed", "ASIO build without a driver: 'no ASIO driver installed'");
    check (mmdev::asioStatus (true, 1).available, "ASIO build with a driver: available");
    check (mmdev::asioPairRule ("Focusrite USB ASIO", "").isEmpty(), "input off is fine");
    check (mmdev::asioPairRule ("Focusrite USB ASIO", "Focusrite USB ASIO").isEmpty(), "same driver for in/out is fine");
    check (mmdev::asioPairRule ("Focusrite USB ASIO", "ASIO4ALL v2").isNotEmpty(), "two different ASIO drivers are refused");
    check (mmdev::asioOpenError ("X", "ASIOInit failed").contains ("in use by another application"), "open error names the multi-client cause");
}

void negotiation()
{
    std::printf ("buffer/rate negotiation\n");
    FakeAsio d;
    auto n = mmdev::negotiate (d, 48000, 128);
    check (n.rate == 48000 && n.buffer == 128 && ! n.rateChanged && ! n.bufferChanged, "listed rate and buffer are kept");
    n = mmdev::negotiate (d, 48000, 1024);
    check (n.buffer == 256 && n.bufferChanged, "unlisted buffer -> driver's preferred buffer");
    d.preferred = 4096; // driver prefers something it does not list (seen with wrappers)
    n = mmdev::negotiate (d, 48000, 1024);
    check (n.buffer == 512, "preferred not listed -> nearest listed buffer");
    d.preferred = 256;
    n = mmdev::negotiate (d, 88200, 256);
    check (n.rate == 96000 && n.rateChanged, "unlisted rate, device closed -> nearest listed rate");
    juce::Array<double> rates { 44100.0, 48000.0 };
    n = mmdev::negotiate (rates, { 64 }, 44100.0, 64, 192000, 64);
    check (n.rate == 44100, "unlisted rate -> the driver's current rate when it is listed");
    n = mmdev::negotiate ({}, {}, 0.0, 0, 48000, 333);
    check (n.rate == 48000 && n.buffer == 333 && ! n.rateChanged && ! n.bufferChanged, "a driver that reports nothing keeps the request");
    n = mmdev::negotiate ({ 48000.0 }, { 8, 32768 }, 48000.0, 8, 48000, 256);
    check (n.buffer == 256 && ! n.bufferChanged, "sizes outside 16..16384 are never chosen");
}

void openAndRevert()
{
    std::printf ("open, refusal and revert\n");
    FakeAsio d;
    auto r = mmdev::openNegotiated (d, 3, 3, 48000, 2048, 0, 0);
    check (r.error.isEmpty() && d.isOpen() && d.getCurrentBufferSizeSamples() == 256, "opens with the negotiated (preferred) buffer");
    check (mmdev::snapshot (d).inLatency == 256 + 32 && mmdev::snapshot (d).outLatency == 256 + 48, "driver-reported latency read back");
    d.close();
    d.buffers = { 64 }; // the driver now only lists 64, but refuses it (a broken driver): revert to the last working setup
    d.rates = { 48000.0 };
    struct Refusing : FakeAsio
    {
        juce::String open (const juce::BigInteger& i, const juce::BigInteger& o, double sr, int buf) override
        { if (buf == 64) { ++opens; return "ASIOCreateBuffers failed"; } buffers = { 64, 256 }; return FakeAsio::open (i, o, sr, buf); }
    } bad;
    bad.buffers = { 64 }; bad.rates = { 48000.0 };
    r = mmdev::openNegotiated (bad, 3, 3, 48000, 64, 48000, 256);
    check (r.reverted && bad.isOpen() && bad.getCurrentBufferSizeSamples() == 256, "a refused request reverts to the last working setup");
    check (r.error.contains ("ASIOCreateBuffers"), "the driver's error text is kept for the user");
    FakeAsio held; held.failOpen = true;
    r = mmdev::openNegotiated (held, 3, 3, 48000, 256, 48000, 256);
    check (r.error.isNotEmpty() && ! r.reverted && ! held.isOpen(), "a held driver fails cleanly (caller falls back to WASAPI)");
}

void driverReset()
{
    std::printf ("driver reset\n");
    FakeAsio d;
    mmdev::ResetWatch watch;
    Cb cb; cb.watch = &watch;
    check (mmdev::openNegotiated (d, 3, 3, 48000, 256, 0, 0).error.isEmpty(), "open");
    d.start (&cb);
    watch.arm();
    const auto before = mmdev::snapshot (d);
    check (! watch.takeRestart() && mmdev::resetReason (false, before, mmdev::snapshot (d)).isEmpty(), "no reset: nothing to do");
    d.driverReset (48000.0, 512); // kAsioBufferSizeChange from the driver's control panel
    check (cb.started == 2, "the callback was restarted by the driver reset");
    const bool restarted = watch.takeRestart();
    check (restarted, "the restart is noticed");
    check (mmdev::resetReason (restarted, before, mmdev::snapshot (d)).contains ("buffer size changed to 512"), "reason names the new buffer size");
    check (! watch.takeRestart(), "one restart is reported once");
    const auto mid = mmdev::snapshot (d);
    d.driverReset (44100.0, 512); // external clock / rate change
    check (mmdev::resetReason (watch.takeRestart(), mid, mmdev::snapshot (d)).contains ("sample rate changed to 44100"), "rate change is reported");
    const auto same = mmdev::snapshot (d);
    d.driverReset (44100.0, 512); // kAsioResyncRequest: same setup
    check (mmdev::resetReason (watch.takeRestart(), same, mmdev::snapshot (d)) == "driver reset", "a resync with the same setup still counts as a reset");
    // Our own close also stops the callback: re-arming afterwards keeps it from being reported as a driver reset.
    d.close();
    watch.arm();
    check (! watch.takeRestart(), "own close is not a driver reset after re-arming");
}

// §4: channel names come from the open device, capped at 32 names x 64 chars; blank names get "Channel N".
void channelNames()
{
    std::printf ("channel names\n");
    FakeAsio d;
    auto outs = mmdev::channelNameList (d.getOutputChannelNames());
    check (outs.size() == 2 && outs[0] == "Out 1" && outs[1] == "Out 2", "output names from the device, in order");
    check (mmdev::channelNameList (d.getInputChannelNames()).joinIntoString ("|") == "In 1|In 2", "input names from the device");
    juce::StringArray many;
    for (int i = 0; i < 40; ++i) many.add (i == 3 ? juce::String ("  ") : "Line " + juce::String (i + 1));
    many.set (5, juce::String::repeatedString ("x", 100));
    const auto capped = mmdev::channelNameList (many);
    check (capped.size() == 32, "at most 32 channel names");
    check (capped[3] == "Channel 4", "blank name -> 'Channel N' at its index");
    check (capped[5].length() == 64, "names cut to 64 characters");
    check (capped[31] == "Line 32", "order kept up to the cap");
    check (mmdev::channelNameList ({}).isEmpty(), "no channels -> empty list");
}

// DAW-ASIO2c §4: the chosen stereo pair is the active output bitmask the driver is opened with.
void outputChannelChoice()
{
    std::printf ("output channel choice\n");
    struct Fake4 : FakeAsio
    {
        juce::BigInteger openedOuts;
        juce::StringArray getOutputChannelNames() override { return { "Out 1", "Out 2", "Line 3", "Line 4", "SPDIF L" }; }
        juce::String open (const juce::BigInteger& i, const juce::BigInteger& o, double sr, int buf) override { openedOuts = o; return FakeAsio::open (i, o, sr, buf); }
    } d;
    juce::BigInteger outs;
    check (mmdev::outputPair (0, d.getOutputChannelNames().size(), outs).isEmpty() && outs.toInteger() == 0b11, "default: first pair");
    check (mmdev::outputPair (2, d.getOutputChannelNames().size(), outs).isEmpty() && outs.toInteger() == 0b1100, "pair 3/4 -> bits 2 and 3");
    check (mmdev::openNegotiated (d, 3, outs, 48000, 256, 0, 0).error.isEmpty() && d.openedOuts.toInteger() == 0b1100, "driver opened with the chosen pair");
    d.close();
    check (mmdev::outputPair (4, d.getOutputChannelNames().size(), outs).isEmpty() && outs.toInteger() == 0b10000, "a last single channel opens alone");
    check (mmdev::outputPair (1, 5, outs).isNotEmpty(), "odd start refused");
    check (mmdev::outputPair (6, 5, outs).isNotEmpty(), "start beyond the driver's channels refused");
    check (mmdev::outputPair (-2, 5, outs).isNotEmpty(), "negative start refused");
    check (mmdev::outputPair (0, 0, outs).isNotEmpty(), "no channels refused");
}

// DAW-ASIO2c §5: the capture plays the impulse once and records input 1; with the simulated cable the impulse comes back at the delay.
void roundTripCapture()
{
    std::printf ("round-trip capture\n");
    float imp[mmdev::kImpulseLength];
    mmdev::roundTripImpulse (imp);
    check (std::abs (imp[0]) < 1e-9f && std::abs (imp[mmdev::kImpulseLength - 1]) < 1e-6f, "raised-cosine window starts and ends at 0");
    for (int delay : { 0, 37, 480 })
    {
        mmdev::RoundTripCapture c;
        c.prepare (mmdev::kImpulseLength + 1000, delay);
        check (! c.begin(), "idle until armed");
        c.arm();
        std::vector<float> played;
        int blocks = 0;
        while (! c.finished() && blocks < 100)
        {
            check (c.begin(), "armed -> running");
            for (int i = 0; i < 256; ++i) played.push_back (c.step (0.25f)); // real input ignored while the cable is simulated
            c.end();
            ++blocks;
        }
        check (c.finished() && c.frames() == mmdev::kImpulseLength + 1000, "finishes after impulse + tail");
        check (! c.begin(), "finished -> not running");
        bool same = true;
        for (int i = 0; i < mmdev::kImpulseLength; ++i) same = same && played[(size_t) i] == imp[i] && c.recording()[(size_t) (i + delay)] == imp[i];
        check (same, "impulse played once and recorded at the injected delay");
        check (played[(size_t) mmdev::kImpulseLength] == 0.0f && c.recording()[0] == (delay == 0 ? imp[0] : 0.0f), "silence around it");
        c.disarm();
    }
    mmdev::RoundTripCapture live;
    live.prepare (100, -1);
    live.arm();
    live.begin();
    for (int i = 0; i < 100; ++i) live.step ((float) i);
    live.end();
    check (live.finished() && live.recording()[99] == 99.0f, "without the hook the real input 1 is recorded");
}
} // namespace

#if MM_ASIO_BUILD
// Internal ASIO build only: `mm-device-test asio-probe` lists the installed ASIO drivers step by step (flushed, so a driver
// that kills the process still shows where). Drivers are loaded to read their lists; nothing is opened or started.
// `asio-probe` alone lists the driver names (registry only, nothing loaded); `asio-probe <name>` loads just that driver, so a
// driver that crashes its host only ends its own probe process.
int asioProbe (const juce::String& only)
{
    auto say = [] (const juce::String& s) { std::printf ("%s\n", s.toRawUTF8()); std::fflush (stdout); };
    std::unique_ptr<juce::AudioIODeviceType> t (juce::AudioIODeviceType::createAudioIODeviceType_ASIO());
    if (t == nullptr) { say ("asio-probe: no ASIO type"); return 1; }
    t->scanForDevices();
    const auto names = t->getDeviceNames (false);
    if (only.isEmpty())
    {
        say ("asio-probe: " + juce::String (names.size()) + " driver(s)");
        for (auto& n : names) say ("asio-driver: " + n);
        return 0;
    }
    for (auto& n : names)
    {
        if (n != only) continue;
        say ("asio-probe: loading " + n);
        std::unique_ptr<juce::AudioIODevice> d (t->createDevice (n, n));
        if (d == nullptr) { say ("asio-probe:   could not create"); continue; }
        say ("asio-probe:   last error: " + d->getLastError());
        juce::StringArray rates, sizes;
        for (auto r : d->getAvailableSampleRates()) rates.add (juce::String ((int) r));
        for (auto b : d->getAvailableBufferSizes()) sizes.add (juce::String (b));
        say ("asio-probe:   out " + juce::String (d->getOutputChannelNames().size()) + " ch, in " + juce::String (d->getInputChannelNames().size())
             + " ch, rates " + rates.joinIntoString ("/") + ", buffers " + sizes.joinIntoString ("/") + ", preferred " + juce::String (d->getDefaultBufferSize())
             + ", control panel " + (d->hasControlPanel() ? "yes" : "no"));
        // Read-only: the rate the driver is set to now (DAW-ASIO2b opens at this rate so no device setting changes).
        say ("asio-probe:   current rate " + juce::String ((int) std::lround (d->getCurrentSampleRate())));
        say ("asio-probe:   out names " + mmdev::channelNameList (d->getOutputChannelNames()).joinIntoString (" | "));
        say ("asio-probe:   in names " + mmdev::channelNameList (d->getInputChannelNames()).joinIntoString (" | "));
        d.reset();
        say ("asio-probe:   unloaded");
    }
    return 0;
}
#endif

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI init;
   #if MM_ASIO_BUILD
    if (argc > 1 && juce::String (argv[1]) == "asio-probe") return asioProbe (argc > 2 ? juce::String::fromUTF8 (argv[2]) : juce::String());
   #else
    juce::ignoreUnused (argc, argv);
   #endif
    backendList();
    negotiation();
    openAndRevert();
    driverReset();
    channelNames();
    outputChannelChoice();
    roundTripCapture();
    if (failures == 0) std::printf ("ALL PASSED\n");
    return failures == 0 ? 0 : 1;
}
