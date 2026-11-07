// Dormant one-shot immutable-score host. No Main/protocol/service/UI consumer.
// Not a live MIDI queue consumer or a chase/resume implementation.
#pragma once
#include "PolySynth.h"
#include "MidiHandoff.h"
#include "RtEngine.h"

namespace mmsynth
{
enum class SourceState : uint8_t { Ready, Playing, TransportStopped, NeedsChase, ClockMismatch, RateChanged, GenerationRevoked, DspRefused, HostMuted, MailboxOverflow };
class PolySynthSource final : public mmrt::MonoSource
{
    const std::shared_ptr<const mmmidi::Handoff> generationSignal; // lifetime pinned; no callback refcount changes
    const uint64_t expectedGeneration;
    const std::vector<mmmidi::Event> schedule; // prepared control-side; never rewritten or sorted in callback
    PolySynth synth;
    std::array<float,mmrt::kMaxBlock> right {};
    size_t next = 0;
    int64_t nextOutput = 0, nextTimeline = 0;
    bool observedOutput = false, started = false;
    SourceState state = SourceState::Ready;

    PolySynthSource (mmrt::Engine& engine, std::shared_ptr<const mmmidi::Handoff> signal, uint64_t generation, const std::vector<mmmidi::Event>& events)
        : MonoSource (engine.monoSourceOwner(),engine.sampleRate()), generationSignal (std::move(signal)), expectedGeneration(generation), schedule(events) {}
    bool fail (SourceState reason, float* output, int n) noexcept
    {
        state = reason; synth.cancel(); std::fill_n(output,n,0.0f); return false;
    }
public:
    static bool supported (const mmmidi::Event& e) noexcept
    {
        if (!mmmidi::valid(e)) return false;
        switch(e.kind)
        {
            case mmmidi::Kind::NoteOn: case mmmidi::Kind::NoteOff: case mmmidi::Kind::PitchBend: case mmmidi::Kind::AllNotesOff: return true;
            case mmmidi::Kind::Control: return e.number==1||e.number==7||e.number==11||e.number==64||e.number==120||e.number==121||e.number==123;
            default: return false;
        }
    }
public:
    // Control thread only. Entire plan refuses before it can enter a graph.
    static std::shared_ptr<PolySynthSource> create (mmrt::Engine& engine, std::shared_ptr<const mmmidi::Handoff> signal, uint32_t track, uint64_t generation,
                                                   const std::vector<mmmidi::Event>& events, const Parameters& parameters, std::string& error)
    {
        error.clear();
        if(engine.monoSourceOwner()==0){error="instrument sources unavailable";return {};}
        if(!signal||generation==0||signal->generation()!=generation||track==0){error="invalid instrument generation or track";return {};}
        if(events.size()>mmmidi::kCapacity){error="instrument score event limit exceeded";return {};}
        int64_t previous=-1;
        for(const auto& e:events)
        {
            if(!supported(e)||e.track!=track||e.generation!=generation||e.sample<previous){error="invalid, foreign or unsupported instrument score event";return {};}
            previous=e.sample;
        }
        auto result=std::shared_ptr<PolySynthSource>(new PolySynthSource(engine,std::move(signal),generation,events));
        if(!result->synth.prepare(track,generation,engine.sampleRate(),parameters)){error="invalid instrument parameters or sample rate";return {};}
        return result;
    }
    // Same render owner only. Future IPC needs an atomic published snapshot.
    SourceState sourceState() const noexcept { return state; }
    size_t activeVoices() const noexcept { return synth.activeVoices(); }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if(!output||n<=0||n>mmrt::kMaxBlock) return false;
        if(state!=SourceState::Ready&&state!=SourceState::Playing){std::fill_n(output,n,0.0f);return false;}
        if(generationSignal->generation()!=expectedGeneration) return fail(SourceState::GenerationRevoked,output,n);
        if(context.sampleRate!=preparedSampleRate) return fail(SourceState::RateChanged,output,n);
        if(context.outputSample<0||context.outputSample>mmrt::kMaxSample-n||context.timelineSample<0||context.timelineSample>mmrt::kMaxSample-n
            ||(observedOutput&&context.outputSample!=nextOutput)) return fail(SourceState::ClockMismatch,output,n);
        observedOutput=true;nextOutput=context.outputSample+n;
        if(!context.playing)
        {
            if(started) return fail(SourceState::TransportStopped,output,n);
            std::fill_n(output,n,0.0f); // idle-before-first-play is explicitly allowed
            if(generationSignal->generation()!=expectedGeneration) return fail(SourceState::GenerationRevoked,output,n);
            return true;
        }
        if(context.timelineSample!=nextTimeline) return fail(SourceState::NeedsChase,output,n);
        started=true;state=SourceState::Playing;
        int done=0;
        while(next<schedule.size()&&schedule[next].sample<context.timelineSample+n)
        {
            const auto& e=schedule[next++];
            if(e.sample<context.timelineSample) return fail(SourceState::NeedsChase,output,n);
            const int offset=int(e.sample-context.timelineSample);
            if(offset>done&&!synth.renderSamples(output+done,right.data()+done,offset-done)) return fail(SourceState::DspRefused,output,n);
            done=offset;
            if(!synth.apply(e)) return fail(SourceState::DspRefused,output,n);
        }
        if(done<n&&!synth.renderSamples(output+done,right.data()+done,n-done)) return fail(SourceState::DspRefused,output,n);
        nextTimeline=context.timelineSample+n;
        // Bounded pre/post detection, NOT atomic external-output/security revocation.
        if(generationSignal->generation()!=expectedGeneration) return fail(SourceState::GenerationRevoked,output,n);
        return true;
    }
};
}
