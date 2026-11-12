// Test-only VST3 effect (never shipped, DAW-E6-2): a pure delay that reports exactly the delay it applies as its latency,
// so plugin delay compensation can be proven sample-exact through the real plugin-host process. No state, no editor.
// Build variants (compile definitions, no environment or parameters):
//   MM_STUB_LATENCY        reported latency = delay at start (default 512 samples)
//   MM_STUB_SWITCH_AT/_TO  after SWITCH_AT processed samples, latency and delay become SWITCH_TO (0 = never switch)
//   MM_STUB_BUSY_US        busy-waits this many microseconds in every processBlock (a known CPU cost, 0 = none)
#include <juce_audio_processors/juce_audio_processors.h>
#include <atomic>
#include <chrono>
#include <vector>

#ifndef MM_STUB_LATENCY
 #define MM_STUB_LATENCY 512
#endif
#ifndef MM_STUB_SWITCH_AT
 #define MM_STUB_SWITCH_AT 0
#endif
#ifndef MM_STUB_SWITCH_TO
 #define MM_STUB_SWITCH_TO 0
#endif
#ifndef MM_STUB_BUSY_US
 #define MM_STUB_BUSY_US 0
#endif
// DAW-E6b: after CRASH_AT processed samples the plugin writes through a null pointer inside processBlock (a real access
// violation in the plugin's own module: crash isolation and blame in group hosts). 0 = never.
#ifndef MM_STUB_CRASH_AT
 #define MM_STUB_CRASH_AT 0
#endif

class MirageStubLatency final : public juce::AudioProcessor
{
public:
    MirageStubLatency()
        : AudioProcessor (BusesProperties().withInput ("Input", juce::AudioChannelSet::stereo(), true)
                                           .withOutput ("Output", juce::AudioChannelSet::stereo(), true))
    {
        setLatencySamples (MM_STUB_LATENCY);
    }

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        const auto in = l.getMainInputChannelSet(), out = l.getMainOutputChannelSet();
        return in == out && (out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo());
    }

    void prepareToPlay (double, int) override
    {
        for (auto& r : ring) r.assign ((size_t) kRing, 0.0f);
        pos = 0;
        processed = 0;
        delay = MM_STUB_LATENCY;
        setLatencySamples (delay);
    }
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer&) override
    {
        if (MM_STUB_BUSY_US > 0)
        {
            const auto until = std::chrono::steady_clock::now() + std::chrono::microseconds (MM_STUB_BUSY_US);
            while (std::chrono::steady_clock::now() < until) {}
        }
        const int n = b.getNumSamples(), ch = juce::jmin (b.getNumChannels(), 2);
        if (MM_STUB_CRASH_AT > 0 && processed >= (int64_t) MM_STUB_CRASH_AT)
        {
            volatile int* nowhere = nullptr;
            *nowhere = 1; // deliberate crash (test-only plugin)
        }
        for (int i = 0; i < n; ++i)
        {
            if (MM_STUB_SWITCH_AT > 0 && processed == (int64_t) MM_STUB_SWITCH_AT && delay != MM_STUB_SWITCH_TO)
            {
                delay = MM_STUB_SWITCH_TO;
                setLatencySamples (delay); // the wrapper tells the host (restartComponent kLatencyChanged)
            }
            for (int c = 0; c < ch; ++c)
            {
                auto& r = ring[(size_t) c];
                r[(size_t) pos] = b.getSample (c, i);
                b.setSample (c, i, r[(size_t) ((pos - delay + kRing) % kRing)]);
            }
            pos = (pos + 1) % kRing;
            ++processed;
        }
    }

    const juce::String getName() const override { return "Mirage Stub Latency"; }
    bool acceptsMidi() const override { return false; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 0.0; }
    bool hasEditor() const override { return false; }
    juce::AudioProcessorEditor* createEditor() override { return nullptr; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override {}
    void setStateInformation (const void*, int) override {}

private:
    static constexpr int kRing = 1 << 16;
    std::vector<float> ring[2];
    int pos = 0, delay = MM_STUB_LATENCY;
    int64_t processed = 0;
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubLatency(); }
