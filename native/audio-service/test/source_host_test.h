// Test-only SourceHost: one Handoff consumer per device span. Real JUCE DSP; no service/Main/UI caller.
static void testSourceHost()
{
    using mmsynth::SourceHost;using mmsynth::SourceState;
    struct Rig
    {
        std::unique_ptr<mmrt::Engine> storage=std::make_unique<mmrt::Engine>(true);mmrt::Engine& e=*storage;mmrt::Controller ctl{e};
        std::shared_ptr<mmmidi::Handoff> signal=std::make_shared<mmmidi::Handoff>();std::shared_ptr<SourceHost> host;
        std::shared_ptr<mmsynth::LiveSynthSource> a,b;std::string error;
        Rig(bool second=true)
        {
            host=SourceHost::create(e,signal,1,error);CHECK(host&&error.empty(),"host create");
            a=host->addSource(47,flat(),error);auto graph=sourceGraph(a);graph.tracks[0].pan=-1;
            if(second){b=host->addSource(48,flat(),error);mmrt::TrackSpec t;t.id="second";t.pan=1;t.instrument=b;graph.tracks.push_back(t);}
            CHECK(host->activate()&&ctl.setGraph(graph).empty()&&ctl.play().empty(),"host rig prepare");
        }
        // One device span: dispatch once, then render it, optionally as engine-internal sub-blocks.
        Buffer span(int frames,int sub,bool* ok=nullptr)
        {
            Buffer out(frames);bool good;{Guard g;good=host->dispatch(frames);for(int at=0;at<frames;at+=sub)e.render(out.l.data()+at,out.r.data()+at,std::min(sub,frames-at));}
            if(ok)*ok=good;return out;
        }
    };
    const auto ev=[](int64_t at,Kind k,uint8_t note,uint32_t track){auto x=event(at,k,note);x.track=track;return x;};
    {   // one consumer: N sources, events consumed and clock advanced once
        Rig r;const Event batch[]={ev(0,Kind::NoteOn,69,47),ev(0,Kind::NoteOn,72,48),ev(40,Kind::NoteOff,69,47)};
        CHECK(r.signal->pushBatch(batch,3),"host batch");const auto out=r.span(128,128);
        CHECK(r.signal->consumedEvents()==3&&r.signal->outputClock()==128&&r.host->stats().routed==3,"events consumed and clock advanced exactly once with two sources");
        CHECK(out.l[10]!=0&&out.r[10]!=0&&r.a->activeVoices()==0&&r.b->activeVoices()==1,"each track receives only its own events");
        CHECK(r.a->sourceState()==SourceState::Playing&&r.b->sourceState()==SourceState::Playing,"sources playing");
    }
    {   // sample-exact against direct DSP across engine-internal sub-blocks (late events apply at offset 0 and are counted only when truly late)
        const std::vector<Event> score{event(32,Kind::NoteOn),event(100,Kind::NoteOff)};
        Buffer reference(256);{PolySynth s;CHECK(s.prepare(47,1,48000,flat()),"ref prepare");size_t next=0;Guard g;for(int i=0;i<256;++i){while(next<score.size()&&score[next].sample==i)s.apply(score[next++]);s.renderSamples(reference.l.data()+i,reference.r.data()+i,1);}}
        float pl,pr;mmrt::panGains(-1,pl,pr);
        for(int sub:{1,64,100,256})
        {
            Rig r(false);CHECK(r.signal->pushBatch(score.data(),2),"exact batch");const auto out=r.span(256,sub);bool match=true;
            for(int i=0;i<256;++i)match=match&&std::abs(out.l[size_t(i)]-reference.l[size_t(i)]*pl)<2.0e-9f;
            CHECK(match&&r.signal->consumedEvents()==2&&r.host->stats().dispatches==1,"live host matches direct DSP across internal splits, single dispatch");
        }
    }
    {   // locate/loop/stop splits never re-dispatch and never kill live notes
        for(int mode=0;mode<3;++mode)
        {
            Rig r(false);const Event on=ev(0,Kind::NoteOn,69,47);CHECK(r.signal->pushBatch(&on,1),"split batch");
            CHECK((mode==0?r.ctl.locate(7,64):mode==1?r.ctl.setLoop(0,64,true):r.ctl.stop(64)).empty(),"timed transport command");
            const auto out=r.span(128,128);
            CHECK(out.l[10]!=0&&(mode==2||out.l[100]!=0)&&r.a->activeVoices()==1&&r.signal->consumedEvents()==1&&r.host->stats().dispatches==1&&r.a->sourceState()==SourceState::Playing,"transport split leaves live note and does not re-consume");
        }
    }
    {   // generation bump: stale owner mutes and panics every source in the same callback; global clock still advances
        Rig r;const Event batch[]={ev(0,Kind::NoteOn,69,47),ev(0,Kind::NoteOn,72,48)};CHECK(r.signal->pushBatch(batch,2),"gen batch");r.span(64,64);
        CHECK(r.a->activeVoices()==1&&r.b->activeVoices()==1,"voices before revoke");
        r.signal->cancel();bool ok=true;const auto out=r.span(64,64,&ok);
        CHECK(!ok&&r.a->activeVoices()==0&&r.b->activeVoices()==0&&out.l[0]==0&&out.r[0]==0&&r.a->sourceState()==SourceState::HostMuted&&r.b->sourceState()==SourceState::HostMuted,"generation bump mutes and panics all sources immediately");
        CHECK(r.signal->outputClock()==128&&r.host->stats().refusals==1,"refused span still advances global clock");
        const auto later=r.span(64,64,&ok);CHECK(!ok&&later.l[0]==0&&r.signal->outputClock()==192&&r.host->stats().refusals==1,"mute is a latch; clock keeps advancing");
    }
    {   // authorized cancel funnel: panics once, never latches, new generation plays
        Rig r;const Event batch[]={ev(0,Kind::NoteOn,69,47),ev(0,Kind::NoteOn,72,48)};CHECK(r.signal->pushBatch(batch,2),"funnel batch");r.span(64,64);
        CHECK(r.a->activeVoices()==1&&r.b->activeVoices()==1,"voices before funnel cancel");
        const auto next=r.host->cancelMidi();bool ok=false;const auto quiet=r.span(64,64,&ok);
        CHECK(next==2&&ok&&r.a->activeVoices()==0&&r.b->activeVoices()==0&&quiet.l[0]==0&&r.host->stats().refusals==0,"funnel cancel silences all sources without latching");
        CHECK(r.a->sourceState()==SourceState::Playing&&r.b->sourceState()==SourceState::Playing,"sources stay playable after funnel cancel");
        const Event again=ev(0,Kind::NoteOn,69,47);CHECK(r.signal->pushBatch(&again,1),"post-cancel batch");
        const auto loud=r.span(64,64,&ok);CHECK(ok&&loud.l[10]!=0&&r.a->activeVoices()==1&&r.host->stats().refusals==0,"new generation sounds after funnel cancel");
        r.host->cancelMidi();r.host->cancelMidi();r.span(64,64,&ok);CHECK(ok&&r.a->activeVoices()==0&&r.host->stats().refusals==0,"repeated funnel cancels stay non-latching");
        r.signal->cancel();r.span(64,64,&ok);CHECK(!ok&&r.host->stats().refusals==1&&r.a->sourceState()==SourceState::HostMuted,"foreign cancel still latches the mute");
    }
    {   // hardware/instrument exclusive routing and observer fan-out; hardware sequence equals Handoff::process
        const Event batch[]={ev(0,Kind::NoteOn,60,99),ev(10,Kind::NoteOn,69,47),ev(20,Kind::NoteOff,60,99),ev(30,Kind::Control,64,98)};
        std::vector<std::pair<uint32_t,int>> viaProcess,viaHost;viaProcess.reserve(8);viaHost.reserve(8); // reserve outside the allocation guard
        {mmmidi::Handoff h;CHECK(h.pushBatch(batch,4),"process batch");h.process(64,false,[&](const mmmidi::Event& e,int o)noexcept{if(e.track!=47)viaProcess.push_back({uint32_t(e.number)<<8|e.track,o});});}
        Rig r(false);CHECK(r.signal->pushBatch(batch,4),"hw batch");bool ok;
        Buffer out(64);{Guard g;ok=r.host->dispatch(64,true,[&](const mmmidi::Event& e,int o)noexcept{viaHost.push_back({uint32_t(e.number)<<8|e.track,o});});r.e.render(out.l.data(),out.r.data(),64);}
        CHECK(ok&&viaHost==viaProcess&&viaHost.size()==3,"hardware events equal Handoff::process sequence and never include instrument tracks");
        CHECK(r.a->activeVoices()==1&&r.host->stats().routed==1&&r.host->stats().unknownTrack==0,"instrument event routed once and not duplicated to hardware");
        mmmidi::Observed seen;int observed=0;while(r.signal->popObserved(seen))++observed;
        CHECK(observed==4,"observer sees every consumed event exactly once");
    }
    {   // misuse and unknown/unsupported routing
        Rig r;float pitchless[1]={};(void)pitchless;
        // DAW-E3e: before the host's FIRST span (graph published, host not dispatching yet - a running device renders such
        // blocks between instrumentPrepare and instrumentActivate) the source is dormant: silent, counted, not latched.
        // Like the service callback with no host published: the plain Handoff path advances the clock, then the engine renders.
        Buffer none(64);{Guard g;r.signal->process(64,false);r.e.render(none.l.data(),none.r.data(),64);}
        CHECK(none.l[0]==0&&r.a->sourceState()==SourceState::Ready&&r.host->stats().dormantRenders.load()>=1,"render before the first span is dormant (silent, not latched)");
        r.span(64,64);CHECK(r.a->sourceState()==SourceState::Playing,"first span plays");
        Buffer stale(64);{Guard g;r.e.render(stale.l.data(),stale.r.data(),64);}
        CHECK(stale.l[0]==0&&r.a->sourceState()==SourceState::ClockMismatch,"render without dispatch after the first span is refused (clock lock)");
        Rig q;Event unknown=ev(0,Kind::NoteOn,69,99),program=ev(0,Kind::Program,3,47),good=ev(0,Kind::NoteOn,69,47);const Event batch[]={unknown,program,good};
        CHECK(q.signal->pushBatch(batch,3),"routing batch");q.span(64,64);
        CHECK(q.host->stats().unknownTrack==1&&q.host->stats().unsupported==1&&q.host->stats().routed==1&&q.a->activeVoices()==1,"unknown track and unsupported kind counted and dropped");
    }
    {   // retire: sources silent, Handoff untouched so the real owner can be restored
        Rig r;const Event on=ev(0,Kind::NoteOn,69,47);CHECK(r.signal->pushBatch(&on,1),"retire batch");r.span(64,64);
        r.host->retire();const auto clock=r.signal->outputClock();bool ok=true;const auto out=r.span(64,64,&ok);
        CHECK(!ok&&out.l[0]==0&&r.a->activeVoices()==0&&r.a->sourceState()==SourceState::HostMuted&&r.signal->outputClock()==clock,"retire mutes, panics and stops touching the Handoff");
        std::string error;CHECK(!r.host->addSource(49,flat(),error)&&!r.host->activate(),"retired host cannot be reused");
    }
    {   // rate change, voice exhaustion, mailbox overflow, lifecycle refusals
        Rig r(false);std::array<float,64> out{};bool ok;{Guard g;r.host->dispatch(64);ok=r.a->renderMono(out.data(),64,{0,0,44100,true});}
        CHECK(!ok&&r.a->sourceState()==SourceState::RateChanged,"rate mismatch latches");
        Rig d(false);std::vector<Event> dense(33,event(0,Kind::NoteOn));for(size_t i=0;i<dense.size();++i)dense[i].number=uint8_t(30+i);
        CHECK(d.signal->pushBatch(dense.data(),dense.size()),"dense batch");const auto dout=d.span(64,64);
        CHECK(dout.l[0]==0&&d.a->activeVoices()==0&&d.a->sourceState()==SourceState::DspRefused,"32-voice exhaustion silences and never revives");
        Rig m(false);for(int i=0;i<5&&m.a->sourceState()!=SourceState::MailboxOverflow;++i){std::vector<Event> burst(200,event(int64_t(m.signal->outputClock()),Kind::NoteOn));for(size_t k=0;k<burst.size();++k)burst[k].number=uint8_t(k%100);m.signal->pushBatch(burst.data(),burst.size());Guard g;m.host->dispatch(64);}
        CHECK(m.a->sourceState()==SourceState::MailboxOverflow,"mailbox overflow interrupts the source instead of dropping silently");
        std::string error;auto storage=std::make_unique<mmrt::Engine>(false);CHECK(!SourceHost::create(*storage,r.signal,1,error),"default engine refuses host");
        CHECK(!SourceHost::create(r.e,r.signal,2,error)&&!SourceHost::create(r.e,{},1,error),"wrong generation or missing signal refused");
        CHECK(!r.host->addSource(47,flat(),error)&&!r.host->addSource(51,flat(),error),"no sources after activation");
    }
    {   // HostSlot: callback branch selection and safe unpublish
        Rig r;mmsynth::HostSlot slot;bool ran=false;
        CHECK(!slot.with([&](SourceHost&){ran=true;})&&!ran&&!slot.published()&&!slot.unpublish(),"empty slot: callback falls back, nothing to retire");
        CHECK(!slot.publish({})&&slot.publish(r.host)&&!slot.publish(r.host)&&slot.published(),"publish once");
        bool ok=false;{Guard g;CHECK(slot.with([&](SourceHost& h){ok=h.dispatch(64);}),"with runs on published host");}
        CHECK(ok&&r.signal->outputClock()==64,"dispatch through slot consumes once");
        std::atomic<bool> inside{false},release{false};std::thread cb([&]{slot.with([&](SourceHost&){inside=true;while(!release.load())std::this_thread::yield();});});
        while(!inside.load())std::this_thread::yield();
        CHECK(!slot.unpublish(std::chrono::milliseconds(50)),"unpublish waits for a callback still inside and does not release the host");
        CHECK(!slot.with([&](SourceHost&){ran=true;})&&!ran,"new callbacks no longer see the host once unpublished");
        release=true;cb.join();
        CHECK(slot.controlHost()==r.host.get(),"control side sees the published host (cancel funnel target)");
        auto back=slot.unpublish();CHECK(back==r.host&&!slot.published()&&slot.controlHost()==nullptr,"unpublish returns the host after the callback leaves");
        const auto clock=r.signal->outputClock();bool again=true;r.span(64,64,&again);CHECK(!again&&r.signal->outputClock()==clock&&r.a->sourceState()==SourceState::HostMuted,"unpublished host is muted and no longer touches the Handoff");
    }
    {   // checkpoint 5 parity: the same score through a private Handoff + SourceHost is block-size independent and equals direct DSP (offline == live chunking)
        constexpr int total=7680;std::vector<Event> score;
        for(int i=0;i<12;++i){score.push_back(ev(int64_t(i)*600+17,Kind::NoteOn,uint8_t(48+i*3),47));score.push_back(ev(int64_t(i)*600+17,Kind::NoteOn,uint8_t(52+i),48));score.push_back(ev(int64_t(i)*600+350,Kind::NoteOff,uint8_t(48+i*3),47));}
        score.push_back(ev(5000,Kind::NoteOff,52,48));std::stable_sort(score.begin(),score.end(),[](const Event& a,const Event& b){return a.sample<b.sample;});
        const auto run=[&](int block){Rig r;Buffer all(total);size_t pushed=0;
            for(int at=0;at<total;at+=block){while(pushed<score.size()&&score[pushed].sample<at+block){CHECK(r.signal->pushBatch(&score[pushed],1),"parity push");++pushed;}
                const auto part=r.span(block,block);std::copy(part.l.begin(),part.l.begin()+block,all.l.begin()+at);std::copy(part.r.begin(),part.r.begin()+block,all.r.begin()+at);}
            CHECK(r.signal->consumedEvents()==score.size()&&r.host->stats().refusals==0,"parity run consumed the whole score once");return all;};
        const auto base=run(64);bool audible=false;for(int i=0;i<total;++i)audible=audible||base.l[size_t(i)]!=0;CHECK(audible,"parity baseline is audible");
        for(int block:{128,480,512})
        {
            const auto out=run(block);bool same=true;
            for(int i=0;i<total;++i)same=same&&std::abs(out.l[size_t(i)]-base.l[size_t(i)])<1.0e-6f&&std::abs(out.r[size_t(i)]-base.r[size_t(i)])<1.0e-6f;
            CHECK(same,"host output identical across device block sizes 64/128/480/512");
        }
    }
    {   // checkpoint 6: OfflineRender with an OfflineSourceFeed (private Handoff + SourceHost) equals the live host path and is pull-size independent
        constexpr int total=7680;std::vector<Event> score;
        for(int i=0;i<12;++i){score.push_back(ev(int64_t(i)*600+17,Kind::NoteOn,uint8_t(48+i*3),47));score.push_back(ev(int64_t(i)*600+17,Kind::NoteOn,uint8_t(52+i),48));score.push_back(ev(int64_t(i)*600+350,Kind::NoteOff,uint8_t(48+i*3),47));}
        score.push_back(ev(5000,Kind::NoteOff,52,48));std::stable_sort(score.begin(),score.end(),[](const Event& a,const Event& b){return a.sample<b.sample;});
        mmrt::GraphSpec graph;{mmrt::TrackSpec t;t.id="first";t.pan=-1;graph.tracks.push_back(t);t.id="second";t.pan=1;graph.tracks.push_back(t);}
        const auto makeFeed=[&](std::vector<Event> s){return std::make_unique<mmsynth::OfflineSourceFeed>(std::vector<mmsynth::OfflineSourceFeed::Track>{{"first",47},{"second",48}},std::move(s),flat());};
        const auto offline=[&](int pull,std::vector<Event> s,std::string* err=nullptr,bool* failed=nullptr){
            mmrt::OfflineRender r;mmrt::OfflineSpec o;o.sampleRate=48000;o.start=0;o.length=total;o.bitDepth=32;
            Buffer out(total);const auto e=r.begin(graph,nullptr,o,makeFeed(std::move(s)));if(err)*err=e;if(!e.empty())return out;
            int at=0;while(!r.done()&&!r.feedFailed()){std::vector<uint8_t> pcm;const auto n=r.pull(pull,pcm);if(n<1)break;
                for(int i=0;i<n;++i){float l,rr;std::memcpy(&l,pcm.data()+size_t(i)*8,4);std::memcpy(&rr,pcm.data()+size_t(i)*8+4,4);out.l[size_t(at+i)]=l;out.r[size_t(at+i)]=rr;}at+=int(n);}
            if(failed)*failed=r.feedFailed();CHECK(r.feedFailed()||at==total,"offline feed render produced every frame");return out;};
        Rig live;Buffer ref(total);size_t pushed=0;
        for(int at=0;at<total;at+=480){const int m=std::min(480,total-at);while(pushed<score.size()&&score[pushed].sample<at+m){live.signal->pushBatch(&score[pushed],1);++pushed;}
            const auto part=live.span(m,m);std::copy(part.l.begin(),part.l.begin()+m,ref.l.begin()+at);std::copy(part.r.begin(),part.r.begin()+m,ref.r.begin()+at);}
        bool audible=false;for(int i=0;i<total;++i)audible=audible||ref.l[size_t(i)]!=0;CHECK(audible,"live reference is audible");
        for(int pull:{64,480,4096})
        {
            const auto out=offline(pull,score);bool same=true;
            for(int i=0;i<total;++i)same=same&&std::abs(out.l[size_t(i)]-ref.l[size_t(i)])<1.0e-6f&&std::abs(out.r[size_t(i)]-ref.r[size_t(i)])<1.0e-6f;
            CHECK(same,"offline instrument render equals the live host output at pull sizes 64/480/4096");
        }
        std::string err;offline(512,{},&err);CHECK(err.empty(),"an empty score renders silence without error");
        auto badTrack=score;badTrack[0].track=99;offline(512,badTrack,&err);CHECK(!err.empty(),"event for a track without an instrument is refused (no hardware route offline)");
        auto unsorted=score;std::swap(unsorted.front(),unsorted.back());offline(512,unsorted,&err);CHECK(!err.empty(),"unsorted score refused");
        { mmrt::OfflineRender r;mmrt::OfflineSpec o;o.length=64;o.bitDepth=32;auto unknown=std::make_unique<mmsynth::OfflineSourceFeed>(std::vector<mmsynth::OfflineSourceFeed::Track>{{"nope",47}},std::vector<Event>{},flat());
          CHECK(!r.begin(graph,nullptr,o,std::move(unknown)).empty()&&!r.active(),"unknown graph track refused and leaves no render active"); }
        { mmrt::OfflineRender r;mmrt::OfflineSpec o;o.length=64;o.bitDepth=32;CHECK(r.begin(graph,nullptr,o).empty(),"plain offline begin still works with no feed");std::vector<uint8_t> pcm;CHECK(r.pull(64,pcm)==64&&!r.feedFailed(),"plain offline pull unchanged"); }
    }
    {   // checkpoint 6c: voice/CPU load. 4 instrument tracks, 12 overlapping held notes each (48 > 32 voices) for 4 s offline, must stay finite, audible, unfailed and faster than real time
        constexpr int rate=48000,total=rate*4;std::vector<Event> score;const char* ids[]={"t0","t1","t2","t3"};
        for(int t=0;t<4;++t)for(int n=0;n<12;++n){score.push_back(ev(int64_t(n)*2000+t*7,Kind::NoteOn,uint8_t(36+n*4+t),uint8_t(50+t)));score.push_back(ev(int64_t(total)-4000+n*10,Kind::NoteOff,uint8_t(36+n*4+t),uint8_t(50+t)));}
        std::stable_sort(score.begin(),score.end(),[](const Event& a,const Event& b){return a.sample<b.sample;});
        mmrt::GraphSpec graph;std::vector<mmsynth::OfflineSourceFeed::Track> tracks;for(int t=0;t<4;++t){mmrt::TrackSpec ts;ts.id=ids[t];graph.tracks.push_back(ts);tracks.push_back({ids[t],uint8_t(50+t)});}
        mmrt::OfflineRender r;mmrt::OfflineSpec o;o.sampleRate=rate;o.start=0;o.length=total;o.bitDepth=32;
        CHECK(r.begin(graph,nullptr,o,std::make_unique<mmsynth::OfflineSourceFeed>(tracks,score,flat())).empty(),"load render begins");
        const auto t0=std::chrono::steady_clock::now();int at=0;bool finite=true;float peak=0;
        while(!r.done()&&!r.feedFailed()){std::vector<uint8_t> pcm;const auto n=r.pull(480,pcm);if(n<1)break;
            for(int i=0;i<n;++i){float l;std::memcpy(&l,pcm.data()+size_t(i)*8,4);finite=finite&&std::isfinite(l);peak=std::max(peak,std::abs(l));}at+=int(n);}
        const double secs=std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count();
        std::printf("load: 48 notes over 32 voices, 4 s rendered in %.3f s (peak %.3f)\n",secs,double(peak));
        CHECK(!r.feedFailed()&&at==total,"load render produced every frame without feed failure");CHECK(finite&&peak>0.001f,"load render is finite and audible");
        CHECK(secs<4.0,"load render is faster than real time");
    }
    {   // DAW-D18b cp1: the instrument track's fader and pan (graph TrackSpec gain/pan, from gainDb/pan) apply to the built-in instrument
        // offline: one note at 0 dB/centre vs -6 dB/L40 (pan -0.4). Every sample scales by gain * panGains ratio, the pan-compensated peak drops 6 dB.
        constexpr int total=9600;const std::vector<Event> score{ev(100,Kind::NoteOn,60,47),ev(6000,Kind::NoteOff,60,47)};
        const auto render=[&](float gain,float pan){
            mmrt::GraphSpec graph;mmrt::TrackSpec t;t.id="keys";t.gain=gain;t.pan=pan;graph.tracks.push_back(t);
            mmrt::OfflineRender r;mmrt::OfflineSpec o;o.sampleRate=48000;o.start=0;o.length=total;o.bitDepth=32;Buffer out(total);
            CHECK(r.begin(graph,nullptr,o,std::make_unique<mmsynth::OfflineSourceFeed>(std::vector<mmsynth::OfflineSourceFeed::Track>{{"keys",47}},score,flat())).empty(),"fader/pan render begins");
            int at=0;while(!r.done()&&!r.feedFailed()){std::vector<uint8_t> pcm;const auto n=r.pull(480,pcm);if(n<1)break;
                for(int i=0;i<n;++i){std::memcpy(&out.l[size_t(at+i)],pcm.data()+size_t(i)*8,4);std::memcpy(&out.r[size_t(at+i)],pcm.data()+size_t(i)*8+4,4);}at+=int(n);}
            CHECK(!r.feedFailed()&&at==total,"fader/pan render produced every frame");return out;};
        const float g6=std::pow(10.0f,-6.0f/20.0f);const auto unity=render(1.0f,0.0f),mixed=render(g6,-0.4f);
        float cl,cr,pl,pr;mmrt::panGains(0,cl,cr);mmrt::panGains(-0.4f,pl,pr);
        const float kl=g6*pl/cl,kr=g6*pr/cr;float peakU=0,peakM=0,peakUL=0,peakML=0,peakUR=0,peakMR=0;bool scaled=true;
        for(int i=0;i<total;++i){const float ul=unity.l[size_t(i)],ur=unity.r[size_t(i)],ml=mixed.l[size_t(i)],mr=mixed.r[size_t(i)];
            scaled=scaled&&std::abs(ml-ul*kl)<=1.0e-6f+1.0e-5f*std::abs(ul)&&std::abs(mr-ur*kr)<=1.0e-6f+1.0e-5f*std::abs(ur);
            peakUL=std::max(peakUL,std::abs(ul));peakUR=std::max(peakUR,std::abs(ur));peakML=std::max(peakML,std::abs(ml));peakMR=std::max(peakMR,std::abs(mr));
            peakU=std::max(peakU,std::max(std::abs(ul)/cl,std::abs(ur)/cr));peakM=std::max(peakM,std::max(std::abs(ml)/pl,std::abs(mr)/pr));}
        const double drop=20.0*std::log10(double(peakM)/double(peakU));
        std::printf("instrument fader/pan: unity peak L %.4f R %.4f, -6 dB/L40 peak L %.4f R %.4f, pan-compensated drop %.3f dB\n",double(peakUL),double(peakUR),double(peakML),double(peakMR),drop);
        CHECK(peakU>0.001f,"instrument note is audible at 0 dB");
        CHECK(scaled,"every sample of the -6 dB/L40 instrument equals the 0 dB/centre one times gain x pan-law channel gain");
        CHECK(std::abs(drop+6.0)<=0.1,"instrument peak drops 6 dB (+-0.1) at -6 dB");
        CHECK(pl>pr&&peakML>peakMR,"L40 puts more of the instrument in the left channel (pan law split)");
    }
    {   // DAW-D8c-F1: solo spans audio and instrument tracks in the service graph (instrument hard left, audio clip hard right)
        const auto run=[&](bool soloAudio,bool soloInstrument,float& left,float& right){
            auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl{e};
            auto signal=std::make_shared<mmmidi::Handoff>();std::string error;auto host=SourceHost::create(e,signal,1,error);
            auto a=host->addSource(47,flat(),error);auto graph=sourceGraph(a);graph.tracks[0].pan=-1;graph.tracks[0].solo=soloInstrument;
            mmrt::TrackSpec audio;audio.id="audio";audio.pan=1;audio.solo=soloAudio;mmrt::Clip c;c.start=0;c.length=100000;c.source=mmrt::Source::Dc;c.amp=0.5f;audio.clips.push_back(c);graph.tracks.push_back(audio);
            CHECK(host->activate()&&ctl.setGraph(graph).empty()&&ctl.play().empty(),"solo rig prepare");
            const Event on=ev(0,Kind::NoteOn,69,47);CHECK(signal->pushBatch(&on,1),"solo note");
            Buffer out(512);{Guard g;CHECK(host->dispatch(512),"solo dispatch");e.render(out.l.data(),out.r.data(),512);}
            left=0;right=0;for(int i=64;i<512;++i){left=std::max(left,std::abs(out.l[size_t(i)]));right=std::max(right,std::abs(out.r[size_t(i)]));}};
        float l=0,r=0;
        run(false,false,l,r);CHECK(l>0.001f&&r>0.001f,"no solo: instrument (left) and audio (right) both sound");
        run(true,false,l,r);CHECK(l<1.0e-6f&&r>0.001f,"soloed audio track silences the unsoloed instrument track");
        run(false,true,l,r);CHECK(l>0.001f&&r<1.0e-6f,"soloed instrument track silences the unsoloed audio track");
    }
    {   // R14xb: note repeat on the engine clock (NoteRepeat.h through SourceHost::dispatch)
        mmrepeat::Cell cell;mmrepeat::Musical m;
        CHECK(cell.read(m)&&!m.enabled,"unpublished note repeat reads as off");
        mmrepeat::Musical bad;bad.enabled=true;bad.track=0;CHECK(!cell.publish(bad),"enabled repeat without a track refused");
        bad.track=47;bad.rate=6;CHECK(!cell.publish(bad),"unknown rate refused");bad.rate=3;bad.gate=0;CHECK(!cell.publish(bad),"gate 0 refused");
        bad.gate=50;bad.bpm=0;CHECK(!cell.publish(bad),"bpm 0 refused");
        mmrepeat::Musical on;on.enabled=true;on.track=47;on.rate=3;on.swing=0;on.gate=50;on.bpm=120;
        CHECK(cell.publish(on)&&cell.read(m)&&m==on,"settings round-trip through the cell");
        // Drive spans of `block` frames; events pushed per span. Returns the left channel and the per-span repeater state.
        struct Run{Buffer out;uint64_t hits=0;int held=0;uint64_t routed=0;};
        const auto run=[&](const std::vector<Event>& score,int total,int block,const mmrepeat::Cell* c,std::function<void(int,Rig&)> at=nullptr){
            Rig r(false);Run res{Buffer(total)};size_t pushed=0;
            for(int pos=0;pos<total;pos+=block){
                const int n=std::min(block,total-pos);
                if(at)at(pos,r);
                while(pushed<score.size()&&score[pushed].sample<pos+n){CHECK(r.signal->pushBatch(&score[pushed],1),"repeat push");++pushed;}
                Buffer part(n);{Guard g;CHECK(r.host->dispatch(n,false,[](const Event&,int)noexcept{},c),"repeat dispatch");r.e.render(part.l.data(),part.r.data(),n);}
                std::copy(part.l.begin(),part.l.end(),res.out.l.begin()+pos);
            }
            res.hits=r.host->noteRepeat().hits();res.held=r.host->noteRepeat().heldNotes();res.routed=r.host->stats().routed;return res;};
        const double rate=std::make_unique<mmrt::Engine>(true)->sampleRate();const int step=int(std::llround(0.25*60.0/120.0*rate)); // 1/16 at 120 bpm
        const int total=step*4,release=step*3+step/3; // note held over hits 0..3, released inside hit 3's gate
        const std::vector<Event> held{ev(0,Kind::NoteOn,69,47),ev(release,Kind::NoteOff,69,47)};
        const auto sounding=[](const Buffer& b,int from,int to){float p=0;for(int i=from;i<to;++i)p=std::max(p,std::abs(b.l[size_t(i)]));return p>1.0e-4f;};
        const uint64_t before=allocations;
        const auto plain=run(held,total,512,nullptr);
        CHECK(plain.hits==0&&plain.routed==2&&sounding(plain.out,step/2+10,step-10),"without repeat a held note sounds continuously (2 events)");
        const auto rep=run(held,total,512,&cell);
        CHECK(rep.hits==4&&rep.held==0,"1/16 at 120 bpm: hits at 0, 1, 2 and 3 steps while held; note-off ends the run");
        CHECK(rep.routed==8,"each hit is a note-on plus one note-off (gate end or the release)");
        CHECK(sounding(rep.out,10,step/2-10)&&!sounding(rep.out,step/2+10,step-10)&&sounding(rep.out,step+10,step+step/2-10),"gate 50%: sound for half a step, silence, next hit on the step");
        CHECK(!sounding(rep.out,release+10,total),"silence after note-off (no hit after release)");
        bool same=true;for(int block:{64,480,1000}){const auto other=run(held,total,block,&cell);for(int i=0;i<total;++i)same=same&&std::abs(other.out.l[size_t(i)]-rep.out.l[size_t(i)])<1.0e-6f;}
        CHECK(same,"repeat timing is sample-exact and independent of the device block size");
        mmrepeat::Cell swung;auto s=on;s.swing=50;CHECK(swung.publish(s),"swing publish");
        const auto sw=run(held,total,512,&swung);
        CHECK(sw.hits==3,"swing 50%: hits at 0, 1.5 and 2 steps; odd hit 3 would be at 3.5 steps, after the release");
        CHECK(!sounding(sw.out,step+10,step+step/2-10),"swing 50%: silence where the unswung odd hit would sound");
        CHECK(sounding(sw.out,step+step/2+10,step*2-10),"swing 50%: the odd hit sounds half a step late");
        mmrepeat::Cell other;auto o=on;o.track=48;CHECK(other.publish(o),"other track publish");
        const auto off=run(held,total,512,&other);CHECK(off.hits==0&&off.routed==2,"a track other than the target is never repeated");
        mmrepeat::Cell live;CHECK(live.publish(on),"live publish");auto disabled=on;disabled.enabled=false;
        const auto stopped=run(held,total,512,&live,[&](int pos,Rig&){if(pos>=step+step/2)live.publish(disabled);});
        CHECK(stopped.hits==2&&stopped.held==0&&!sounding(stopped.out,step*2,total),"disabling mid-hold ends the run at the next span (note-off sent once)");
        const auto cancelled=run(held,total,512,&cell,[&](int pos,Rig& r){if(pos>=step+step/2&&pos<step+step/2+512)r.host->cancelMidi();});
        CHECK(cancelled.hits==2&&cancelled.held==0&&!sounding(cancelled.out,step*2,total),"the cancel funnel (stop/locate) drops held repeats");
        CHECK(allocations==before,"note repeat allocates nothing on the audio thread");
    }
    std::puts("PASS test-only source host: single Handoff consumer per span, per-track fan-out, panic on false ownership, no re-dispatch on splits (no service/Main caller)");
}
