// Test-only VST3 instrument (never shipped, DAW-G2): three stereo output buses "Main", "Kick", "Snare" (the two auxiliary
// buses are off by default, like most multi-output instruments). While at least one note is held, bus b outputs exactly
// 0.125 x 2^b on both of its channels (0.125, 0.25, 0.5), otherwise exactly 0; note edges take effect at their MIDI sample
// offset. The values are powers of two, so any sum of buses is exact and tells which buses reached the mix.
// No input bus, no latency, no editor, no state.
#include <juce_audio_processors/juce_audio_processors.h>

class MirageStubMultiOut final : public juce::AudioProcessor
{
public:
    MirageStubMultiOut()
        : AudioProcessor (BusesProperties()
                              .withOutput ("Main", juce::AudioChannelSet::stereo(), true)
                              .withOutput ("Kick", juce::AudioChannelSet::stereo(), false)
                              .withOutput ("Snare", juce::AudioChannelSet::stereo(), false)) {}

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        if (! l.getMainInputChannelSet().isDisabled() || l.getMainOutputChannelSet() != juce::AudioChannelSet::stereo()) return false;
        for (int i = 1; i < l.outputBuses.size(); ++i)
            if (! l.outputBuses[i].isDisabled() && l.outputBuses[i] != juce::AudioChannelSet::stereo()) return false;
        return true;
    }

    void prepareToPlay (double, int) override { held = 0; }
    void releaseResources() override {}

    void processBlock (juce::AudioBuffer<float>& b, juce::MidiBuffer& midi) override
    {
        const int n = b.getNumSamples();
        int pos = 0;
        auto fillTo = [&] (int end)
        {
            end = juce::jlimit (pos, n, end);
            for (int bus = 0; bus < getBusCount (false); ++bus)
            {
                const auto* busPtr = getBus (false, bus);
                if (busPtr == nullptr || ! busPtr->isEnabled()) continue;
                const float v = held > 0 ? 0.125f * (float) (1 << bus) : 0.0f;
                const int first = getChannelIndexInProcessBlockBuffer (false, bus, 0);
                for (int c = 0; c < busPtr->getNumberOfChannels(); ++c)
                    if (first + c < b.getNumChannels())
                        juce::FloatVectorOperations::fill (b.getWritePointer (first + c, pos), v, end - pos);
            }
            pos = end;
        };
        for (const auto meta : midi)
        {
            fillTo (meta.samplePosition);
            const auto m = meta.getMessage();
            if (m.isNoteOn()) ++held;
            else if (m.isNoteOff() && held > 0) --held;
            else if (m.isAllNotesOff() || m.isAllSoundOff()) held = 0;
        }
        fillTo (n);
    }

    const juce::String getName() const override { return "Mirage Stub MultiOut"; }
    bool acceptsMidi() const override { return true; }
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
    int held = 0;
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubMultiOut(); }
