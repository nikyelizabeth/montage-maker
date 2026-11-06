// Included only in synth_test.cpp. Actual JUCE leaf through existing mixer;
// not production service, MIDI scheduling, chase or offline-route evidence.
struct ScheduledMono final : mmrt::MonoSource
{
    PolySynth synth;
    std::vector<Event> events;
    std::array<float,4096> right {};
    size_t next=0;
    int64_t advanced=0,expectedClock=0,stoppedFrames=0;
    bool contextOk=true;
    ScheduledMono(mmrt::Engine& e,std::vector<Event> schedule):MonoSource(e.monoSourceOwner(),e.sampleRate()),events(std::move(schedule))
    { CHECK(synth.prepare(47,1,e.sampleRate(),flat()),"graph source prepare"); }
    bool renderMono(float* out,int n,const mmrt::MonoSourceContext& c) noexcept override
    {
        contextOk=contextOk&&c.outputSample==expectedClock&&c.sampleRate==preparedSampleRate;
        expectedClock=c.outputSample+n;
        if(!c.playing){stoppedFrames+=n;std::fill_n(out,n,0.0f);return contextOk;}
        bool ok=contextOk;
        for(int i=0;i<n;++i){while(next<events.size()&&events[next].sample<=c.outputSample+i)ok=synth.apply(events[next++])&&ok;ok=synth.renderSamples(out+i,right.data()+i,1)&&ok;}
        advanced+=n;return ok;
    }
};
struct ConstantMono final : mmrt::MonoSource
{
    float value;bool succeeds=true;int calls=0,frames=0;int* destroyed=nullptr;
    ConstantMono(mmrt::Engine& e,float v):MonoSource(e.monoSourceOwner(),e.sampleRate()),value(v){}
    ~ConstantMono() override {if(destroyed)++*destroyed;}
    bool renderMono(float* out,int n,const mmrt::MonoSourceContext&) noexcept override
    {++calls;frames+=n;std::fill_n(out,n,value);return succeeds;}
};
static mmrt::GraphSpec sourceGraph(const std::shared_ptr<mmrt::MonoSource>& source)
{mmrt::GraphSpec g;mmrt::TrackSpec t;t.id="instrument";t.instrument=source;g.tracks.push_back(t);return g;}
static Buffer engineBuffer(mmrt::Engine& e,int frames,int block)
{Buffer b(frames);{Guard guard;for(int at=0;at<frames;at+=block)e.render(b.l.data()+at,b.r.data()+at,std::min(block,frames-at));}return b;}
static void testSynthGraph()
{
    {
        PolySynth once,twice;CHECK(once.prepare(47,1,48000,flat())&&twice.prepare(47,1,48000,flat()),"double advance prepare");
        std::array<float,128>a{},b{},c{},d{};bool ok;
        {Guard g;ok=once.apply(event(0,Kind::NoteOn))&&twice.apply(event(0,Kind::NoteOn));ok=once.renderSamples(a.data(),b.data(),128)&&ok;ok=twice.renderSamples(c.data(),d.data(),128)&&ok;ok=twice.renderSamples(c.data(),d.data(),128)&&ok;}
        CHECK(ok&&std::memcmp(a.data(),c.data(),sizeof(a))!=0,"naive old/current graph passes demonstrably double advance DSP");
    }
    {
        auto normalStorage=std::make_unique<mmrt::Engine>(),enabledStorage=std::make_unique<mmrt::Engine>(true),foreignStorage=std::make_unique<mmrt::Engine>(true);
        auto& normal=*normalStorage;auto& enabled=*enabledStorage;auto& foreign=*foreignStorage;
        auto source=std::make_shared<ConstantMono>(enabled,0.25f);auto graph=sourceGraph(source);mmrt::Controller a(normal),b(enabled),c(foreign);
        CHECK(a.setGraph(graph)=="instrument sources unavailable","default engine refuses source");
        CHECK(c.setGraph(graph)=="foreign instrument source owner","foreign engine refuses mutable source");CHECK(b.setGraph(graph).empty(),"owned graph accepted");
        auto duplicate=graph;duplicate.tracks.push_back(graph.tracks[0]);duplicate.tracks[1].id="duplicate";
        CHECK(b.setGraph(duplicate)=="duplicate instrument source"&&b.trackCount()==1,"duplicate refuses atomically");
        mmrt::OfflineRender offline;mmrt::OfflineSpec spec;spec.length=128;spec.bitDepth=32;
        CHECK(offline.begin(graph,nullptr,spec)=="instrument sources unavailable"&&!offline.active(),"normal offline route refuses mutable live source");
    }
    for(double rate:{44100.0,48000.0,88200.0,96000.0})
    {
        Buffer reference(2048);bool first=true;
        for(int block:{1,64,127,256,512,2048,4096})
        {
            auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;e.setSampleRate(rate);mmrt::Controller ctl(e);
            auto source=std::make_shared<ScheduledMono>(e,std::vector<Event>{event(113,Kind::NoteOn),event(512,Kind::Control,11,80),event(1300,Kind::NoteOff)});
            auto graph=sourceGraph(source);graph.master=0.6f;graph.tracks[0].gain=0.7f;graph.tracks[0].pan=-0.3f;
            CHECK(ctl.setGraph(graph).empty()&&ctl.play().empty()&&ctl.setGraph(graph,777).empty(),"real synth track and unrelated timed graph swap");
            const auto out=engineBuffer(e,2048,block);
            CHECK(source->advanced==2048&&source->contextOk&&e.stats().sourceFailures==0,"source advances once across crossfade with exact context");
            CHECK(std::all_of(out.l.begin(),out.l.begin()+113,[](float v){return v==0;})&&out.l[113]!=0&&out.l[1300]==0,"exact graph113 onset1300 end");
            if(first){reference=out;first=false;}else CHECK(std::memcmp(reference.l.data(),out.l.data(),2048*sizeof(float))==0&&std::memcmp(reference.r.data(),out.r.data(),2048*sizeof(float))==0,"graph bit parity at every block/rate");
            CHECK(ctl.stop().empty(),"stop graph");const auto stopped=engineBuffer(e,64,64);
            CHECK(source->advanced==2048&&source->stoppedFrames==64&&std::all_of(stopped.l.begin(),stopped.l.end(),[](float v){return v==0;}),"stopped context no DSP advance/output");
        }
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto a=std::make_shared<ConstantMono>(e,0.25f),b=std::make_shared<ConstantMono>(e,0.75f);auto graph=sourceGraph(a);
        CHECK(ctl.setGraph(graph).empty()&&ctl.play().empty(),"replacement prepare");engineBuffer(e,128,128);graph.tracks[0].instrument=b;CHECK(ctl.setGraph(graph).empty(),"distinct replacement graph");const auto out=engineBuffer(e,128,128);
        float pl,pr;mmrt::panGains(0,pl,pr);const float w=1.0f/128.0f;
        CHECK(a->frames==256&&b->frames==128,"distinct old/new identities each advance once");CHECK(out.l[0]==(0.75f*pl)*w+(0.25f*pl)*(1-w)&&out.l[127]==0.75f*pl,"distinct cache crossfade boundaries");
        mmrt::ParamUpdate mute;mute.mute=true;CHECK(ctl.setTrack("instrument",mute).empty(),"mute");engineBuffer(e,256,256);const auto muted=engineBuffer(e,64,64);
        CHECK(b->frames==448&&muted.l[0]==0&&muted.r[0]==0,"muted DSP advances once while fader silences");
    }
    {
        auto sourceStorage=std::make_unique<mmrt::Engine>(true),clipStorage=std::make_unique<mmrt::Engine>();auto& withSource=*sourceStorage;auto& withClip=*clipStorage;mmrt::Controller a(withSource),b(withClip);
        auto graph=sourceGraph(std::make_shared<ConstantMono>(withSource,0.5f));graph.master=0.4f;graph.tracks[0].gain=0.6f;graph.tracks[0].pan=0.5f;
        auto clipGraph=graph;clipGraph.tracks[0].instrument.reset();mmrt::Clip clip;clip.source=mmrt::Source::Dc;clip.start=0;clip.length=4096;clip.amp=0.5f;clipGraph.tracks[0].clips.push_back(clip);
        CHECK(a.setGraph(graph).empty()&&b.setGraph(clipGraph).empty(),"source/clip routing prepare");
        mmrt::InsertSpec trackFx,masterFx;trackFx.type=uint8_t(mmdsp::FxType::HighPass);masterFx.type=uint8_t(mmdsp::FxType::LowPass);
        mmdsp::defaultParams(mmdsp::FxType::HighPass,trackFx.p.data());mmdsp::defaultParams(mmdsp::FxType::LowPass,masterFx.p.data());masterFx.p[0]=1500;
        CHECK(a.setInsert("instrument",0,trackFx).empty()&&b.setInsert("instrument",0,trackFx).empty()&&a.setInsert("@master",0,masterFx).empty()&&b.setInsert("@master",0,masterFx).empty(),"same track/master inserts");
        CHECK(a.play().empty()&&b.play().empty(),"source/clip routing play");const auto x=engineBuffer(withSource,2048,127),y=engineBuffer(withClip,2048,127);
        CHECK(std::memcmp(x.l.data(),y.l.data(),2048*sizeof(float))==0&&std::memcmp(x.r.data(),y.r.data(),2048*sizeof(float))==0&&x.l[0]!=0,"source uses exact existing pan/track inserts/fader/master/inserts path");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto source=std::make_shared<ConstantMono>(e,0.5f);auto graph=sourceGraph(source);CHECK(ctl.setGraph(graph).empty()&&ctl.play().empty(),"failure prepare");
        source->succeeds=false;const auto failedOut=engineBuffer(e,64,64);CHECK(failedOut.l[0]==0&&e.stats().sourceFailures==1,"failed source silence/count");
        source->succeeds=true;source->value=std::numeric_limits<float>::quiet_NaN();const auto nanOut=engineBuffer(e,64,64);CHECK(nanOut.l[0]==0&&e.stats().sourceFailures==2,"nonfinite source silence/count");
        source->value=0.5f;e.setSampleRate(44100);const int calls=source->calls;const auto mismatch=engineBuffer(e,64,64);CHECK(source->calls==calls&&mismatch.l[0]==0&&e.stats().sourceFailures==3,"rate mismatch refuses before DSP");
    }
    {
        int destroyed=0;auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);auto source=std::make_shared<ConstantMono>(e,0.1f);source->destroyed=&destroyed;auto graph=sourceGraph(source);
        CHECK(ctl.setGraph(graph).empty()&&ctl.play().empty(),"lifetime prepare");engineBuffer(e,128,128);source.reset();graph.tracks[0].instrument.reset();mmrt::GraphSpec empty;CHECK(ctl.setGraph(empty).empty(),"remove source");
        CHECK(destroyed==0,"outgoing graph pins source");engineBuffer(e,128,128);CHECK(destroyed==0,"no callback destruction");ctl.reclaim();CHECK(destroyed==1,"control-only source reclamation");
    }
    {
        auto storage=std::make_unique<mmrt::Engine>(true);auto& e=*storage;mmrt::Controller ctl(e);mmrt::GraphSpec oldGraph,newGraph;std::vector<std::shared_ptr<ConstantMono>> sources;
        for(int i=0;i<128;++i){auto s=std::make_shared<ConstantMono>(e,0.001f);sources.push_back(s);mmrt::TrackSpec t;t.id=std::to_string(i);t.instrument=s;(i<64?oldGraph:newGraph).tracks.push_back(t);}
        CHECK(ctl.setGraph(oldGraph).empty()&&ctl.play().empty(),"64old sources prepare");engineBuffer(e,128,128);CHECK(ctl.setGraph(newGraph).empty(),"64new sources prepare");engineBuffer(e,128,128);
        CHECK(std::all_of(sources.begin(),sources.begin()+64,[](const auto&s){return s->frames==256;})&&std::all_of(sources.begin()+64,sources.end(),[](const auto&s){return s->frames==128;})&&e.stats().sourceFailures==0,"fixed128 unique old/new source capacity");
    }
    std::puts("PASS dormant graph source ownership once-per-segment crossfade rate/failure/reclamation and block parity (not production service/offline)");
}
