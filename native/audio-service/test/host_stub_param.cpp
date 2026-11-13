// Test-only VST3 effect (never shipped), DAW-E7c2: one automatable parameter "gain" (0..1, default 1) multiplied onto the main
// bus as a constant per processBlock call, mono or stereo with in == out, no latency. Built with JUCE_FORCE_USE_LEGACY_PARAM_IDS
// so its VST3 ParamID is 0 (the parameter index). The host splits blocks at parameter changes (automation spec section 8.4), so a
// parameter ramp sent by the service gives out[i] = in[i] x the value set for that sample, exactly.
#include <juce_audio_processors/juce_audio_processors.h>
#include <cstring>

class MirageStubParam final : public juce::AudioProcessor
{
public:
    MirageStubParam()
        : AudioProcessor (BusesProperties().withInput ("Input", juce::AudioChannelSet::stereo(), true)
                                           .withOutput ("Output", juce::AudioChannelSet::stereo(), true))
    {
        // continuous range (interval 0): the short constructor would snap to 0.01 steps
        addParameter (gain = new juce::AudioParameterFloat (juce::ParameterID { "gain", 1 }, "Gain", juce::NormalisableRange<float> (0.0f, 1.0f), 1.0f));
    }

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        const auto in = l.getMainInputChannelSet(), out = l.getMainOutputChannelSet();
        return in == out && (out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo());
    }

    void prepareToPlay (double, int) override {}
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer&) override
    {
        const float g = gain->get();
        for (int c = 0; c < b.getNumChannels(); ++c)
        {
            float* x = b.getWritePointer (c);
            for (int i = 0; i < b.getNumSamples(); ++i) x[i] *= g;
        }
    }

    const juce::String getName() const override { return "Mirage Stub Param"; }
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
    void getStateInformation (juce::MemoryBlock& m) override { const float g = gain->get(); m.replaceAll (&g, sizeof g); }
    void setStateInformation (const void* d, int n) override
    {
        if (n != (int) sizeof (float)) return;
        float g = 0.0f;
        std::memcpy (&g, d, sizeof g);
        if (g >= 0.0f && g <= 1.0f) *gain = g;
    }

private:
    juce::AudioParameterFloat* gain = nullptr;
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubParam(); }
