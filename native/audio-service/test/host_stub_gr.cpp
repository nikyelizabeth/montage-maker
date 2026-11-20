// Test-only VST3 effect (never shipped), MX5d: a pass-through "compressor" that reports a fixed gain reduction of -6 dB through
// a read-only (not automatable) meter parameter named "Gain Reduction" whose text is "-6.0 dB". Proves the host reads a plugin's
// reported gain reduction off the audio thread and publishes it (SlotRunner::grDb). The audio is untouched.
#include <juce_audio_processors/juce_audio_processors.h>

class MirageStubGr final : public juce::AudioProcessor
{
public:
    MirageStubGr()
        : AudioProcessor (BusesProperties().withInput ("Input", juce::AudioChannelSet::stereo(), true)
                                           .withOutput ("Output", juce::AudioChannelSet::stereo(), true))
    {
        auto attrs = juce::AudioParameterFloatAttributes()
                         .withAutomatable (false)
                         .withCategory (juce::AudioProcessorParameter::compressorLimiterGainReductionMeter)
                         .withStringFromValueFunction ([] (float v, int) { return juce::String (v, 1) + " dB"; });
        addParameter (new juce::AudioParameterFloat (juce::ParameterID { "gr", 1 }, "Gain Reduction",
                                                      juce::NormalisableRange<float> (-24.0f, 0.0f), -6.0f, attrs));
    }

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        const auto in = l.getMainInputChannelSet(), out = l.getMainOutputChannelSet();
        return in == out && (out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo());
    }

    void prepareToPlay (double, int) override {}
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override {}

    const juce::String getName() const override { return "Mirage Stub GR"; }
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
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubGr(); }
