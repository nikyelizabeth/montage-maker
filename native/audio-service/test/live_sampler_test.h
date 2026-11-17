// DAW-D10 cp4c commit B: LiveSamplerSource inside SourceHost (zones, velocity layers, round-robin, sustain, steal, cancel, mute latch,
// mailbox overflow, shared source cap, ownership). Included by synth_test.cpp. Event times passed to Rig::push are RELATIVE to the next span.
static std::shared_ptr<mmrt::ClipBuf> constBuf (mmrt::ClipStore& store, uint32_t handle, float v, int64_t frames = 8192)
{
    CHECK (store.load (handle, frames).empty(), "const load");
    std::vector<float> st ((size_t) 2048 * 2, v);
    for (int64_t at = 0; at < frames; at += 2048)
        CHECK (store.write (handle, at, (int) std::min<int64_t> (2048, frames - at), st.data()).empty(), "const write");
    CHECK (store.end (handle, frames).empty(), "const end");
    return store.find (handle);
}

static void testLiveSampler()
{
    using mmsynth::SourceHost; using mmsynth::SourceState; using mmsynth::SamplerZoneSpec;
    std::printf ("live sampler host\n");
    mmrt::ClipStore store;
    const auto zone = [] (std::shared_ptr<mmrt::ClipBuf> b, int lo, int hi, int root, int rr = 0, int vlo = 1, int vhi = 127)
    {
        SamplerZoneSpec z; z.lowNote = lo; z.highNote = hi; z.rrIndex = rr; z.lowVel = vlo; z.highVel = vhi; z.buf = std::move (b);
        z.params.rootNote = root; z.params.sampleRate = std::numeric_limits<double>::quiet_NaN();
        return z;
    };
    const auto ev = [] (int64_t at, Kind k, uint8_t n, uint16_t v = 127) { return event (at, k, n, v, 0, 47); };
    struct Rig
    {
        std::unique_ptr<mmrt::Engine> storage = std::make_unique<mmrt::Engine> (true); mmrt::Engine& e = *storage;
        std::shared_ptr<mmmidi::Handoff> signal = std::make_shared<mmmidi::Handoff>(); std::shared_ptr<SourceHost> host;
        std::shared_ptr<mmsynth::LiveSamplerSource> s; std::string error;
        Rig (const std::vector<SamplerZoneSpec>& zones, int voices = 8)
        {
            host = SourceHost::create (e, signal, 1, error); CHECK (host && error.empty(), "sampler host create");
            s = host->addSampler (47, zones, voices, error); CHECK (s && error.empty(), "addSampler");
            CHECK (host->activate(), "sampler host activate");
        }
        std::vector<float> span (int n, bool* ok = nullptr)
        {
            std::vector<float> out ((size_t) n, 9.0f); bool good;
            const int64_t at = (int64_t) signal->outputClock();
            { Guard g; good = host->dispatch (n); good = s->renderMono (out.data(), n, { at, 0, 48000.0, true }) && good; }
            if (ok) *ok = good;
            return out;
        }
        void push (std::vector<Event> evs)
        {
            for (auto& x : evs) x.sample += (int64_t) signal->outputClock();
            CHECK (signal->pushBatch (evs.data(), evs.size()), "sampler push");
        }
    };
    auto a = constBuf (store, 21, 0.2f), b = constBuf (store, 22, 0.6f);
    {   // key ranges and velocity gain; rendering is exact at unity ratio
        Rig r ({ zone (a, 0, 63, 60), zone (b, 64, 127, 70) });
        r.push ({ ev (0, Kind::NoteOn, 60) }); auto out = r.span (64);
        CHECK (std::abs (out[10] - 0.2f) < 1e-6f && r.s->activeVoices() == 1, "low zone plays its sample at velocity 127");
        r.push ({ ev (0, Kind::AllNotesOff, 0, 0) }); r.span (64);
        r.push ({ ev (0, Kind::NoteOn, 70, 64) }); out = r.span (64);
        const float want = 0.6f * (64.0f / 127.0f) * (64.0f / 127.0f);
        CHECK (std::abs (out[10] - want) < 1e-5f, "high zone plays at squared velocity gain");
        r.push ({ ev (0, Kind::NoteOn, 71, 0) }); r.span (64);
        CHECK (r.s->activeVoices() == 1 && r.host->stats().routed == 4, "velocity 0 note-on never starts a voice");
        CHECK (r.s->sourceState() == SourceState::Playing && r.host->stats().refusals == 0, "sampler stays playing");
    }
    {   // velocity layers: two zones split by velocity
        Rig r ({ zone (a, 0, 127, 60, 0, 1, 63), zone (b, 0, 127, 60, 0, 64, 127) });
        r.push ({ ev (0, Kind::NoteOn, 60, 127) }); const auto hi = r.span (32);
        r.push ({ ev (0, Kind::AllNotesOff, 0, 0), ev (0, Kind::NoteOn, 60, 63) }); const auto lo = r.span (32);
        CHECK (std::abs (hi[5] - 0.6f) < 1e-6f && std::abs (lo[5] - 0.2f * (63.0f / 127.0f) * (63.0f / 127.0f)) < 1e-5f, "velocity layers select the zone");
    }
    {   // round-robin cycles A,B,A on one key group
        Rig r ({ zone (a, 0, 127, 60, 0), zone (b, 0, 127, 60, 1) });
        float seen[3];
        for (int i = 0; i < 3; ++i) { r.push ({ ev (0, Kind::NoteOn, 60) }); seen[i] = r.span (32)[5]; r.push ({ ev (0, Kind::NoteOff, 60) }); r.span (32); }
        CHECK (std::abs (seen[0] - 0.2f) < 1e-6f && std::abs (seen[1] - 0.6f) < 1e-6f && std::abs (seen[2] - 0.2f) < 1e-6f, "round-robin A,B,A");
        r.host->cancelMidi(); r.span (32); r.push ({ ev (0, Kind::NoteOn, 60) });
        CHECK (std::abs (r.span (32)[5] - 0.2f) < 1e-6f, "round-robin counter resets on funnel cancel");
    }
    {   // sustain pedal holds note-off until release; retrigger releases the old voice
        Rig r ({ zone (a, 0, 127, 60) });
        r.push ({ ev (0, Kind::Control, 64, 127), ev (0, Kind::NoteOn, 60), ev (8, Kind::NoteOff, 60) }); r.span (32);
        CHECK (r.s->activeVoices() == 1, "note-off under sustain keeps the voice");
        r.push ({ ev (0, Kind::Control, 64, 0) }); r.span (32);
        CHECK (r.s->activeVoices() == 0, "pedal up releases it");
        r.push ({ ev (0, Kind::NoteOn, 60), ev (8, Kind::NoteOn, 60), ev (16, Kind::NoteOff, 60) }); r.span (32);
        CHECK (r.s->activeVoices() == 0, "retriggered key leaves no hanging voice");
    }
    {   // supported predicate: pitch bend and plain CC7 are counted unsupported, never silently routed
        Rig r ({ zone (a, 0, 127, 60) });
        CHECK (! r.s->supports (ev (0, Kind::PitchBend, 0, 8192)) && ! r.s->supports (ev (0, Kind::Control, 7, 100)) && r.s->supports (ev (0, Kind::Control, 64, 127)), "sampler predicate");
        r.push ({ ev (0, Kind::PitchBend, 0, 8192), ev (0, Kind::Control, 7, 100) }); r.span (32);
        CHECK (r.host->stats().unsupported == 2 && r.host->stats().routed == 0, "unsupported events counted");
    }
    {   // 257 events in one span overflow the mailbox: interrupts instead of dropping
        Rig r ({ zone (a, 0, 127, 60) });
        std::vector<Event> burst; for (int i = 0; i < 257; ++i) burst.push_back (ev (0, Kind::NoteOn, uint8_t (i % 100), 1));
        r.push (burst); const auto out = r.span (64);
        CHECK (r.s->sourceState() == SourceState::MailboxOverflow && r.s->activeVoices() == 0 && out[0] == 0.0f, "mailbox overflow silences the sampler");
    }
    {   // authorized cancel with held voices: silence, no latch, plays again; foreign cancel latches HostMuted
        Rig r ({ zone (a, 0, 127, 60) });
        r.push ({ ev (0, Kind::NoteOn, 60), ev (0, Kind::NoteOn, 62) }); r.span (32);
        CHECK (r.s->activeVoices() == 2, "two held voices");
        r.host->cancelMidi(); bool ok = false; auto out = r.span (32, &ok);
        CHECK (ok && r.s->activeVoices() == 0 && out[5] == 0.0f && r.host->stats().refusals == 0, "cancel kills held voices without latching");
        r.push ({ ev (0, Kind::NoteOn, 60) }); out = r.span (32, &ok);
        CHECK (ok && out[5] != 0.0f, "plays after cancel");
        r.signal->cancel(); out = r.span (32, &ok);
        CHECK (! ok && r.s->sourceState() == SourceState::HostMuted && out[5] == 0.0f && r.s->activeVoices() == 0, "foreign cancel latches HostMuted");
    }
    {   // retire() mutes and panics
        Rig r ({ zone (a, 0, 127, 60) });
        r.push ({ ev (0, Kind::NoteOn, 60) }); r.span (32); r.host->retire(); bool ok = true; const auto out = r.span (32, &ok);
        CHECK (! ok && out[5] == 0.0f && r.s->sourceState() == SourceState::HostMuted, "retire mutes the sampler");
    }
    {   // steal under live input: one voice, second note steals with a fade (old tail + new note summed), still one voice
        Rig r ({ zone (a, 0, 127, 60) }, 1);
        r.push ({ ev (0, Kind::NoteOn, 60), ev (16, Kind::NoteOn, 64) }); const auto out = r.span (128);
        CHECK (r.s->activeVoices() == 1 && out[20] > 0.3f && std::abs (out[100] - 0.2f) < 1e-5f, "steal fades the old voice while the new note sounds");
    }
    {   // unload while a voice is active: control drops a page, audio reports an underrun instead of crashing
        auto c = constBuf (store, 23, 0.4f, 4096);
        Rig r ({ zone (c, 0, 127, 60) });
        r.push ({ ev (0, Kind::NoteOn, 60) }); r.span (64);
        CHECK (r.s->underrunCount() == 0, "no underrun while pages are ready");
        store.drop (23, 1024, 1024);
        r.span (1100);
        CHECK (r.s->underrunCount() > 0, "dropped page gives an underrun");
    }
    {   // shared source cap and duplicate track across kinds; invalid zones refused
        Rig fresh ({ zone (a, 0, 127, 60) });
        std::string err;
        auto h = SourceHost::create (fresh.e, std::make_shared<mmmidi::Handoff>(), 1, err);
        CHECK (h && h->addSource (47, flat(), err) && ! h->addSampler (47, { zone (a, 0, 127, 60) }, 4, err) && err == "duplicate instrument track", "duplicate track across kinds");
        for (uint32_t t = 48; t < 55; ++t) CHECK (h->addSampler (t, { zone (a, 0, 127, 60) }, 2, err), "samplers up to the shared cap");
        CHECK (! h->addSampler (60, { zone (a, 0, 127, 60) }, 2, err), "eight sources total");
        auto g = SourceHost::create (fresh.e, std::make_shared<mmmidi::Handoff>(), 1, err);
        CHECK (! g->addSampler (47, {}, 4, err) && ! g->addSampler (47, { zone (nullptr, 0, 127, 60) }, 4, err) && ! g->addSampler (47, { zone (a, 70, 60, 60) }, 4, err)
               && ! g->addSampler (47, { zone (a, 0, 127, 60) }, 0, err) && ! g->addSampler (47, { zone (a, 0, 127, 60, 0, 0, 127) }, 4, err), "invalid zones and voice counts refused");
    }
    {   // R12b disk streaming: a streamed zone plays the same as a ClipBuf zone; a zone with both or neither sample is refused
        struct ConstReader : mmstream::FrameReader
        {
            int64_t read (int64_t, int64_t frames, float* out) noexcept override { std::fill_n (out, (size_t) frames * 2, 0.2f); return frames; }
        };
        mmstream::BlockPool bp ((int64_t) 8 * mmstream::kBlockBytes);
        std::string err;
        auto st = mmstream::StreamedSample::create (bp, std::make_unique<ConstReader>(), 8192, err);
        CHECK (st && bp.add (st, 8192).empty(), "streamed sample resident");
        SamplerZoneSpec sz = zone (nullptr, 0, 127, 60); sz.stream = st;
        {
            Rig r ({ sz });
            r.push ({ ev (0, Kind::NoteOn, 60) }); bp.advance(); const auto out = r.span (64);
            CHECK (std::abs (out[10] - 0.2f) < 1e-6f && r.s->underrunCount() == 0 && st->underrunCount() == 0, "streamed zone plays like a ClipBuf zone");
            CHECK (st.use_count() >= 3, "source pins the streamed sample");
        }
        Rig fresh ({ zone (a, 0, 127, 60) });
        auto g = SourceHost::create (fresh.e, std::make_shared<mmmidi::Handoff>(), 1, err);
        SamplerZoneSpec both = zone (a, 0, 127, 60); both.stream = st;
        CHECK (! g->addSampler (47, { both }, 4, err) && err == "sampler zone has no sample", "zone with both a clip and a stream refused");
        bp.remove (st);
    }
    {   // ownership: the source pins the sample; the last reference drops on the control thread when the host is released
        auto d = constBuf (store, 24, 0.3f);
        const long base = d.use_count();
        {
            Rig r ({ zone (d, 0, 127, 60), zone (d, 0, 127, 61) });
            CHECK (d.use_count() >= base + 2, "source pins its samples");
            r.push ({ ev (0, Kind::NoteOn, 60) }); r.span (32);
        }
        CHECK (d.use_count() == base, "samples released with the source (control thread)");
    }
}
