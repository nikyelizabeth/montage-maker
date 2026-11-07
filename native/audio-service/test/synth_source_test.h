// Real reusable native host; no service/UI adoption or chase claim.
static void testSynthSource()
{
    using mmsynth::PolySynthSource;using mmsynth::SourceState;
    const std::vector<Event> score{event(113,Kind::NoteOn),event(512,Kind::Control,64,127),event(700,Kind::NoteOff),event(900,Kind::Control,64,0)};
    for(double rate:{44100.0,48000.0,88200.0,96000.0})
    {
        Buffer reference(1500);PolySynth synth;CHECK(synth.prepare(47,1,rate,flat()),"host reference prepare");size_t next=0;
        {Guard g;for(int i=0;i<1500;++i){while(next<score.size()&&score[next].sample==i)synth.apply(score[next++]);synth.renderSamples(reference.l.data()+i,reference.r.data()+i,1);}}
        float pl,pr;mmrt::panGains(0,pl,pr);
        for(int block:{1,64,127,512,4096})
        {
            auto storage=std::make_unique<mmrt::Engine>(true);auto& engine=*storage;engine.setSampleRate(rate);mmrt::Controller ctl(engine);
            auto signal=std::make_shared<mmmidi::Handoff>();std::string error;auto source=PolySynthSource::create(engine,signal,47,1,score,flat(),error);
            CHECK(source&&error.empty(),"host prepare admitted immutable score");if(!source)continue;auto graph=sourceGraph(source);
            CHECK(ctl.setGraph(graph).empty()&&ctl.play().empty()&&ctl.setGraph(graph,256).empty(),"host graph and shared swap");const auto out=engineBuffer(engine,1500,block);
            bool match=true;for(int i=0;i<1500;++i){const float expected=reference.l[size_t(i)]*pl;match=match&&std::abs(out.l[size_t(i)]-expected)<2.0e-9f;}
            CHECK(match&&source->sourceState()==SourceState::Playing&&source->activeVoices()==0,"real host matches direct samples incl sustain across blocks/rates");
            CHECK(signal->outputClock()==0&&signal->consumedEvents()==0,"host never dispatches or advances Handoff");
        }
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;auto signal=std::make_shared<mmmidi::Handoff>();std::string error;
        auto invalid=score;invalid[0].track=48;CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"foreign score refused");
        invalid=score;invalid[0].generation=2;CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"stale score refused");
        invalid=score;invalid[1].kind=Kind::Program;CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"unsupported program refused before graph");
        invalid=score;invalid[1].number=99;CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"unsupported CC refused before graph");
        invalid=score;std::swap(invalid[0],invalid[1]);CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"unsorted score refused");
        invalid.assign(1025,event(0,Kind::NoteOn));CHECK(!PolySynthSource::create(e,signal,47,1,invalid,flat(),error),"whole oversized score refused");
        CHECK(!PolySynthSource::create(e,{},47,1,score,flat(),error),"missing generation lifetime refused");
        auto p=flat();p.attack=-1;CHECK(!PolySynthSource::create(e,signal,47,1,score,p,error),"invalid parameters refused");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto signal=std::make_shared<mmmidi::Handoff>();std::string error;
        std::vector<Event> events{event(0,Kind::NoteOn),event(128,Kind::NoteOff)};auto source=PolySynthSource::create(e,signal,47,1,events,flat(),error);events[0].sample=1000;
        CHECK(source&&ctl.setGraph(sourceGraph(source)).empty(),"idle-before-play prepare");const auto idle=engineBuffer(e,64,64);
        CHECK(source->sourceState()==SourceState::Ready&&idle.l[0]==0&&source->activeVoices()==0,"initial idle does not interrupt");
        CHECK(ctl.play().empty()&&ctl.stop(128).empty(),"timed stop prepare");const auto stopped=engineBuffer(e,128,128);
        CHECK(stopped.l[0]!=0&&stopped.l[64]==0&&source->sourceState()==SourceState::TransportStopped&&source->activeVoices()==0,"timed stop latches and silences at exact boundary; original score immutable");
        CHECK(ctl.play().empty(),"explicit attempted resume");const auto resumed=engineBuffer(e,64,64);CHECK(resumed.l[0]==0&&source->sourceState()==SourceState::TransportStopped,"no implicit resume after interrupted stop");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto signal=std::make_shared<mmmidi::Handoff>();std::string error;
        auto a=PolySynthSource::create(e,signal,47,1,{event(0,Kind::NoteOn)},flat(),error);auto second=event(0,Kind::NoteOn,72);second.track=48;
        auto b=PolySynthSource::create(e,signal,48,1,{second},flat(),error);auto graph=sourceGraph(a);graph.tracks[0].pan=-1;
        mmrt::TrackSpec t;t.id="second";t.pan=1;t.instrument=b;graph.tracks.push_back(t);CHECK(a&&b&&ctl.setGraph(graph).empty()&&ctl.play().empty(),"two source track ownership prepare");
        const auto out=engineBuffer(e,128,64);CHECK(out.l[0]>0&&out.r[0]>0&&out.l[40]!=out.r[40]&&a->activeVoices()==1&&b->activeVoices()==1&&signal->outputClock()==0&&signal->consumedEvents()==0,"two independent tracks/pitches use same read-only generation without draining twice");
    }
    for(bool loop:{false,true})
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto signal=std::make_shared<mmmidi::Handoff>();std::string error;
        auto source=PolySynthSource::create(e,signal,47,1,{event(0,Kind::NoteOn)},flat(),error);CHECK(source&&ctl.setGraph(sourceGraph(source)).empty()&&ctl.play().empty(),"discontinuity prepare");
        CHECK((loop?ctl.setLoop(0,64,true):ctl.locate(7,64)).empty(),"loop or timed seek");const auto out=engineBuffer(e,128,128);
        CHECK(out.l[0]!=0&&out.l[64]==0&&source->sourceState()==SourceState::NeedsChase&&source->activeVoices()==0,"seek/loop refuses, kills voices, never silently replays");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto signal=std::make_shared<mmmidi::Handoff>();std::weak_ptr<const mmmidi::Handoff> retained=signal;std::string error;
        auto source=PolySynthSource::create(e,signal,47,1,{event(0,Kind::NoteOn)},flat(),error);CHECK(source&&ctl.setGraph(sourceGraph(source)).empty()&&ctl.play().empty(),"revocation prepare");engineBuffer(e,64,64);
        auto queued=event(10000,Kind::NoteOn);CHECK(signal->pushBatch(&queued,1),"unrelated hardware queue event");const auto generation=signal->cancel();auto replacement=event(64,Kind::NoteOn,72);CHECK(signal->pushBatch(&replacement,1),"new owner hardware event");
        const auto out=engineBuffer(e,64,64);CHECK(out.l[0]==0&&source->sourceState()==SourceState::GenerationRevoked&&source->activeVoices()==0&&signal->outputClock()==0&&signal->consumedEvents()==0,"revoked host clears voices and leaves hardware queue/clock untouched");
        int got=0;{Guard g;CHECK(signal->processExpected(128,generation,false,[&](const Event& ev,int offset)noexcept{if(ev.number==72&&offset==64)++got;}),"replacement queue owner");}CHECK(got==1,"replacement retained exactly once");
        signal.reset();CHECK(!retained.expired(),"source pins generation signal lifetime");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;auto signal=std::make_shared<mmmidi::Handoff>();std::string error;std::array<float,64> out{};
        auto source=PolySynthSource::create(e,signal,47,1,{event(0,Kind::NoteOn)},flat(),error);bool ok;
        {Guard g;ok=source->renderMono(out.data(),64,{0,7,48000,true});}CHECK(!ok&&source->sourceState()==SourceState::NeedsChase&&out[0]==0,"initial nonzero start explicitly needs chase");
        source=PolySynthSource::create(e,signal,47,1,{},flat(),error);{Guard g;ok=source->renderMono(out.data(),64,{0,0,44100,true});}CHECK(!ok&&source->sourceState()==SourceState::RateChanged,"host rate mismatch latches");
        source=PolySynthSource::create(e,signal,47,1,{},flat(),error);{Guard g;ok=source->renderMono(out.data(),64,{0,0,48000,false});ok=source->renderMono(out.data(),64,{65,0,48000,false})||ok;}CHECK(source->sourceState()==SourceState::ClockMismatch,"host clock discontinuity latches");
        std::vector<Event> dense(33,event(0,Kind::NoteOn));source=PolySynthSource::create(e,signal,47,1,dense,flat(),error);
        {Guard g;ok=source->renderMono(out.data(),64,{0,0,48000,true});}CHECK(!ok&&source->sourceState()==SourceState::DspRefused&&source->activeVoices()==0&&out[0]==0,"voice exhaustion silences whole segment and never revives");
    }
    std::puts("PASS reusable one-shot synth source exact score, pinned generation, priority interruption and unchanged Handoff clock (chase/service not implemented)");
}
