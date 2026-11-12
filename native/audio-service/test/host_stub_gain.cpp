// Test-only VST3 effect (never shipped): multiplies the main bus by exactly 0.5, accepts mono or stereo with in == out,
// reports no latency, no editor. Used by mm-plugin-host-test (DAW-E3) to prove offline/real-time output equals
// the expected samples through the real plugin-host process. DAW-E4a: the gain (default 0.5) is its state.
#include <juce_audio_processors/juce_audio_processors.h>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>

class MirageStubGain final : public juce::AudioProcessor
{
public:
    MirageStubGain()
        : AudioProcessor (BusesProperties().withInput ("Input", juce::AudioChannelSet::stereo(), true)
                                           .withOutput ("Output", juce::AudioChannelSet::stereo(), true)) {}

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        const auto in = l.getMainInputChannelSet(), out = l.getMainOutputChannelSet();
        return in == out && (out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo());
    }

    void prepareToPlay (double, int) override {}
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer&) override { b.applyGain (gain.load()); }

    const juce::String getName() const override { return "Mirage Stub Gain"; }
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
    // DAW-E4a: state = the 13 ASCII bytes "MMGAIN=" + gain with 4 decimals (fixed width, so a test can patch it in the
    // host's wrapped state without changing any length). Anything else is ignored (gain unchanged).
    void getStateInformation (juce::MemoryBlock& m) override
    {
        char t[16]; std::snprintf (t, sizeof t, "MMGAIN=%6.4f", (double) gain.load());
        m.replaceAll (t, 13);
    }
    void setStateInformation (const void* d, int n) override
    {
        if (n < 13 || std::memcmp (d, "MMGAIN=", 7) != 0) return;
        char t[8] = {}; std::memcpy (t, static_cast<const char*> (d) + 7, 6);
        const double g = std::atof (t);
        if (g >= 0.0 && g <= 4.0) gain.store ((float) g);
    }

private:
    std::atomic<float> gain { 0.5f };
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubGain(); }
