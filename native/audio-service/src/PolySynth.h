// DAW-D8 unexposed DSP leaf. One owner only; no engine, transport, device, key or IPC authority.
// JUCE objects/configuration are constructed before rendering. Never import this into the JUCE-free RtEngine.
#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include "MidiQueue.h"
#if defined (MM_SYNTH_TEST_ADAPTER)
#include "MidiHandoff.h"
#endif
#include <array>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>

namespace mmsynth
{
constexpr size_t kVoices = 32;
constexpr double kTwoPi = 6.2831853071795864769;
struct Parameters
{
    float attack = 0.005f, decay = 0.05f, sustain = 0.7f, release = 0.1f;
    bool filter = true;
    double cutoff = 18000.0, q = 0.7071067811865476, lfoHz = 5.0;
    float lfoDepth = 0.0f, gain = 0.25f; // fixed 32-voice normalization/headroom, not an auto limiter
};
struct Status
{
    uint64_t refusedNotes = 0, unsupported = 0, foreign = 0, stale = 0;
    bool interrupted = false, cancelled = false;
};
class PolySynth
{
    struct Voice
    {
        juce::ADSR envelope;
        juce::SingleThreadedIIRFilter filter; // DummyCriticalSection; never the SpinLock IIRFilter
        double phase = 0;
        float velocity = 0;
        uint64_t age = 0;
        uint8_t channel = 0, note = 0;
        bool active = false, keyDown = false, pedalHeld = false;
    };
    std::array<Voice, kVoices> voices;
    std::array<double, 128> frequencies {};
    std::array<double, 16> bend {};
    std::array<float, 16> modulation {};
    std::array<bool, 16> sustain {};
    std::array<juce::SmoothedValue<float>, 16> volume, expression;
    Parameters parameters;
    Status value;
    double rate = 48000, lfoPhase = 0;
    uint32_t track = 0;
    uint64_t generation = 0, age = 0;
    bool prepared = false;

