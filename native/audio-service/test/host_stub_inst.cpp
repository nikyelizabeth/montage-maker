// Test-only VST3 instrument (never shipped, DAW-E3b): no input bus, stereo (or mono) output. While at least one note is
// held the output is exactly 0.25 on every channel, otherwise exactly 0. Note-on/off take effect at their MIDI sample
// offset, so the output is checkable sample-exactly against the offsets the service wrote into the handoff block. Note-on
// with velocity 0 counts as note-off. No latency, no editor, no state.
#include <juce_audio_processors/juce_audio_processors.h>

class MirageStubInstrument final : public juce::AudioProcessor
{
public:
    MirageStubInstrument()
        : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)) {}

    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        const auto out = l.getMainOutputChannelSet();
        return l.getMainInputChannelSet().isDisabled() && (out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo());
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
            const float v = held > 0 ? 0.25f : 0.0f;
            for (int c = 0; c < b.getNumChannels(); ++c)
                juce::FloatVectorOperations::fill (b.getWritePointer (c, pos), v, end - pos);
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

    const juce::String getName() const override { return "Mirage Stub Instrument"; }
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

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new MirageStubInstrument(); }