    void kill (Voice& v) noexcept
    {
        v.envelope.reset(); v.filter.reset(); v.active = v.keyDown = v.pedalHeld = false;
    }
    void silence() noexcept { for (auto& v : voices) kill (v); }
    void interrupt() noexcept { value.interrupted = true; silence(); }
    void releaseKey (Voice& v) noexcept
    {
        v.keyDown = false;
        if (sustain[v.channel]) v.pedalHeld = true;
        else { v.pedalHeld = false; v.envelope.noteOff(); if (! v.envelope.isActive()) v.active = false; }
    }
    void releasePedal (uint8_t channel) noexcept
    {
        sustain[channel] = false;
        for (auto& v : voices)
            if (v.active && v.channel == channel && v.pedalHeld)
            {
                v.pedalHeld = false; v.envelope.noteOff();
                if (! v.envelope.isActive()) v.active = false;
            }
    }
    bool noteOff (uint8_t channel, uint8_t note) noexcept
    {
        Voice* oldest = nullptr;
        for (auto& v : voices)
            if (v.active && v.keyDown && v.channel == channel && v.note == note && (! oldest || v.age < oldest->age)) oldest = &v;
        if (oldest) releaseKey (*oldest);
        return true; // unmatched offs do not invent or steal voices
    }
    bool noteOn (uint8_t channel, uint8_t note, uint16_t velocity) noexcept
    {
        if (velocity == 0) return noteOff (channel, note);
        Voice* free = nullptr;
        for (auto& v : voices) if (! v.active) { free = &v; break; }
        if (! free || age == std::numeric_limits<uint64_t>::max())
        {
            ++value.refusedNotes;
            // A refused onset's later off cannot be associated safely with a newer
            // same-pitch onset. Stop this leaf rather than stealing/guessing/restarting.
            interrupt(); return false;
        }
        auto& v = *free;
        v.envelope.reset(); v.filter.reset(); v.phase = 0;
        v.channel = channel; v.note = note; v.velocity = float (velocity) / 127.0f;
        v.age = ++age; v.active = v.keyDown = true; v.pedalHeld = false; v.envelope.noteOn();
        return true;
    }
    bool control (uint8_t channel, uint8_t number, uint16_t v) noexcept
    {
        switch (number)
        {
            case 1: modulation[channel] = float (v) / 127.0f; return true;
            case 7: volume[channel].setTargetValue (float (v) / 127.0f); return true;
            case 11: expression[channel].setTargetValue (float (v) / 127.0f); return true;
            case 64: if (v >= 64) sustain[channel] = true; else releasePedal (channel); return true;
            case 120: for (auto& voice : voices) if (voice.channel == channel) kill (voice); return true;
            case 121:
                releasePedal (channel); bend[channel] = 1.0; modulation[channel] = 0;
                expression[channel].setTargetValue (1); return true; // chosen subset: retain channel volume/program
            case 123: for (auto& voice : voices) if (voice.active && voice.channel == channel && voice.keyDown) releaseKey (voice); return true;
            default: ++value.unsupported; interrupt(); return false;
        }
    }
    void samples (float* left, float* right, int frames) noexcept
    {
        for (int i = 0; i < frames; ++i)
        {
            if (value.cancelled || value.interrupted) { left[i] = right[i] = 0; continue; }
            std::array<float, 16> gains {};
            const float lfo = float (0.5 + 0.5 * std::sin (lfoPhase));
            lfoPhase += kTwoPi * parameters.lfoHz / rate;
            if (lfoPhase >= kTwoPi) lfoPhase -= kTwoPi;
            for (size_t c = 0; c < gains.size(); ++c)
                gains[c] = volume[c].getNextValue() * expression[c].getNextValue() * (1.0f - parameters.lfoDepth * modulation[c] * (1.0f - lfo));
            double sum = 0;
            for (auto& v : voices)
            {
                if (! v.active) continue;
                float sample = float (std::cos (v.phase));
                v.phase += kTwoPi * frequencies[v.note] * bend[v.channel] / rate;
                if (v.phase >= kTwoPi) v.phase -= kTwoPi;
                if (parameters.filter) sample = v.filter.processSingleSampleRaw (sample);
                sample *= v.envelope.getNextSample() * v.velocity * gains[v.channel];
                sum += sample;
                if (! v.envelope.isActive()) v.active = false;
            }
            left[i] = right[i] = float (sum * parameters.gain / float (kVoices));
        }
    }
public:
    PolySynth() = default;
    PolySynth (const PolySynth&) = delete;
    PolySynth& operator= (const PolySynth&) = delete;
    // One-shot, exclusively before any callback. A cancelled/interrupted leaf is
    // never implicitly reconfigured or revived; the future host must replace it safely.
    bool prepare (uint32_t boundTrack, uint64_t boundGeneration, double sampleRate, const Parameters& p) noexcept
    {
        const bool supportedRate = sampleRate == 44100 || sampleRate == 48000 || sampleRate == 88200 || sampleRate == 96000 || sampleRate == 176400 || sampleRate == 192000;
        const auto unit = [] (float v) { return std::isfinite (v) && v >= 0 && v <= 1; };
        const auto time = [] (float v) { return std::isfinite (v) && v >= 0 && v <= 10; };
        if (prepared || boundTrack == 0 || boundGeneration == 0 || ! supportedRate || ! time (p.attack) || ! time (p.decay) || ! time (p.release) || ! unit (p.sustain) || ! unit (p.lfoDepth)
            || ! std::isfinite (p.gain) || p.gain < 0 || p.gain > 0.25f || ! std::isfinite (p.cutoff) || p.cutoff < 20 || p.cutoff > sampleRate * 0.45
            || ! std::isfinite (p.q) || p.q < 0.1 || p.q > 1 || ! std::isfinite (p.lfoHz) || p.lfoHz < 0 || p.lfoHz > 20) return false;
        track = boundTrack; generation = boundGeneration; rate = sampleRate; parameters = p;
        const auto coefficients = juce::IIRCoefficients::makeLowPass (rate, p.cutoff, p.q);
        for (auto& v : voices)
        {
            v.envelope.setSampleRate (rate); v.envelope.setParameters ({ p.attack, p.decay, p.sustain, p.release });
            v.filter.setCoefficients (coefficients); kill (v);
        }
        for (size_t n = 0; n < frequencies.size(); ++n) frequencies[n] = juce::MidiMessage::getMidiNoteInHertz (int (n));
        for (size_t c = 0; c < bend.size(); ++c)
        {
            bend[c] = 1; volume[c].reset (256); expression[c].reset (256);
            volume[c].setCurrentAndTargetValue (1); expression[c].setCurrentAndTargetValue (1);
        }
        prepared = true; return true;
    }
    bool apply (const mmmidi::Event& e) noexcept
    {
        if (! prepared || value.interrupted || value.cancelled) return false;
        if (e.track != track) { ++value.foreign; return false; }
        if (e.generation != generation) { ++value.stale; return false; }
        if (! mmmidi::valid (e)) { ++value.unsupported; interrupt(); return false; }
        switch (e.kind)
        {
            case mmmidi::Kind::NoteOn: return noteOn (e.channel, e.number, e.value);
            case mmmidi::Kind::NoteOff: return noteOff (e.channel, e.number);
            case mmmidi::Kind::Control: return control (e.channel, e.number, e.value);
            case mmmidi::Kind::PitchBend: bend[e.channel] = std::exp2 ((double (e.value) - 8192.0) / 8192.0 * 2.0 / 12.0); return true;
            case mmmidi::Kind::AllNotesOff: for (auto& v : voices) if (v.channel == e.channel) kill (v); return true;
            default: ++value.unsupported; interrupt(); return false;
        }
    }
    // Offline/test caller already owns event ordering. Same sample kernel as the Handoff adapter.
    // Exclusive DSP owner only; a producer signals through an external atomic
    // generation, never mutates voice state. Cancellation is permanent.
    void cancel() noexcept { value.cancelled = true; silence(); }
    // Non-latching DSP panic for an authorized Stop/cancel funnel: silences voices, clears sustain/bend/modulation
    // and binds the new service-assigned generation. A cancelled/interrupted leaf is never revived.
    bool rebind (uint64_t newGeneration) noexcept
    {
        if (! prepared || value.interrupted || value.cancelled || newGeneration == 0) return false;
        silence();
        for (size_t c = 0; c < bend.size(); ++c)
        {
            sustain[c] = false; bend[c] = 1.0; modulation[c] = 0;
            expression[c].setCurrentAndTargetValue (1);
        }
        generation = newGeneration; return true;
    }
    bool renderSamples (float* left, float* right, int frames) noexcept
    {
        if (! left || ! right || left == right || frames <= 0 || frames > 4096) return false;
        if (! prepared) { std::fill_n (left, frames, 0.0f); std::fill_n (right, frames, 0.0f); return false; }
        samples (left, right, frames); return ! value.interrupted && ! value.cancelled;
    }
#if defined (MM_SYNTH_TEST_ADAPTER)
    // Test-only: ONE THREAD serializes ALL publication/cancel/render operations.
    // Handoff::process has no expected-generation consumption barrier; concurrent
    // cancel+replacement publication could otherwise consume another owner's events.
    // This adapter is compiled out of normal builds. Production integration MUST
    // prove concurrent generation isolation separately, never reuse this as its route.
    bool renderTestBlock (mmmidi::Handoff& handoff, float* left, float* right, int frames) noexcept
    {
        if (! left || ! right || left == right || frames <= 0 || frames > 4096) return false;
        std::fill_n (left, frames, 0.0f); std::fill_n (right, frames, 0.0f);
        if (! prepared || value.interrupted || value.cancelled) return false;
        if (handoff.generation() != generation) { value.cancelled = true; silence(); return false; } // leave replacement queue untouched
        if (handoff.outputClock() > uint64_t (mmmidi::kMaxSample - frames)) { interrupt(); return false; }
        int done = 0; bool accepted = true;
        handoff.process (frames, false, [&] (const mmmidi::Event& event, int offset) noexcept {
            samples (left + done, right + done, offset - done); done = offset;
            if (! apply (event)) accepted = false;
        });
        samples (left + done, right + done, frames - done);
        return accepted && ! value.interrupted && ! value.cancelled;
    }
#endif
    size_t activeVoices() const noexcept { size_t n = 0; for (const auto& v : voices) if (v.active) ++n; return n; }
    Status status() const noexcept { return value; } // same owner only; future IPC requires an atomic published snapshot
};
}
