// Real-time core of mm-audio-service (task DAW-B3). Header only, standard C++17, no JUCE: the same code runs in the
// service's audio callback and in the headless test program (test/rt_test.cpp).
//
// Threads
//   control thread (pipe loop): builds graphs, writes parameters, pushes transport/graph commands (Controller).
//   audio thread (device callback, or the control thread itself while no device runs: Engine::driven() == false).
// Real-time rules for everything marked "audio thread" below (checked by review, see ../README.md, and by the
// allocation counter in rt_test): no locks, no allocation, no I/O, no unbounded loops, no waiting. All memory the
// callback touches is preallocated (Engine members) or immutable once published (Graph).
//
// Data flow
//   parameters (gain/pan/mute/solo, master): atomic slots; a newer value simply replaces an older one, so a flood of
//     10,000 changes costs 10,000 atomic stores and the last value wins (this is the "coalesce" queue-full policy).
//   transport + graph swap: a lock-free single-producer/single-consumer ring (4096 commands). They are never dropped:
//     when the ring is full the CONTROL thread waits (never the audio thread) and gives up with an error after a timeout.
//   graph: immutable snapshot built off-thread, published by a Swap command, applied at an exact sample, old graph
//     crossfaded out over kCrossfadeSamples, then freed by the control thread (the audio thread never frees).
// Everything that depends on time is a function of the absolute output sample count, never of the callback size, so the
// mix is identical (bit for bit) for any buffer size.
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <limits>
#include <memory>
#include <optional>
#include <string>
#include <thread>
#include <vector>

#include "ConvIr.h"
#include "Dsp.h"
#include "MeterTap.h"
#include "Pdc.h"
#include "PluginHandoff.h"
#include "SurroundPanner.h"
#include "ObjectRenderer.h"
#if MM_HAS_MXCSR
 #include <emmintrin.h> // _mm_pause (DAW-MC2 level barrier)
#endif

namespace mmrt
{
constexpr int kMaxTracks = 64;
constexpr int kMaxWorkers = 15; // DAW-MC2: graph worker threads besides the audio thread
constexpr int kMaxClipsPerTrack = 256;
constexpr int kMaxSendsPerTrack = 16;
constexpr int kMaxClipsTotal = 2048;
constexpr uint32_t kQueueCapacity = 4096; // power of two
constexpr int kPendingCapacity = 256;
constexpr int kMaxBlock = 4096;
constexpr int kCrossfadeSamples = 128; // graph swap rule: linear crossfade old -> new over exactly this many samples
constexpr int kSlewSamples = 256;      // gain/pan changes glide at 1/256 per sample (no zipper noise, block independent)
constexpr int64_t kMaxSample = (int64_t) 1 << 40;
constexpr int64_t kMaxCountIn = (int64_t) 1 << 27; // how far before timeline 0 the transport/clicks may reach (count-in)
constexpr float kMaxGain = 4.0f;       // +12 dB
constexpr float kMaxTrim = 15.9f;      // +24 dB (MX-1b2 input trim, linear)

enum class Source : uint8_t { Sine, Click, Dc, Audio };

// ---- decoded clip audio (DAW-B7b) ----------------------------------------------------------------------------------
// Stereo float32 at the project rate, streamed in by the control thread (protocol v3) while the audio thread reads it.
// The buffer is allocated once for the announced length and never reallocated or shrunk until the last reference goes away
// (the control thread owns every reference outside a published Graph). The audio thread reads a page only after seeing its
// `ready` flag with acquire; the control thread sets the flag with release after writing the page, so a page is either
// whole or silent. An unloaded, missing, not yet streamed or dropped page plays silence and is counted, never blocks.
constexpr int kPageFrames = 1024; // streaming granularity: chunk offsets are multiples of this
constexpr int64_t kMaxClipBufFrames = (int64_t) 48000 * 3600; // 1 h at 48 kHz = 1.38 GB of floats: per-clip limit
constexpr int64_t kMaxStoreFrames = (int64_t) 48000 * 3600 * 3 / 2; // all loaded clips together (about 2 GiB)

struct ClipBuf
{
    uint32_t handle = 0;
    int64_t capacity = 0; // announced frames
    std::vector<float> data; // interleaved stereo, capacity * 2
    std::unique_ptr<std::atomic<uint8_t>[]> ready;
    int64_t pages = 0;
    std::atomic<int64_t> length { 0 }; // frames playable: capacity until endClip gives the real decoded length
    bool pageReady (int64_t page) const { return ready[(size_t) page].load (std::memory_order_acquire) != 0; }
    ClipBuf() = default;
    ClipBuf (const ClipBuf&) = delete;
    ClipBuf& operator= (const ClipBuf&) = delete;
    // DAW-D10: decoded (possibly protected) audio must not outlive its last reference in freed heap memory.
    // Volatile writes so the compiler cannot drop the zero-fill as a dead store.
    void wipe() noexcept
    {
        volatile float* p = data.data();
        for (size_t i = 0, n = data.size(); i < n; ++i) p[i] = 0.0f;
    }
    ~ClipBuf() { wipe(); }
};

struct Clip
{
    int64_t start = 0;  // timeline sample where the clip begins
    int64_t length = 1; // samples
    Source source = Source::Sine;
    float freq = 440.0f;
    float amp = 0.5f;
    // Source::Audio
    std::shared_ptr<ClipBuf> buf; // null = media missing: the clip is silent
    uint32_t handle = 0;
    int64_t offset = 0;     // first source frame played
    int64_t loopFrames = 0; // > 0: the source region [offset, offset + loopFrames) repeats for the whole clip length
    int64_t fadeIn = 0, fadeOut = 0; // frames
    bool fadeInEqualPower = false, fadeOutEqualPower = false;
    float clipGain = 1.0f;
    // MX-3 clip gain envelope: envCount points (frame inside the clip, linear gain), ascending frames; 0 = none (unity).
    static constexpr int kMaxEnv = 64;
    int envCount = 0;
    int64_t envAt[kMaxEnv] = {};
    float envGain[kMaxEnv] = {};
};

// Envelope rule (shared with src/shared/music/clipEnvelope.ts): linear interpolation of the linear gain between points;
// the first value holds before the first point, the last after the last. `seg` is a cursor that only moves forward while k
// increases (the audio thread calls this per frame without searching from the start); pass 0 at the first frame.
inline float envelopeGain (const Clip& c, int64_t k, int& seg)
{
    if (c.envCount <= 0) return 1.0f;
    if (k <= c.envAt[0]) return c.envGain[0];
    while (seg + 1 < c.envCount && k >= c.envAt[seg + 1]) ++seg;
    if (seg + 1 >= c.envCount) return c.envGain[c.envCount - 1];
    const double a = c.envGain[seg], b = c.envGain[seg + 1];
    return (float) (a + (b - a) * (double) (k - c.envAt[seg]) / (double) (c.envAt[seg + 1] - c.envAt[seg]));
}

// Fade rule (DAW-B7b), k = frame index inside the clip (0 = first), len = clip length:
//   fade in  (k < fadeIn):  w = k / fadeIn                  linear;  sin(w * pi/2)  equal power
//   fade out (j < fadeOut, j = len - 1 - k, 0 at the last frame): w = j / fadeOut  linear;  sin(w * pi/2)  equal power
// The first frame of a fade in and the last frame of a fade out are 0. Both fades multiply.
inline float fadeGain (int64_t k, int64_t len, const Clip& c)
{
    double g = 1.0;
    if (c.fadeIn > 0 && k < c.fadeIn)
    {
        const double w = (double) k / (double) c.fadeIn;
        g *= c.fadeInEqualPower ? std::sin (w * 1.5707963267948966) : w;
    }
    const int64_t j = len - 1 - k;
    if (c.fadeOut > 0 && j < c.fadeOut)
    {
        const double w = (double) j / (double) c.fadeOut;
        g *= c.fadeOutEqualPower ? std::sin (w * 1.5707963267948966) : w;
    }
    return (float) g;
}

// Control thread only. Owns the shared buffers; the Controller resolves graph handles against it.
class ClipStore
{
public:
    // "" or the reason.
    std::string load (uint32_t handle, int64_t frames)
    {
        if (handle < 1) return "bad clip handle";
        if (frames < 1 || frames > kMaxClipBufFrames) return "clip length out of range";
        if (find (handle) != nullptr) return "clip handle already loaded";
        if (totalFrames + frames > kMaxStoreFrames) return "clip memory limit reached";
        auto b = std::make_shared<ClipBuf>();
        b->handle = handle;
        b->capacity = frames;
        b->pages = (frames + kPageFrames - 1) / kPageFrames;
        b->data.assign ((size_t) frames * 2, 0.0f);
        b->ready.reset (new std::atomic<uint8_t>[(size_t) b->pages]);
        for (int64_t i = 0; i < b->pages; ++i) b->ready[(size_t) i].store (0, std::memory_order_relaxed);
        b->length.store (frames, std::memory_order_relaxed);
        totalFrames += frames;
        bufs.push_back (std::move (b));
        return {};
    }

    std::shared_ptr<ClipBuf> find (uint32_t handle) const
    {
        for (auto& b : bufs)
            if (b->handle == handle) return b;
        return nullptr;
    }

    // Stores a chunk. `offset` must be page aligned. A chunk's whole pages become audible at once; a trailing partial page
    // (normally the end of the clip) becomes audible at end(), so only the last chunk of a clip may be a partial page.
    std::string write (uint32_t handle, int64_t offset, int64_t frames, const float* interleaved)
    {
        auto b = find (handle);
        if (! b) return "unknown clip handle";
        if (frames < 1 || offset < 0 || offset + frames > b->capacity) return "chunk outside the clip";
        if (offset % kPageFrames != 0) return "chunk offset is not page aligned";
        std::memcpy (b->data.data() + (size_t) offset * 2, interleaved, sizeof (float) * (size_t) frames * 2);
        const int64_t full = frames / kPageFrames;
        for (int64_t i = 0; i < full; ++i)
            b->ready[(size_t) (offset / kPageFrames + i)].store (1, std::memory_order_release);
        return {};
    }

    // Real decoded length (<= announced). Pages that hold decoded frames become audible, the rest of the buffer stays silent.
    std::string end (uint32_t handle, int64_t frames)
    {
        auto b = find (handle);
        if (! b) return "unknown clip handle";
        if (frames < 0 || frames > b->capacity) return "clip length out of range";
        b->length.store (frames, std::memory_order_release);
        const int64_t pages = (frames + kPageFrames - 1) / kPageFrames;
        for (int64_t i = 0; i < pages; ++i)
            if (! b->pageReady (i)) b->ready[(size_t) i].store (1, std::memory_order_release); // the tail page; a never-streamed gap reads zeros
        return {};
    }

    std::string unload (uint32_t handle)
    {
        for (size_t i = 0; i < bufs.size(); ++i)
            if (bufs[i]->handle == handle)
            {
                totalFrames -= bufs[i]->capacity;
                // Pages go silent at once; the memory lives until the last graph that references it is reclaimed.
                for (int64_t p = 0; p < bufs[i]->pages; ++p) bufs[i]->ready[(size_t) p].store (0, std::memory_order_release);
                bufs.erase (bufs.begin() + (std::ptrdiff_t) i);
                return {};
            }
        return "unknown clip handle";
    }

    // Pages fully inside [offset, offset + frames) go silent; the range can be streamed again.
    std::string drop (uint32_t handle, int64_t offset, int64_t frames)
    {
        auto b = find (handle);
        if (! b) return "unknown clip handle";
        if (frames < 0 || offset < 0 || offset + frames > b->capacity) return "range outside the clip";
        const int64_t first = (offset + kPageFrames - 1) / kPageFrames, last = (offset + frames) / kPageFrames; // [first, last)
        for (int64_t p = first; p < last; ++p) b->ready[(size_t) p].store (0, std::memory_order_release);
        return {};
    }

    size_t count() const { return bufs.size(); }
    int64_t frames() const { return totalFrames; }

private:
    std::vector<std::shared_ptr<ClipBuf>> bufs;
    int64_t totalFrames = 0;
};

// Dormant opt-in boundary: DSP implementations stay outside this JUCE-free core.
// Construct/bind on control thread; one Engine owns all mutable source calls.
// Tokens are lifetime bookkeeping, never project/security authorization.
struct MonoSourceContext
{
    int64_t outputSample = 0, timelineSample = 0;
    double sampleRate = 48000.0;
    bool playing = false;
};
class MonoSource
{
public:
    MonoSource (uint64_t owner, double preparedRate) : ownerToken (owner), preparedSampleRate (preparedRate) {}
    virtual ~MonoSource() = default; // control-side graph reclamation only
    MonoSource (const MonoSource&) = delete;
    MonoSource& operator= (const MonoSource&) = delete;
    const uint64_t ownerToken;
    const double preparedSampleRate;
    // Must fill every sample, never wait/allocate/deallocate/I/O. Failure silences
    // this source's whole segment. Host owns seek/stop/panic semantics explicitly.
    virtual bool renderMono (float* output, int frames, const MonoSourceContext&) noexcept = 0;
    // DAW-E3b: a hosted plugin instrument renders stereo (never folded to mono: no channel is dropped). A source that returns
    // true from stereo() is rendered through renderStereo() instead of renderMono(); the track then mixes it like an audio
    // clip (balance pan). Same rules: fill every sample, no wait/allocation/I/O. Built-in sources stay mono (default).
    virtual bool stereo() const noexcept { return false; }
    virtual bool renderStereo (float* left, float* right, int frames, const MonoSourceContext&) noexcept { (void) left; (void) right; (void) frames; return false; }
    // DAW-G2: sources that share one producer (a multi-output hosted instrument and the taps of its extra output buses, each
    // on its own track) return true. They are always rendered serially before the mix (never deferred to a parallel node),
    // so the producer runs once per block whatever track asks first and every bus covers the same samples.
    virtual bool linked() const noexcept { return false; }
};

// DAW-CARRY-2b: a send tap to a later track of the same graph (index into Graph::tracks, always greater than the sender's).
struct SendTap
{
    int to = -1;
    float level = 1.0f; // linear
    bool post = false;  // post-fader: follows the track fader and the folder gain
    int32_t delay = 0;  // DAW-E6 PDC: compensating delay of this edge (samples, from Pdc.h)
};

// ---- EP-2 audio follower (design: planning/reports/R12b-EP2-modulation-follower-engine.md) ----
// A follower edge reads an EARLIER track's post-fader block and moves this track's volume or pan. The source's level is taken
// as the peak of 32-sample cells on the source's CONTENT timeline (playhead - autoPost, floor division), so the grid never
// depends on block boundaries; each finished cell updates a one-pole attack/release envelope and writes its mapped value
// u = clamp((dBFS + 60) / 60, 0, 1) into a tagged ring as E[k + 1]. The target reads E[floor(c / 32)] at its own content
// sample c: only source samples before c are used (at most 32 samples of control latency), and block sizes 64/128/333/480
// give identical output.
constexpr int kFollowGrid = 32;
constexpr int kMaxFollowPerTrack = 8;
constexpr int kMaxFollowTotal = 64;
constexpr int kFollowRing = (mmpdc::kMaxPdc + kMaxBlock) / kFollowGrid + 4; // covers the largest PDC distance plus a block
inline int64_t floorDiv (int64_t a, int64_t b) noexcept { const int64_t q = a / b; return (a % b != 0 && ((a < 0) != (b < 0))) ? q - 1 : q; }

// Mutable state of one follower edge. Written only by the thread that runs detection for this edge (audio thread or the
// worker rendering the target node; exactly one per block), read by the same node. Allocated by Controller::setGraph.
struct alignas (64) FollowState
{
    double env = 0.0;                         // linear peak envelope
    float acc = 0.0f;                         // peak of the cell in progress
    float last = 0.0f;                        // last value written (a lookup whose cell is not in the ring uses it)
    int64_t next = INT64_MIN;                 // source content sample expected next; another value = a jump
    uint32_t epoch = 0;                       // Engine::followEpoch it belongs to (play from stop / locate reset the envelope)
    int64_t cellK[kFollowRing];
    float cellU[kFollowRing];
    void put (int64_t k, float u) noexcept
    {
        const size_t i = (size_t) (k - floorDiv (k, kFollowRing) * kFollowRing);
        cellK[i] = k;
        cellU[i] = u;
        last = u;
    }
    float get (int64_t k) const noexcept
    {
        const size_t i = (size_t) (k - floorDiv (k, kFollowRing) * kFollowRing);
        return cellK[i] == k ? cellU[i] : last;
    }
};
// Envelope (linear) -> follower output 0..1: -60..0 dBFS.
inline float followUnipolar (double env) noexcept
{
    if (! (env > 1.0e-3)) return 0.0f;
    const double u = (20.0 * std::log10 (env) + 60.0) / 60.0;
    return (float) std::min (1.0, u);
}

struct Track
{
    int slot = -1;
    std::vector<Clip> clips; // sorted by start
    std::shared_ptr<MonoSource> instrument; // copied/released only on control thread
    // Routing (DAW-CARRY-2b). outTo: -1 = master, >= 0 = a later track (bus / aux return), -2 = no output (folder).
    int outTo = -1;
    bool invert = false;   // polarity
    bool hasInput = false; // another track feeds this one (bus / aux return)
    bool routed = false;   // any of the above or sends or folderGain != 1: takes the routed path (plain graphs stay bit-exact)
    float folderGain = 1.0f; // product of the folder ancestors' gains, fixed for the life of the graph
    mmsurround::Pan surroundPan; // R12b base panner settings (sanitised); used only when Graph::masterFormat != 0
    // IMM-objects (protocol 45): the objects this track feeds, as finished matrices (control side, Controller::setGraph; immutable
    // with the graph, the audio thread only reads them). A track with objects reaches the wide master ONLY through them (its own
    // surroundPan term is skipped, so the signal is never doubled). Empty = the track behaves exactly as before.
    struct ObjectTerm { int dests = 0; double gains[mmsurround::kMaxGains] {}; };
    std::vector<ObjectTerm> objects;
    std::vector<SendTap> sends;
    // DAW-MC2 pull list (control side, Controller::setGraph): every send/output that feeds THIS track, in the exact order the serial
    // push path adds them (sender ascending; per sender pre sends, post sends, main output), so a pulled bus sums bit-identically.
    struct InEdge { int from = -1; uint8_t kind = 0; float level = 1.0f; int32_t delay = 0; }; // kind 0 pre send, 1 post send, 2 main output
    std::vector<InEdge> inputs;
    // DAW-E6 plugin delay compensation (control side, Controller::setGraph + mmpdc::plan). All zero / null = no PDC on this
    // track (plain paths unchanged). A delay > 0 always comes with its ring. Rings are owned per track id by the Controller
    // and shared by consecutive graphs, so a graph swap keeps the delayed history (no gap); only the current graph with
    // inserts writes them (the dry outgoing graph of a crossfade never does).
    int32_t srcDelay = 0;  // own sources, when the track also has a bus input
    int32_t outDelay = 0;  // main output (bus or master)
    // DAW-E7c: content-aligned automation. Lanes before the inserts (pan, plugin dry/wet at the insert input) are evaluated at
    // playhead - autoPre (the PDC arrival of the track's content), the fader at playhead - autoPost (arrival + own latency).
    int32_t autoPre = 0, autoPost = 0;
    std::shared_ptr<mmpdc::DelayRing> ringSrc, ringPre, ringPost;
    // Sidechain key edges (protocol 31, control side Controller::setGraph). keyIn: the keys THIS track's chain reads; `from` is an
    // earlier track (always on the routed path, so its postL/R and ringPost exist), `pos` the chain position, `delay` the PDC
    // delay of the source's post-fader signal (samples, from mmpdc::plan), l/r the edge's key buffer (kMaxBlock frames each,
    // owned by the Graph). Never in `inputs` (no bus sum, no hasInput); only the schedule level counts them.
    // keyOut (serial path): the (keyed track, keyIn index) pairs this source fills after it rendered.
    struct KeyEdge { int from = -1; int pos = 0; int32_t delay = 0; float* l = nullptr; float* r = nullptr; };
    struct KeyOut { int to = -1; int edge = -1; };
    std::vector<KeyEdge> keyIn;
    std::vector<KeyOut> keyOut;
    // EP-2 audio followers (control side, Controller::setGraph). followIn: edges that move THIS track's volume (prop 0), pan
    // (1), a built-in insert's dry/wet (2) or parameter (3); `from` is an earlier track (routed path: its postL/R exist).
    // a / r: one-pole coefficients per 32-sample cell (0 = instant). depth -1..1, curve 0 linear / 1 exp (x^2) / 2 log
    // (sqrt x), lo..hi: normalised clamp range. Insert targets: `pos` = chain position, `param` = parameter index (prop 3),
    // nmin..nmax the parameter's range in its own unit, `logScale` = normalised log(v / nmin) / log(nmax / nmin) (nmin > 0).
    // `st` points into Graph::followMem. followOut (serial path): the (target, followIn index) pairs this source detects for;
    // target -1 = Graph::masterFollow.
    struct FollowEdge
    {
        int from = -1; uint8_t prop = 0; double a = 0.0, r = 0.0; bool bipolar = false; float depth = 0.0f; uint8_t curve = 0; float lo = 0.0f, hi = 1.0f;
        int pos = 0, param = 0; float nmin = 0.0f, nmax = 1.0f; bool logScale = false;
        FollowState* st = nullptr;
        bool sameTarget (const FollowEdge& o) const noexcept { return prop == o.prop && (prop < 2 || (pos == o.pos && (prop == 2 || param == o.param))); }
    };
    std::vector<FollowEdge> followIn;
    std::vector<KeyOut> followOut;
};

// Immutable once handed to the engine.
// MU-7b metronome click: level 0 accent, 1 beat, 2 subdivision. `sample` is a timeline sample; the list is sorted.
struct ClickEvt { int64_t sample = 0; uint8_t level = 1; };
constexpr double kClickSeconds = 0.025;
constexpr size_t kMaxClickEvents = 100000;

struct Graph
{
    uint32_t gen = 0;
    std::vector<ClickEvt> clicks; // immutable with the graph
    float clickGain = 0.5f;
    std::vector<mmdsp::TempoSeg> tempo; // tempo map (timeline samples, BPM) for synced inserts; immutable with the graph
    uint8_t panLaw = 1; // MX-4: index into the pan law table (see panGains); immutable with the graph, so live and offline agree
    uint8_t masterFormat = 0; // R12b: mmsurround::Format of the mix into the master; 0 = stereo (the surround code never runs)
    std::vector<Track> tracks;
    std::atomic<bool> applied { false }; // set by the audio thread after the graph became current
    // DAW-MC2 topological levels (control side): the tracks of level l are mcOrder[mcLevelStart[l] .. mcLevelStart[l + 1]).
    // A track's level is 1 + the highest level of the tracks that feed it, so every level only reads finished earlier levels.
    std::vector<uint8_t> mcOrder, mcLevelStart;
    int mcWidest = 0; // tracks in the widest level; < 2 = nothing to run in parallel
    int32_t pdcTotal = 0;     // DAW-E6: compensated plugin latency of the whole graph at the master (samples)
    bool pdcLimited = false;  // DAW-E6: some compensating delay was clamped to mmpdc::kMaxPdc
    // Sidechain key buffers of every Track::keyIn edge (2 x kMaxBlock floats per edge), allocated by setGraph; null = no key.
    std::unique_ptr<float[]> keyMem;
    // Follower state of every Track::followIn and masterFollow edge, allocated by setGraph; null = no follower.
    std::unique_ptr<FollowState[]> followMem;
    // Followers on the master (volume prop 0, master insert dry/wet 2 / parameter 3); `from` = any track. Control side.
    std::vector<Track::FollowEdge> masterFollow;
    int mcLevels() const { return mcLevelStart.empty() ? 0 : (int) mcLevelStart.size() - 1; }
};

// DAW-MC2: control thread. Fills Track::inputs and the level schedule of a graph whose routing targets are all LATER tracks.
inline void buildSchedule (Graph& g)
{
    const int n = (int) g.tracks.size();
    for (auto& t : g.tracks) t.inputs.clear();
    for (int i = 0; i < n; ++i)
    {
        const auto& t = g.tracks[(size_t) i];
        if (! t.routed) continue;
        for (auto& sd : t.sends) if (! sd.post && sd.to > i && sd.to < n) g.tracks[(size_t) sd.to].inputs.push_back ({ i, 0, sd.level, sd.delay });
        for (auto& sd : t.sends) if (sd.post && sd.to > i && sd.to < n) g.tracks[(size_t) sd.to].inputs.push_back ({ i, 1, sd.level, sd.delay });
        if (t.outTo > i && t.outTo < n) g.tracks[(size_t) t.outTo].inputs.push_back ({ i, 2, 1.0f, t.outDelay });
    }
    std::vector<int> level ((size_t) n, 0);
    int maxLevel = -1;
    for (int i = 0; i < n; ++i)
    {
        for (auto& e : g.tracks[(size_t) i].inputs) level[(size_t) i] = std::max (level[(size_t) i], level[(size_t) e.from] + 1);
        // A keyed track reads its source's finished post-fader block: one level later than the source.
        for (auto& k : g.tracks[(size_t) i].keyIn)
            if (k.from >= 0 && k.from < i) level[(size_t) i] = std::max (level[(size_t) i], level[(size_t) k.from] + 1);
        for (auto& f : g.tracks[(size_t) i].followIn) // a follower target reads its source's finished block, like a key
            if (f.from >= 0 && f.from < i) level[(size_t) i] = std::max (level[(size_t) i], level[(size_t) f.from] + 1);
        maxLevel = std::max (maxLevel, level[(size_t) i]);
    }
    g.mcOrder.clear();
    g.mcLevelStart.clear();
    g.mcWidest = 0;
    for (int l = 0; l <= maxLevel; ++l)
    {
        g.mcLevelStart.push_back ((uint8_t) g.mcOrder.size());
        for (int i = 0; i < n; ++i) if (level[(size_t) i] == l) g.mcOrder.push_back ((uint8_t) i);
        g.mcWidest = std::max (g.mcWidest, (int) g.mcOrder.size() - (int) g.mcLevelStart.back());
    }
    if (maxLevel >= 0) g.mcLevelStart.push_back ((uint8_t) g.mcOrder.size());
}

// DAW-MC2: the engine's view of a worker pool (GraphWorkers.h implements it; this header stays free of <windows.h>).
// wake() is called by the audio thread once per parallel run: it must never block (it posts an event / semaphore).
struct WorkerHost
{
    virtual ~WorkerHost() = default;
    virtual int count() const noexcept = 0;
    virtual void wake() noexcept = 0;
};

// DAW-MC2 parallel-render statistics (relaxed atomics, any thread may read).
struct McStats
{
    uint64_t runs = 0, nodesAudio = 0, nodesWorkers = 0, joinNs = 0, worstJoinNs = 0;
    int workers = 0;
};

struct ParamSlot
{
    std::atomic<float> gain { 1.0f }, pan { 0.0f }, trim { 1.0f }; // trim: linear input gain before the inserts (MX-1b2)
    std::atomic<bool> mute { false }, solo { false };
    std::atomic<uint8_t> tapMode { 0 }; // MX-2i cp1c: solo bus tap of this track, 0 none / 1 AFL (post-fader) / 2 PFL (pre-fader)
    std::atomic<bool> snap { true }; // new tenant: the smoothed state jumps to the target instead of gliding
    // R12b-resampling-b record tap (control thread writes, audio thread reads once per block):
    //   recTap      copy this slot's post-fader output into its record tap buffer (Engine::recTapL/R) every block
    //   recSilence  leave the slot out of the mix (like mute, gain glides to 0) while a master print records onto it
    std::atomic<bool> recTap { false }, recSilence { false };
    // MX-1 cp1 meters: one record per block (post-fader peak, sum of squares, frames) in a single-producer single-consumer ring.
    // The audio thread only writes a record and advances `mHead`; the control thread drains the ring, so a reading is always the
    // exact aggregate of whole blocks (no torn sums/frames, no lost peak). If the control thread stalls for the whole ring the
    // newest record is dropped and counted in `meterDrops`.
    static constexpr uint32_t kMeterRing = 256; // blocks per track (power of two)
    // pl/pr/sl/sr: post-fader peak (linear) and sum of squares; ppl/ppr/psl/psr: the same taken just before the fader (pre-fader,
    // so it stays live while muted or at -inf).
    struct MeterRec { float pl, pr; double sl, sr; float ppl, ppr; double psl, psr; uint32_t frames; };
    std::unique_ptr<MeterRec[]> mRing { new MeterRec[kMeterRing]() }; // allocated at construction, never on the audio thread
    std::atomic<uint32_t> mHead { 0 }, mTail { 0 };
    std::atomic<uint64_t> meterDrops { 0 };
};

// What one block of one track contributed after its fader (accumulated locally, published once per block).
struct MeterAcc
{
    float pl = 0.0f, pr = 0.0f;
    double sl = 0.0, sr = 0.0;
    void add (double l, double r)
    {
        const float al = (float) std::fabs (l), ar = (float) std::fabs (r);
        if (al > pl) pl = al;
        if (ar > pr) pr = ar;
        sl += l * l;
        sr += r * r;
    }
    // Pre-fader tap: the signal the fader multiplies (after trim, pan, polarity and inserts). Audio thread, no allocation.
    float ppl = 0.0f, ppr = 0.0f;
    double psl = 0.0, psr = 0.0;
    void addPre (double l, double r)
    {
        const float al = (float) std::fabs (l), ar = (float) std::fabs (r);
        if (al > ppl) ppl = al;
        if (ar > ppr) ppr = ar;
        psl += l * l;
        psr += r * r;
    }
};

struct MeterReading
{
    float peakL = 0.0f, peakR = 0.0f;
    double rmsL = 0.0, rmsR = 0.0;
    float prePeakL = 0.0f, prePeakR = 0.0f; // pre-fader, linear
    double preRmsL = 0.0, preRmsR = 0.0;
    uint64_t frames = 0;
};

// ---- DAW-E7c automation snapshot (design docs/spec/2026-11-12-automation-native-apply.md) ----
// Control side: the validated, track-id keyed snapshot (src/shared/music/automationSnapshot.ts rules). The audio side gets an
// immutable Automation resolved to engine nodes; it only interpolates linearly or holds (snapshotValueAt semantics, double).
constexpr int kMaxAutoLanes = 256;
constexpr uint32_t kMaxAutoPoints = 65536;
constexpr size_t kMaxAutoTotal = 262144;
constexpr int kAutoPositions = 4; // hosted effect insert positions per chain (Engine::kMaxPluginSlots)
// InsertMix / InsertParam (3589g): a built-in chain position's dry/wet (0..1) and one of its parameters (index into the type's
// table, value in the parameter's own unit; the control side maps the lane's 0..1 through the shared range).
// Surround* (R12b, protocol 36): a track's surround panner parameter as a lane value 0..1 (mmsurround::fromNorm maps it; the
// order matches fromNorm's param index: azimuth, elevation, spread, width, lfe). Master lanes of these kinds are ignored.
enum class AutoKind : uint8_t { Volume, Pan, PluginMix, PluginParam, InsertMix, InsertParam,
                                SurroundAzimuth, SurroundElevation, SurroundSpread, SurroundWidth, SurroundLfe };
constexpr int kSurroundLanes = 5;
inline int surroundParamOf (AutoKind k) { return k >= AutoKind::SurroundAzimuth && k <= AutoKind::SurroundLfe ? (int) k - (int) AutoKind::SurroundAzimuth : -1; }
constexpr double kInsertParamBound = 1.0e6;   // magnitude bound of an InsertParam value (the chain's own sanity bound)
constexpr int kMaxInsertParamLanes = 16;      // automated parameters per built-in position; more are `ignored`
constexpr int64_t kInsertAutoGrid = 64;       // built-in parameters change on this content-sample grid (block-size independent)
inline bool isPluginKind (AutoKind k) { return k == AutoKind::PluginMix || k == AutoKind::PluginParam; }
inline bool isInsertKind (AutoKind k) { return k == AutoKind::InsertMix || k == AutoKind::InsertParam; }

struct AutomationSpec
{
    struct Lane
    {
        std::string track; // graph track id or "@master"
        AutoKind kind = AutoKind::Volume;
        int pos = -1;       // plugin insert position (PluginMix / PluginParam) or built-in position (InsertMix / InsertParam), else -1
        uint32_t param = 0; // PluginParam: the plugin's stable parameter id; InsertParam: the parameter index (0..kParams-1)
        std::vector<int64_t> at;
        std::vector<double> v;
        std::vector<uint8_t> hold;
    };
    uint64_t gen = 0;
    std::vector<Lane> lanes;
};

inline void autoRange (AutoKind k, double& lo, double& hi)
{
    if (k == AutoKind::Volume) { lo = -60.0; hi = 24.0; }
    else if (k == AutoKind::Pan) { lo = -1.0; hi = 1.0; }
    else if (k == AutoKind::InsertParam) { lo = -kInsertParamBound; hi = kInsertParamBound; }
    else { lo = 0.0; hi = 1.0; }
}

// Whole-snapshot check (the same rules as snapshotProblem + wireLanesProblem in TS). "" = valid.
inline std::string automationProblem (const AutomationSpec& s)
{
    if (s.lanes.size() > (size_t) kMaxAutoLanes) return "lanes are missing or too many";
    size_t total = 0;
    for (size_t i = 0; i < s.lanes.size(); ++i)
    {
        const auto& l = s.lanes[i];
        if (l.track.empty() || l.track.size() > 64) return "lane track is invalid";
        const bool plugin = isPluginKind (l.kind), insert = isInsertKind (l.kind);
        if ((plugin || insert) != (l.pos >= 0) || l.pos >= (insert ? mmdsp::kMaxInserts : kAutoPositions)) return "lane position is invalid";
        if (l.kind == AutoKind::InsertParam ? l.param >= (uint32_t) mmdsp::kParams : (l.kind != AutoKind::PluginParam && l.param != 0)) return "lane param is invalid";
        const size_t n = l.at.size();
        if (n == 0 || n > kMaxAutoPoints || l.v.size() != n || l.hold.size() != n) return "lane points are invalid";
        total += n;
        if (total > kMaxAutoTotal) return "too many points";
        double lo = 0, hi = 0;
        autoRange (l.kind, lo, hi);
        for (size_t k = 0; k < n; ++k)
        {
            if (l.at[k] < 0 || l.at[k] > (int64_t) 9007199254740991LL || (k > 0 && l.at[k] <= l.at[k - 1])) return "point samples must be whole and increasing";
            if (! (l.v[k] >= lo && l.v[k] <= hi)) return "point value is out of range";
            if (l.hold[k] > 1) return "point hold flag is invalid";
        }
        for (size_t j = 0; j < i; ++j)
            if (s.lanes[j].track == l.track && s.lanes[j].kind == l.kind && s.lanes[j].pos == l.pos && s.lanes[j].param == l.param) return "duplicate lane";
    }
    return {};
}

// Search hint of one lane, one cache line each (lanes of parallel nodes never share a line).
struct alignas (64) AutoCursor { uint32_t i = 0; };

// Built on the control thread, immutable once published (except the cursors, which only the node owning the lane touches).
struct Automation
{
    uint32_t serial = 0; // engine identity (reclaim); the snapshot gen is only the stale check
    uint64_t gen = 0;
    struct Lane { uint32_t first = 0, count = 0; };
    std::vector<Lane> lanes;
    std::vector<int64_t> at;
    std::vector<double> v;
    std::vector<uint8_t> hold;
    std::array<int16_t, kMaxTracks + 1> vol {}, pan {};                        // lane index per node, -1 = none
    std::array<std::array<int16_t, kAutoPositions>, kMaxTracks + 1> mix {};   // lane index per node and insert position
    // DAW-E7c2: plugin parameter lanes per node and insert position (up to mmph::kMaxParamLanes, more are `ignored`)
    struct ParamLane { int16_t lane = -1; uint32_t id = 0; };
    std::array<std::array<std::array<ParamLane, mmph::kMaxParamLanes>, kAutoPositions>, kMaxTracks + 1> prm {};
    std::array<std::array<uint8_t, kAutoPositions>, kMaxTracks + 1> prmCount {};
    // 3589g: built-in chain lanes per node and position: dry/wet lane index (-1 none) and up to kMaxInsertParamLanes parameter
    // lanes (lane index + parameter index); insAny[node] = the node has at least one of them.
    std::array<std::array<int16_t, mmdsp::kMaxInserts>, kMaxTracks + 1> imix {};
    struct InsLane { int16_t lane = -1; uint8_t idx = 0; };
    std::array<std::array<std::array<InsLane, kMaxInsertParamLanes>, mmdsp::kMaxInserts>, kMaxTracks + 1> iprm {};
    std::array<std::array<uint8_t, mmdsp::kMaxInserts>, kMaxTracks + 1> iprmCount {};
    std::array<uint8_t, kMaxTracks + 1> insAny {};
    // R12b: surround panner lanes per track (lane index per surroundParamOf, -1 none); read once per segment in surroundPanAt.
    std::array<std::array<int16_t, kSurroundLanes>, kMaxTracks> sur {};
    std::unique_ptr<AutoCursor[]> cursor;
    std::atomic<bool> applied { false };
    int applies = 0, ignored = 0;

    // Value of lane `l` at timeline sample `s`: before the first / after the last point the end value holds; a hold point keeps
    // its value until the next point; otherwise linear in double, exactly snapshotValueAt. No allocation, no waiting.
    double value (int l, int64_t s) noexcept
    {
        const Lane& ln = lanes[(size_t) l];
        const int64_t* A = at.data() + ln.first;
        const double* V = v.data() + ln.first;
        const uint32_t n = ln.count;
        if (s <= A[0]) return V[0];
        if (s >= A[n - 1]) return V[n - 1];
        uint32_t lo = cursor[(size_t) l].i;
        bool search = lo >= n - 1 || A[lo] > s;
        for (int step = 0; ! search && A[lo + 1] <= s; ++step)
        {
            if (step == 8) { search = true; break; }
            ++lo;
        }
        if (search)
        {
            lo = 0;
            uint32_t hi = n - 1;
            while (hi - lo > 1)
            {
                const uint32_t mid = (lo + hi) >> 1;
                if (A[mid] <= s) lo = mid;
                else hi = mid;
            }
        }
        cursor[(size_t) l].i = lo;
        const double v0 = V[lo];
        if (hold[(size_t) ln.first + lo] != 0) return v0;
        return v0 + (V[lo + 1] - v0) * ((double) (s - A[lo]) / (double) (A[lo + 1] - A[lo]));
    }
};

enum class CmdType : uint8_t { Play, Stop, Locate, Loop, Swap, Automation };

struct Command
{
    CmdType type = CmdType::Play;
    bool flag = false;     // Loop: enabled. Swap: cut (no crossfade from the outgoing graph; DAW-E6-2, before any output)
    int64_t at = -1;       // output sample at which to apply; < 0 = at the start of the next block
    int64_t a = 0, b = 0;  // Locate: a = position. Loop: a = start, b = end
    Graph* graph = nullptr;
    Automation* automation = nullptr; // Swap: the lanes resolved for this graph (DAW-E7c); Automation: the new lanes
};

struct Stats
{
    uint64_t blocks = 0, lateCommands = 0, overruns = 0, swaps = 0;
    uint64_t missingFrames = 0; // clip frames that played as silence because their audio was not (or no longer) there
    uint64_t nodeFaults = 0, outputFaults = 0; // MX-0 cp5: nodes muted for bad output / blocks whose output had to be sanitised
    uint64_t sourceFailures = 0; // dormant source failure/rate/nonfinite segments, not a service protocol field
    double cpuAvg = 0.0;  // busy time / available time since the previous stats() call
    double cpuPeak = 0.0; // worst single callback since the previous stats() call
    int64_t clock = 0, playhead = 0;
    bool playing = false;
    uint32_t graphGen = 0;
};

// Position report from the audio thread to the control thread (ARCH-1). A single-writer seqlock: the writer (the device callback or
// the null-device thread) stores the playhead, the host time of that moment and the playing flag as ONE consistent triple with
// plain atomic stores, never waiting for anything; the reader (control thread) retries if it caught a write in progress and gives
// up (returns false) after a few tries rather than ever blocking the writer.
class ClockSnap
{
public:
    void publish (int64_t playhead, int64_t hostNs, bool playing) noexcept
    {
        const uint32_t s = seq.load (std::memory_order_relaxed);
        seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        pos.store (playhead, std::memory_order_relaxed);
        ns.store (hostNs, std::memory_order_relaxed);
        play.store (playing, std::memory_order_relaxed);
        seq.store (s + 2, std::memory_order_release);
    }

    // false = nothing published yet, or the writer was busy on every try.
    bool read (int64_t& playhead, int64_t& hostNs, bool& playing) const noexcept
    {
        for (int tries = 0; tries < 64; ++tries)
        {
            const uint32_t s1 = seq.load (std::memory_order_acquire);
            if ((s1 & 1u) != 0) continue;
            playhead = pos.load (std::memory_order_relaxed);
            hostNs = ns.load (std::memory_order_relaxed);
            playing = play.load (std::memory_order_relaxed);
            std::atomic_thread_fence (std::memory_order_acquire);
            if (seq.load (std::memory_order_relaxed) == s1) return s1 != 0;
        }
        return false;
    }

private:
    std::atomic<uint32_t> seq { 0 };
    std::atomic<int64_t> pos { 0 }, ns { 0 };
    std::atomic<bool> play { false };
};

// NATIVE-rt-thread-priority-and-stall-fix: the worst blocks since the last reset, so a remaining deadline miss can be attributed.
// Phase = where the block's time went: Drain (command drain + apply), Swap (a graph swap applied, or the crossfade mix of two
// graphs), Render (graph mix), Output (master chain + output stage), Schedule (the block STARTED late: the gap since the previous
// block's start exceeded one period, i.e. the thread was not run in time). Score = (busy + late) / budget; > 1 means the block
// finished after its deadline.
enum class StallPhase : uint8_t { Drain = 0, Swap = 1, Render = 2, Output = 3, Schedule = 4 };
inline const char* stallPhaseName (StallPhase p) noexcept
{
    switch (p)
    {
        case StallPhase::Drain: return "command drain";
        case StallPhase::Swap: return "graph swap";
        case StallPhase::Render: return "render";
        case StallPhase::Output: return "output";
        default: return "schedule (late start)";
    }
}
struct StallRecord
{
    int64_t clock = 0;       // output sample at the start of the block
    int64_t hostNs = 0;      // steady clock (ns) at the start of the block
    int64_t lateNs = 0;      // start-to-start gap minus the previous block's period (> 0 = started late)
    uint64_t busyNs = 0, drainNs = 0, swapNs = 0, mixNs = 0, outNs = 0; // busyNs = whole render() call
    uint32_t budgetNs = 0, frames = 0;
    float score = 0.0f;
    uint8_t phase = 0;       // StallPhase
    uint8_t pad[3] {};
};
static_assert (sizeof (StallRecord) % 8 == 0, "StallRecord is published as 64-bit words");

// MX-4 project pan law (index: 0 = 0 dB, 1 = -3 dB, 2 = -4.5 dB, 3 = -6 dB; 1 is the default and the pre-MX-4 behaviour,
// bit-exact). With u = (pan + 1) / 2: -3 dB constant power cos/sin (centre 0.7071); -6 dB linear (1-u, u; centre 0.5);
// -4.5 dB the geometric mean of those two; 0 dB constant power scaled by sqrt(2) (centre 1, hard sides +3 dB).
constexpr uint8_t kPanLawDefault = 1;
constexpr uint8_t kPanLawCount = 4;
inline void panGains (float pan, float& l, float& r, uint8_t law = kPanLawDefault)
{
    const double u = ((double) pan + 1.0) * 0.5;
    const double a = u * 1.5707963267948966; // pi/2: constant power, centre = 0.7071 each
    double gl = std::cos (a), gr = std::sin (a);
    if (law == 0) { gl *= 1.4142135623730951; gr *= 1.4142135623730951; }
    else if (law == 2) { gl = std::sqrt (gl * (1.0 - u)); gr = std::sqrt (gr * u); }
    else if (law == 3) { gl = 1.0 - u; gr = u; }
    l = (float) gl;
    r = (float) gr;
}

class Engine
{
public:
    explicit Engine (bool enableMonoSources = false)
    {
        if (enableMonoSources)
        {
            sourceOwner = nextSourceOwner.fetch_add (1, std::memory_order_relaxed);
            sourceScratch.assign ((size_t) kMaxTracks * 2 * kMaxBlock, 0.0f);
            sourceScratchR.assign ((size_t) kMaxTracks * 2 * kMaxBlock, 0.0f); // DAW-E3b: right channel of stereo sources
        }
        scratchMono.assign (kMaxBlock, 0.0f);
        scratchL.assign (kMaxBlock, 0.0);
        scratchR.assign (kMaxBlock, 0.0);
        accL.assign (kMaxBlock, 0.0);
        accR.assign (kMaxBlock, 0.0);
        accW.assign ((size_t) mmsurround::kMaxCh * kMaxBlock, 0.0); // R12b wide master (planar, one row per speaker)
        scratchSL.assign (kMaxBlock, 0.0f);
        scratchSR.assign (kMaxBlock, 0.0f);
        scratchTL.assign (kMaxBlock, 0.0f);
        scratchTR.assign (kMaxBlock, 0.0f);
        scratchPL.assign (kMaxBlock, 0.0f);
        scratchPR.assign (kMaxBlock, 0.0f);
        scratchDL.assign (kMaxBlock, 0.0);
        scratchDR.assign (kMaxBlock, 0.0);
        soloAccL.assign (kMaxBlock, 0.0); soloAccR.assign (kMaxBlock, 0.0); // MX-2i cp1c solo bus tap
        soloOutL.assign (kMaxBlock, 0.0f); soloOutR.assign (kMaxBlock, 0.0f);
        busIn.assign ((size_t) kMaxTracks * 2 * kMaxBlock, 0.0);
        autoMixBuf.assign ((size_t) (kMaxWorkers + 1) * kAutoPositions * kMaxBlock, 0.0f); // DAW-E7c per-sample dry/wet curves
        autoPrmBuf.assign ((size_t) (kMaxWorkers + 1) * mmph::maxParamsFor (kMaxBlock), mmph::ParamEvt {}); // DAW-E7c2 changes
        chains.reset (new mmdsp::Chain[(size_t) kMaxTracks + 1]);
        for (int i = 0; i <= kMaxTracks; ++i) chains[(size_t) i].hw = &hwIo; // hardware inserts (R12b-hardware-inserts)
        for (auto& s : state) s = SlotState {};
        if (auto f = poolFactory.load (std::memory_order_acquire)) setWorkerHost (f (*this));
    }
    // DAW-MC2: when set (control thread), every Engine constructed afterwards installs the pool this returns (tests run every
    // fixture at several worker counts with it; nullptr = engines start single-threaded, as the service's do).
    using PoolFactory = std::unique_ptr<WorkerHost> (*) (Engine&);
    inline static std::atomic<PoolFactory> poolFactory { nullptr };
    // DAW-MC2: the worker threads call back into this engine, so the pool is joined before any member goes away.
    ~Engine() { workerHost = nullptr; workerOwner.reset(); freeConvolvers(); }

    // ---------- control thread ----------
    uint64_t monoSourceOwner() const noexcept { return sourceOwner; } // 0 means unsupported; immutable after construction
    ParamSlot& slot (int i) { return slots[(size_t) i]; }
    // Insert chain of a track slot, or of the master when i == kMaxTracks (DAW-C8).
    mmdsp::Chain& chain (int i) { return chains[(size_t) i]; }
    // Device view of the hardware inserts (mmdsp::HwIo). The device callback (audio thread) fills it before render() and
    // reads the claimed send channels after it; engines nobody fills (offline renders) keep chunk 0 = no device.
    mmdsp::HwIo& hardwareIo() { return hwIo; }

    // DAW-E3a2 hosted plugin inserts (design section 14): per chain (tracks + master at kMaxTracks) up to kMaxPluginSlots,
    // run after the built-in chain, before the fader, inside the node's fault guard. Control/supervisor thread publishes a
    // fully prepared stereo insert (its host already ready) and gets the previous one back; the caller frees the previous
    // insert only once blocksRendered() moved on by 2 (or no device drives the engine).
    static constexpr int kMaxPluginSlots = 4;
    mmph::PluginInsert* setPluginInsert (int node, int slot, mmph::PluginInsert* p)
    {
        if (node < 0 || node > kMaxTracks || slot < 0 || slot >= kMaxPluginSlots) return p;
        if (p != nullptr && p->channels() != 2) return p; // the engine is stereo
        return plugins[(size_t) node][(size_t) slot].exchange (p, std::memory_order_acq_rel);
    }
    mmph::PluginInsert* pluginInsert (int node, int slot) const
    {
        if (node < 0 || node > kMaxTracks || slot < 0 || slot >= kMaxPluginSlots) return nullptr;
        return plugins[(size_t) node][(size_t) slot].load (std::memory_order_acquire);
    }
    uint64_t blocksRendered() const { return blocksDone.load (std::memory_order_relaxed); }
    // Control thread: a zeroed delay/reverb buffer (2 x kHeavyFrames floats), allocated on first use and kept for the engine's
    // life (pinned memory, never freed while the engine lives); nullptr when the pool is used up. The audio thread only sees it
    // after the insert's `heavy` pointer is published. 3589aa: a buffer given back (retireHeavy) is reused once detached.
    int heavyFree() { collectHeavy(); return mmdsp::kHeavyBuffers - heavyUsed + heavySpareCount; } // 3589a: setGraph checks first
    float* claimHeavy()
    {
        collectHeavy();
        if (heavySpareCount > 0) return heavySpare[(size_t) --heavySpareCount];
        if (heavyUsed >= mmdsp::kHeavyBuffers) return nullptr;
        heavyPool[(size_t) heavyUsed].reset (new float[(size_t) mmdsp::kHeavyFrames * 2]());
        float* b = heavyPool[(size_t) heavyUsed++].get();
        if (memoryHook != nullptr) memoryHook (b, sizeof (float) * (size_t) mmdsp::kHeavyFrames * 2);
        return b;
    }
    // 3589aa control thread: insert position `pos` of chain `ci` was just given a type that needs no delay/reverb buffer while
    // one is attached. The buffer stays attached (a removed delay/reverb keeps running while its wet level glides to 0) until
    // the audio thread can no longer read it: 2 more blocks rendered AND kMaxBlock + kSlewSamples more frames (the block in
    // flight plus the whole removal glide). Then collectHeavy detaches it, zeroes it here and keeps it for reuse. A position
    // that needs a buffer again before that simply keeps its own.
    void retireHeavy (int ci, int pos)
    {
        if (ci < 0 || ci > kMaxTracks || pos < 0 || pos >= mmdsp::kMaxInserts) return;
        if (chains[(size_t) ci].ins[pos].heavy.load (std::memory_order_relaxed) == nullptr) return;
        for (int i = 0; i < heavyRetireCount; ++i)
            if (heavyRetire[(size_t) i].chain == ci && heavyRetire[(size_t) i].pos == pos) return; // already waiting: keep the earlier time
        if (heavyRetireCount >= (int) heavyRetire.size()) return; // cannot happen: at most one entry per attached buffer
        heavyRetire[(size_t) heavyRetireCount++] = { ci, pos, blocksRendered(), framesDone.load (std::memory_order_acquire) };
    }
    // Buffers waiting to be detached (diagnostics / tests).
    int heavyRetiring() const { return heavyRetireCount; }
    // Control thread: detaches and zeroes every retired buffer the audio thread can no longer read.
    void collectHeavy()
    {
        const uint64_t blocks = blocksRendered();
        const uint64_t frames = framesDone.load (std::memory_order_acquire);
        for (int i = 0; i < heavyRetireCount;)
        {
            const auto r = heavyRetire[(size_t) i];
            auto& ip = chains[(size_t) r.chain].ins[r.pos];
            const bool wanted = mmdsp::needsHeavy ((mmdsp::FxType) ip.type.load (std::memory_order_relaxed));
            const bool quiet = blocks >= r.block + 2 && frames >= r.frame + (uint64_t) kMaxBlock + (uint64_t) kSlewSamples;
            if (! wanted && ! quiet) { ++i; continue; }
            if (! wanted)
                if (float* b = ip.heavy.exchange (nullptr, std::memory_order_acq_rel))
                {
                    std::memset (b, 0, sizeof (float) * (size_t) mmdsp::kHeavyFrames * 2);
                    heavySpare[(size_t) heavySpareCount++] = b;
                }
            heavyRetire[(size_t) i] = heavyRetire[(size_t) --heavyRetireCount];
        }
    }

    // ---- convolution reverb IRs (control thread) ----
    // Publishes a fully built convolver on position `pos` of chain `ci` (the engine owns it from now on). The one it replaces
    // moves to convOld, so the audio thread crossfades from it (mmdsp::convFadeFrames); collectConv detaches and frees it
    // once the audio thread can no longer read it. An older IR still fading out is cut short (freed 2 blocks later).
    void attachConv (int ci, int pos, std::unique_ptr<mmconv::Convolver> c)
    {
        if (ci < 0 || ci > kMaxTracks || pos < 0 || pos >= mmdsp::kMaxInserts || ! c) return;
        collectConv();
        auto& ip = chains[(size_t) ci].ins[pos];
        if (mmconv::Convolver* was = ip.conv.load (std::memory_order_relaxed))
        {
            if (mmconv::Convolver* older = ip.convOld.exchange (was, std::memory_order_acq_rel)) retireConv (older, ci, pos, true, true);
            retireConv (was, ci, pos, true, false);
        }
        ip.conv.store (c.release(), std::memory_order_release); // after convOld: see mmdsp::Chain::bindConv
    }
    // Position `pos` of chain `ci` no longer runs a convolution reverb: its convolvers are detached and freed once the removal
    // glide is over (a removed insert keeps running while its wet level glides to 0), unless it becomes one again before.
    void detachConv (int ci, int pos)
    {
        if (ci < 0 || ci > kMaxTracks || pos < 0 || pos >= mmdsp::kMaxInserts) return;
        auto& ip = chains[(size_t) ci].ins[pos];
        if (mmconv::Convolver* c = ip.conv.load (std::memory_order_relaxed)) retireConv (c, ci, pos, false, false);
        collectConv();
    }
    int convRetiring() const { return (int) convRetire.size(); } // diagnostics / tests
    size_t convBytes() const // memory held by attached and retiring convolvers (diagnostics / tests)
    {
        size_t b = 0;
        for (int ci = 0; ci <= kMaxTracks; ++ci)
            for (auto& ip : chains[(size_t) ci].ins)
            {
                if (auto* c = ip.conv.load (std::memory_order_relaxed)) b += c->bytes();
                if (auto* c = ip.convOld.load (std::memory_order_relaxed)) b += c->bytes();
            }
        for (auto& r : convRetire) if (r.detached) b += r.c->bytes();
        return b;
    }
    // Control thread: detaches convolvers the audio thread is done with (2 blocks AND the in-flight block plus the glide /
    // crossfade in frames), then frees them 2 blocks after they were detached.
    void collectConv()
    {
        const uint64_t blocks = blocksRendered();
        const uint64_t frames = framesDone.load (std::memory_order_acquire);
        const uint64_t fade = (uint64_t) std::max (kSlewSamples, mmdsp::convFadeFrames (sampleRate()));
        for (size_t i = 0; i < convRetire.size();)
        {
            auto& r = convRetire[i];
            if (r.detached)
            {
                if (blocks >= r.block + 2) { delete r.c; convRetire[i] = convRetire.back(); convRetire.pop_back(); continue; }
                ++i; continue;
            }
            if (! (blocks >= r.block + 2 && frames >= r.frame + (uint64_t) kMaxBlock + fade)) { ++i; continue; }
            auto& ip = chains[(size_t) r.chain].ins[r.pos];
            auto& slot = r.old ? ip.convOld : ip.conv;
            if (! r.old && mmdsp::needsConv ((mmdsp::FxType) ip.type.load (std::memory_order_relaxed)) && slot.load() == r.c)
            {
                convRetire[i] = convRetire.back(); convRetire.pop_back(); // wanted again: stays attached
                continue;
            }
            mmconv::Convolver* expected = r.c;
            slot.compare_exchange_strong (expected, nullptr, std::memory_order_acq_rel);
            r.detached = true; r.block = blocks;
            ++i;
        }
    }

    // Control thread. Optional pin/prefault hook for engine-lifetime buffers (the service and the soak pass
    // mmrt::lockRealtimeMemory from RtThread.h; this header stays free of <windows.h>). Engines without a hook (offline renders,
    // tests) are unchanged.
    using MemoryHook = bool (*) (void*, size_t);
    // Control thread, before the device starts: passes every buffer the callback touches and that lives as long as the engine
    // (this object, scratch/bus buffers, insert chains, meter rings, claimed delay/reverb buffers) to `hook`, and keeps the hook
    // for delay/reverb buffers claimed later. Returns bytes.
    size_t lockRealtimeRegions (MemoryHook hook)
    {
        memoryHook = hook;
        if (hook == nullptr) return 0;
        size_t total = 0;
        auto add = [&] (void* p, size_t b) { if (p != nullptr && b > 0) { hook (p, b); total += b; } };
        add (this, sizeof (*this));
        add (scratchMono.data(), scratchMono.size() * sizeof (float));
        add (scratchSL.data(), scratchSL.size() * sizeof (float));
        add (scratchSR.data(), scratchSR.size() * sizeof (float));
        add (scratchTL.data(), scratchTL.size() * sizeof (float));
        add (scratchTR.data(), scratchTR.size() * sizeof (float));
        add (scratchPL.data(), scratchPL.size() * sizeof (float));
        add (scratchPR.data(), scratchPR.size() * sizeof (float));
        add (scratchDL.data(), scratchDL.size() * sizeof (double));
        add (scratchDR.data(), scratchDR.size() * sizeof (double));
        add (soloAccL.data(), soloAccL.size() * sizeof (double));
        add (soloAccR.data(), soloAccR.size() * sizeof (double));
        add (soloOutL.data(), soloOutL.size() * sizeof (float));
        add (soloOutR.data(), soloOutR.size() * sizeof (float));
        add (mcFloat.data(), mcFloat.size() * sizeof (float));
        add (mcDouble.data(), mcDouble.size() * sizeof (double));
        add (scratchL.data(), scratchL.size() * sizeof (double));
        add (scratchR.data(), scratchR.size() * sizeof (double));
        add (accL.data(), accL.size() * sizeof (double));
        add (accR.data(), accR.size() * sizeof (double));
        add (accW.data(), accW.size() * sizeof (double));
        add (busIn.data(), busIn.size() * sizeof (double));
        add (autoMixBuf.data(), autoMixBuf.size() * sizeof (float));
        add (autoPrmBuf.data(), autoPrmBuf.size() * sizeof (mmph::ParamEvt));
        add (sourceScratch.data(), sourceScratch.size() * sizeof (float));
        add (sourceScratchR.data(), sourceScratchR.size() * sizeof (float));
        add (chains.get(), sizeof (mmdsp::Chain) * ((size_t) kMaxTracks + 1));
        for (auto& s : slots) add (s.mRing.get(), sizeof (s.mRing[0]) * ParamSlot::kMeterRing);
        for (int i = 0; i < heavyUsed; ++i) add (heavyPool[(size_t) i].get(), sizeof (float) * (size_t) mmdsp::kHeavyFrames * 2);
        return total;
    }

    // ---------- stall instrumentation (NATIVE-rt-thread-priority-and-stall-fix) ----------
    static constexpr int kStallSlots = 8;
    // Control thread: copies the worst blocks (worst first) into out[0..kStallSlots); returns how many. 0 also when the audio
    // thread was publishing on every try (it never waits for the reader).
    int stalls (StallRecord* out) const
    {
        for (int tries = 0; tries < 64; ++tries)
        {
            const uint32_t s1 = stallSeq.load (std::memory_order_acquire);
            if ((s1 & 1u) != 0) continue;
            std::array<uint64_t, kStallWords> w {};
            const int n = stallCount.load (std::memory_order_relaxed);
            for (size_t i = 0; i < kStallWords; ++i) w[i] = stallPub[i].load (std::memory_order_relaxed);
            std::atomic_thread_fence (std::memory_order_acquire);
            if (stallSeq.load (std::memory_order_relaxed) != s1) continue;
            const int m = std::clamp (n, 0, kStallSlots);
            std::memcpy (out, w.data(), sizeof (StallRecord) * (size_t) m);
            std::sort (out, out + m, [] (const StallRecord& a, const StallRecord& b) { return a.score > b.score; });
            return m;
        }
        return 0;
    }
    // Control thread: the audio thread forgets its worst list at its next block.
    void resetStalls() { stallReset.store (true, std::memory_order_release); mcWorstReset.store (true, std::memory_order_release); }
    std::atomic<float> masterGain { 1.0f };

    // MX-1 cp1. Control thread: the post-fader peak and RMS of a track slot since the previous take, then reset. frames == 0 means
    // the track produced no audio in the interval (transport stopped), which the UI shows as silence, not as a stale level.
    MeterReading takeMeter (int s)
    {
        auto& p = slots[(size_t) s];
        MeterReading r;
        double sl = 0.0, sr = 0.0, psl = 0.0, psr = 0.0;
        const uint32_t head = p.mHead.load (std::memory_order_acquire);
        uint32_t tail = p.mTail.load (std::memory_order_relaxed);
        for (; tail != head; ++tail)
        {
            const auto& m = p.mRing[tail & (ParamSlot::kMeterRing - 1)];
            r.peakL = std::max (r.peakL, m.pl);
            r.peakR = std::max (r.peakR, m.pr);
            r.prePeakL = std::max (r.prePeakL, m.ppl);
            r.prePeakR = std::max (r.prePeakR, m.ppr);
            sl += m.sl;
            sr += m.sr;
            psl += m.psl;
            psr += m.psr;
            r.frames += m.frames;
        }
        p.mTail.store (tail, std::memory_order_release);
        if (r.frames > 0)
        {
            r.rmsL = std::sqrt (sl / (double) r.frames);
            r.rmsR = std::sqrt (sr / (double) r.frames);
            r.preRmsL = std::sqrt (psl / (double) r.frames);
            r.preRmsR = std::sqrt (psr / (double) r.frames);
        }
        return r;
    }

    // DAW-GAP-MT1: copy of the final master output (after the master chain, the output guard and DC removal: what the device
    // receives) for off-thread loudness/true-peak analysis. Off by default; the audio thread then only does one relaxed load.
    MeterTap masterTap;
    // Control thread: switch the tap on/off (the ring is allocated and locked like the other real-time buffers on first use).
    void enableMasterTap (bool on) { masterTap.enable (on, memoryHook); }

    // ---------- DAW-MC2 multicore graph ----------
    // Control thread, only while the engine is not driven (device stopped and its callback returned; no offline pull running).
    // Installs a worker pool (GraphWorkers.h) or removes it (nullptr / 0 threads = single-thread push path, today's engine). The
    // per-track node buffers (about 8.4 MB) exist only while a pool is installed. Returns false and changes nothing while driven.
    bool setWorkerHost (std::unique_ptr<WorkerHost> host)
    {
        if (driven()) return false;
        workerHost = nullptr;
        workerOwner.reset(); // the old pool joins its threads here
        if (host == nullptr || host->count() <= 0)
        {
            std::vector<float>().swap (mcFloat);
            std::vector<double>().swap (mcDouble);
            return true;
        }
        workerOwner = std::move (host);
        const int parts = std::min (workerOwner->count(), kMaxWorkers) + 1;
        const size_t B = (size_t) kMaxBlock;
        mcFloat.assign ((size_t) kMaxTracks * 4 * B + (size_t) parts * 3 * B, 0.0f);
        mcDouble.assign ((size_t) kMaxTracks * 2 * B, 0.0);
        for (size_t t = 0; t < (size_t) kMaxTracks; ++t)
        {
            float* f = mcFloat.data() + t * 4 * B;
            mcNodes[t] = NodeOut { f, f + B, f + 2 * B, f + 3 * B, mcDouble.data() + t * 2 * B, mcDouble.data() + t * 2 * B + B, 0 };
        }
        for (size_t p = 0; p < (size_t) parts; ++p)
        {
            float* f = mcFloat.data() + (size_t) kMaxTracks * 4 * B + p * 3 * B;
            mcScratch[p] = NodeScratch { f, f + B, f + 2 * B, autoMix ((int) p), autoPrm ((int) p) };
        }
        if (memoryHook != nullptr)
        {
            memoryHook (mcFloat.data(), mcFloat.size() * sizeof (float));
            memoryHook (mcDouble.data(), mcDouble.size() * sizeof (double));
        }
        workerHost = workerOwner.get();
        return true;
    }
    int workerCount() const noexcept { return workerHost != nullptr ? std::min (workerHost->count(), kMaxWorkers) : 0; }
    // Worker threads only (participant 1..workerCount()): take part in the run that is current, if any. Never blocks.
    void mcWork (int participant) noexcept
    {
        const uint32_t gen = mcCurrent.load (std::memory_order_acquire);
        if (gen == 0 || participant < 1 || participant > kMaxWorkers) return;
        mmdsp::ScopedNoDenormals ftz (denormalGuard.load (std::memory_order_relaxed));
        mcParticipate (gen, participant, std::min (mcLevelCount.load (std::memory_order_relaxed), kMaxTracks));
    }
    McStats mcStats() const
    {
        McStats s;
        s.runs = mcRuns.load (std::memory_order_relaxed);
        s.nodesAudio = mcNodesAudio.load (std::memory_order_relaxed);
        s.nodesWorkers = mcNodesWorkers.load (std::memory_order_relaxed);
        s.joinNs = mcJoinNs.load (std::memory_order_relaxed);
        s.worstJoinNs = mcWorstJoinNs.load (std::memory_order_relaxed);
        s.workers = workerCount();
        return s;
    }

    // ---------- DAW-E6c performance panel (EP-4) ----------
    // Off by default: then no thread reads a clock for it (one relaxed load per node render). While on, every node render (a
    // track/bus slot, or the master chain = kMaxTracks) adds its elapsed ns to its node, and the participant that rendered it
    // (0 = audio thread, 1..kMaxWorkers = graph workers) adds the same ns to its own counter. Relaxed atomics only: no
    // allocation, no lock, no waiting. perfRead() (control thread) returns the deltas since its previous call.
    struct PerfRead
    {
        uint64_t budgetNs = 0, busyNs = 0;             // device time available / callback busy time in the window
        std::array<uint64_t, kMaxTracks + 1> nodeNs {}; // per slot; [kMaxTracks] = master chain
        std::array<float, kMaxTracks + 1> nodePeak {};  // worst single render of the node as a fraction of its block's time
        std::array<uint64_t, kMaxWorkers + 1> partNs {}; // node render time per participant
        int workers = 0;
        uint64_t overruns = 0, lateCommands = 0, missingFrames = 0; // running totals (not deltas)
        int64_t playhead = 0;
        bool playing = false;
    };
    void setPerfTiming (bool on) noexcept { perfOn.store (on, std::memory_order_relaxed); }
    bool perfTiming() const noexcept { return perfOn.load (std::memory_order_relaxed); }
    PerfRead perfRead()
    {
        PerfRead p;
        const uint64_t budget = budgetNs.load (std::memory_order_relaxed), busy = busyNs.load (std::memory_order_relaxed);
        p.budgetNs = budget - perfPrevBudget;
        p.busyNs = busy - perfPrevBusy;
        perfPrevBudget = budget;
        perfPrevBusy = busy;
        for (size_t i = 0; i <= (size_t) kMaxTracks; ++i)
        {
            const uint64_t v = perfNodeNs[i].load (std::memory_order_relaxed);
            p.nodeNs[i] = v - perfPrevNode[i];
            perfPrevNode[i] = v;
            p.nodePeak[i] = perfNodePeak[i].exchange (0.0f, std::memory_order_relaxed);
        }
        for (size_t i = 0; i <= (size_t) kMaxWorkers; ++i)
        {
            const uint64_t v = perfPartNs[i].load (std::memory_order_relaxed);
            p.partNs[i] = v - perfPrevPart[i];
            perfPrevPart[i] = v;
        }
        p.workers = workerCount();
        p.overruns = overrunCount.load (std::memory_order_relaxed);
        p.lateCommands = late.load (std::memory_order_relaxed);
        p.missingFrames = missing.load (std::memory_order_relaxed);
        p.playhead = playheadMirror.load (std::memory_order_relaxed);
        p.playing = playingMirror.load (std::memory_order_relaxed);
        return p;
    }

    // Not while driven. Device/render rates only: outside 8 kHz..768 kHz (or not finite) is refused and the rate is kept,
    // because filter design (Bq::w0) needs rate/2 above its lowest corner frequency. Returns false when refused.
    static constexpr double kMinSampleRate = 8000.0, kMaxSampleRate = 768000.0;
    bool setSampleRate (double sr)
    {
        if (! (sr >= kMinSampleRate && sr <= kMaxSampleRate)) return false;
        rate = sr;
        return true;
    }
    double sampleRate() const { return rate; }

    // The owner sets this to true BEFORE a device starts calling render() and to false AFTER it stopped. While false the
    // control thread is the only consumer and calls service() to apply commands.
    void setDriven (bool d) { gapReset.store (true, std::memory_order_release); drivenFlag.store (d); } // a (re)start is not a late block
    bool driven() const { return drivenFlag.load(); }

    bool tryPush (const Command& c)
    {
        const uint32_t h = head.load (std::memory_order_relaxed);
        const uint32_t t = tail.load (std::memory_order_acquire);
        if (h - t >= kQueueCapacity) return false;
        ring[h & (kQueueCapacity - 1)] = c;
        head.store (h + 1, std::memory_order_release);
        return true;
    }

    // Idle consumer: apply every command that is due at the current clock. Only while !driven().
    void service()
    {
        drain();
        applyDue (clockPos);
        publish();
    }

    // Any thread: the playhead / transport flag as of the end of the last rendered block (plain atomic loads, no side effects;
    // unlike stats() this does not touch the CPU-load window).
    int64_t publishedPlayhead() const { return playheadMirror.load (std::memory_order_relaxed); }
    bool publishedPlaying() const { return playingMirror.load (std::memory_order_relaxed); }
    // DAW-D16b, audio thread only: the timeline sample of every frame of the LAST renderBlock (-1 = transport stopped), so a
    // real-time bounce keeps exactly the frames of its range even when play starts, stops or locates inside a block.
    const int64_t* blockPositions() const noexcept { return posTag.data(); }

    uint32_t currentGen() const { return curGen.load(); }
    uint32_t fadingGen() const { return oldGen.load(); }
    uint32_t currentAutoSerial() const { return curAutoSerial.load(); } // DAW-E7c
    uint32_t fadingAutoSerial() const { return oldAutoSerial.load(); }

    Stats stats()
    {
        Stats s;
        s.blocks = blocksDone.load();
        s.lateCommands = late.load();
        s.overruns = overrunCount.load();
        s.swaps = swapCount.load();
        s.missingFrames = missing.load();
        s.sourceFailures = sourceFailures.load (std::memory_order_relaxed);
        s.nodeFaults = nodeFaults.load (std::memory_order_relaxed);
        s.outputFaults = outputFaults.load (std::memory_order_relaxed);
        const uint64_t busy = busyNs.load(), budget = budgetNs.load();
        s.cpuAvg = budget > winBudget ? (double) (busy - winBusy) / (double) (budget - winBudget) : 0.0;
        winBusy = busy;
        winBudget = budget;
        s.cpuPeak = (double) cpuPeak.exchange (0.0f);
        s.clock = clockMirror.load();
        s.playhead = playheadMirror.load();
        s.playing = playingMirror.load();
        s.graphGen = curGen.load();
        return s;
    }

    // MX-0 cp5. A node (a track's insert chain, or the master chain) whose block holds NaN/Inf or a sample beyond +-kExtremeSample
    // is muted (a track node renders silence, the master chain is skipped) and counted; the output stage replaces any
    // non-finite or extreme sample with 0, so the device never receives one. Control thread: clearNodeFault() flushes the node.
    static constexpr float kExtremeSample = 1.0e4f; // +80 dBFS
    std::atomic<uint64_t> nodeFaults { 0 }, outputFaults { 0 };
    bool nodeFaulted (int i) const { return faulted[(size_t) i].load (std::memory_order_acquire); } // i = slot, kMaxTracks = master
    void clearNodeFault (int i)
    {
        chains[(size_t) i].flush.store (true, std::memory_order_release);
        faulted[(size_t) i].store (false, std::memory_order_release);
    }
    // DC offset protection of the outputs (one-pole high-pass, about 2 Hz). Off by default so engines used as test instruments keep
    // exact levels; the device engine switches it on.
    std::atomic<bool> dcBlock { false };

    std::atomic<bool> denormalGuard { true }; // FTZ/DAZ during render; tests switch it off to measure the unprotected cost
    std::atomic<double> budgetScale { 1.0 }; // tests: shrink the time budget to provoke overrun counting

    // MX-2i cp1c: the solo bus (AFL/PFL tap of the tracks whose tapMode != 0) of the LAST render() call, or nullptr when no track was
    // tapped in it. Audio thread only, valid until the next render(); meaningful for calls of at most kMaxBlock frames (the device
    // callback's chunks). Never part of the returned mix: the main output is identical with or without a tap.
    const float* soloL() const noexcept { return soloBlockActive ? soloOutL.data() : nullptr; }
    const float* soloR() const noexcept { return soloBlockActive ? soloOutR.data() : nullptr; }

    // R12b-resampling-b record taps. Control thread, before the first ParamSlot::recTap is set: allocates the tap buffers once
    // (kMaxTracks x 2 x kMaxBlock floats, never freed or moved while the engine lives, so the audio thread may read them as soon
    // as it sees a flag set with release order).
    void ensureRecordTaps()
    {
        if (! recOut.empty()) return;
        recOut.assign ((size_t) kMaxTracks * 2 * kMaxBlock, 0.0f);
        recAccL.assign (kMaxBlock, 0.0);
        recAccR.assign (kMaxBlock, 0.0);
        if (memoryHook != nullptr)
        {
            memoryHook (recOut.data(), recOut.size() * sizeof (float));
            memoryHook (recAccL.data(), recAccL.size() * sizeof (double));
            memoryHook (recAccR.data(), recAccR.size() * sizeof (double));
        }
        recReady.store (true, std::memory_order_release); // the audio thread looks at the buffers only after seeing this
    }
    // Audio thread, after render() of at most kMaxBlock frames (the device callback's chunks): the slot's post-fader output of
    // that call (silence while stopped, while the slot is not in the current graph, or during the frames before a swap made it
    // current), or nullptr when the slot was not tapped in it. The outgoing graph of a crossfade is never tapped (like the solo
    // bus), so a tap does not follow the 10 ms blend of a graph swap. Valid until the next render().
    const float* recTapL (int s) const noexcept { return s >= 0 && s < kMaxTracks && recSnap[(size_t) s] ? recOut.data() + (size_t) s * 2 * kMaxBlock : nullptr; }
    const float* recTapR (int s) const noexcept { return s >= 0 && s < kMaxTracks && recSnap[(size_t) s] ? recOut.data() + (size_t) s * 2 * kMaxBlock + kMaxBlock : nullptr; }
    // R12b test probe: wide master row `ch` (speaker index of the master format) at frame i of the last mixed segment, before
    // the stereo fold. Same thread as render(); meaningless for a stereo master.
    double wideProbe (int ch, int i) const noexcept
    {
        return ch >= 0 && ch < mmsurround::kMaxCh && i >= 0 && i < kMaxBlock ? accW[(size_t) ch * kMaxBlock + (size_t) i] : 0.0;
    }

    // ---------- audio thread ----------
    // Renders n frames of stereo. n of any size; processed in pieces of at most kMaxBlock.
    void render (float* outL, float* outR, int n)
    {
        mmdsp::ScopedNoDenormals noDenormals (denormalGuard.load (std::memory_order_relaxed)); // MX-0 cp2
        const auto t0 = std::chrono::steady_clock::now();
        const int64_t startClock = clockPos;
        acDrain = acSwap = acOut = 0;
        swapSeen = false;
        int off = 0;
        while (off < n)
        {
            const int m = std::min (kMaxBlock, n - off);
            renderBlock (outL + off, outR + off, m);
            off += m;
        }
        masterTap.write (outL, outR, n); // DAW-GAP-MT1: copy only; the analysis runs on the control thread
        const auto ns = (uint64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - t0).count();
        const double budget = std::max (1.0, (double) n * 1.0e9 / rate * budgetScale.load (std::memory_order_relaxed));
        busyNs.fetch_add (ns, std::memory_order_relaxed);
        budgetNs.fetch_add ((uint64_t) budget, std::memory_order_relaxed);
        const float load = (float) ((double) ns / budget);
        if (load > cpuPeak.load (std::memory_order_relaxed)) cpuPeak.store (load, std::memory_order_relaxed);
        if ((double) ns > budget) overrunCount.fetch_add (1, std::memory_order_relaxed);
        noteStall (t0, startClock, n, ns, budget);
    }

private:
    struct SlotState
    {
        float gain = 0.0f, pan = 0.0f, pl = 0.70710678f, pr = 0.70710678f, trim = 1.0f;
        mmsurround::Ramp sur; // R12b: surround gains of this slot (untouched while the master is stereo); unprimed = snap
    };
    struct Targets
    {
        float gain[kMaxTracks], pan[kMaxTracks], trim[kMaxTracks];
        bool audible[kMaxTracks];
    };

    // -- queue --
    std::array<Command, kQueueCapacity> ring {};
    std::atomic<uint32_t> head { 0 }, tail { 0 };
    std::array<Command, kPendingCapacity> pending {};
    int pendingCount = 0;

    // -- state owned by the audio thread (or by the control thread while not driven) --
    double rate = 48000.0;
    int64_t clockPos = 0;
    int64_t playhead = 0;
    bool playing = false;
    uint32_t followEpoch = 0; // EP-2: bumped by play from stop and locate (follower envelopes restart from 0)
    std::array<int64_t, kMaxBlock> posTag {}; // DAW-D16b, see blockPositions()
    bool loopOn = false;
    int64_t loopStart = 0, loopEnd = 0;
    uint8_t lawApplied = kPanLawDefault; // MX-4: the pan law the slot states' pl/pr were computed with
    Graph* cur = nullptr;
    Graph* old = nullptr;
    int fadePos = 0;
    std::array<SlotState, kMaxTracks> state {};
    std::array<SlotState, kMaxTracks> fadeCopy {}; // crossfade: the outgoing graph advances this copy of `state` (audio thread)
    SlotState masterState { 1.0f, 0.0f, 1.0f, 1.0f };
    std::array<ParamSlot, kMaxTracks> slots {};
    // MX-2i cp1c: solo bus tap. tapSnap = per-slot tap mode snapshotted once per segment (workers and the tap read only this);
    // soloAcc* = double accumulators, soloOut* = the block's solo bus as float (valid for the last render() of <= kMaxBlock frames).
    std::array<uint8_t, kMaxTracks> tapSnap {};
    std::vector<double> soloAccL, soloAccR;
    std::vector<float> soloOutL, soloOutR;
    bool soloBlockActive = false;
    // R12b-resampling-b record taps (audio thread; buffers allocated by ensureRecordTaps). recSnap = ParamSlot::recTap snapshotted
    // once per renderBlock (segments and the accessors read only this), recOff = block offset of the segment being mixed.
    std::vector<float> recOut;
    std::vector<double> recAccL, recAccR;
    std::array<uint8_t, kMaxTracks> recSnap {};
    bool recAny = false;
    int recOff = 0;
    std::atomic<bool> recReady { false };
    std::vector<float> scratchMono, scratchSL, scratchSR, scratchTL, scratchTR, scratchPL, scratchPR;
    std::vector<double> scratchDL, scratchDR; // DAW-MC2 serial NodeOut terms

    // DAW-MC2. Per-thread working buffers of one node render (the audio thread's are the engine's scratch vectors).
    // mix: kAutoPositions x kMaxBlock (DAW-E7c); prm: mmph::maxParamsFor (kMaxBlock) parameter changes (DAW-E7c2)
    struct NodeScratch { float* mono = nullptr; float* sl = nullptr; float* sr = nullptr; float* mix = nullptr; mmph::ParamEvt* prm = nullptr; };
    std::vector<float> autoMixBuf; // DAW-E7c: per participant kAutoPositions x kMaxBlock dry/wet curves (construction only)
    float* autoMix (int participant) { return autoMixBuf.data() + (size_t) participant * kAutoPositions * kMaxBlock; }
    std::vector<mmph::ParamEvt> autoPrmBuf; // DAW-E7c2: per participant, one insert's changes at a time (construction only)
    mmph::ParamEvt* autoPrm (int participant) { return autoPrmBuf.data() + (size_t) participant * mmph::maxParamsFor (kMaxBlock); }
    // DAW-E7c automation: the lanes of the current graph and of the outgoing graph of a crossfade (audio thread; control side
    // owns the objects and frees one only when its serial is neither published as current nor as fading).
    Automation* autoCur = nullptr;
    Automation* autoOld = nullptr;
    Automation* autoFor (const Graph* g) const noexcept { return g == cur ? autoCur : (g == old ? autoOld : nullptr); }
    // What one track produced this block, instead of adding it straight into the mix (so it can be pushed now or pulled later):
    // pre = post-insert pre-fader (routed path; also the insert path's working buffer), post = routed post-fader output or the
    // plain path's `v * pl` term, d = the insert path's `tl * gain` or the plain path's stereo term. kind says which terms reach
    // the master and in which order: 0 none, 1 post, 2 d, 3 post then d. The terms are exactly the values the serial engine adds.
    struct NodeOut
    {
        float* preL = nullptr; float* preR = nullptr; float* postL = nullptr; float* postR = nullptr;
        double* dL = nullptr; double* dR = nullptr;
        uint8_t kind = 0;
    };

    // -- DAW-MC2 parallel render state. Pool + buffers change only on the control thread while the engine is not driven. --
    std::unique_ptr<WorkerHost> workerOwner;
    WorkerHost* workerHost = nullptr;
    std::vector<float> mcFloat;   // kMaxTracks NodeOuts x (preL, preR, postL, postR) + participants x (mono, sl, sr)
    std::vector<double> mcDouble; // kMaxTracks NodeOuts x (dL, dR)
    std::array<NodeOut, kMaxTracks> mcNodes {};
    std::array<NodeScratch, kMaxWorkers + 1> mcScratch {};
    struct McRun // written by the audio thread before the claims are published; read by a worker only after it won a claim
    {
        const Graph* g = nullptr;
        std::array<SlotState, kMaxTracks>* st = nullptr;
        const Targets* tg = nullptr;
        int n = 0;
        int64_t pos0 = 0;
        bool useInserts = true;
    };
    McRun mcRun;
    uint32_t mcGen = 0;  // audio thread only; never 0 while a run is published
    int mcPrevLevels = 0; // audio thread only
    // Claim word per level: generation (32 bits) | level start (8) | level size (8) | next index (8). A CAS on it fails once the
    // generation moved on, so a late worker can never claim (or even look at) a node of another run.
    std::array<std::atomic<uint64_t>, kMaxTracks> mcClaim {};
    std::array<std::atomic<uint32_t>, kMaxTracks> mcDone {};
    std::atomic<uint32_t> mcCurrent { 0 };
    std::atomic<int> mcLevelCount { 0 };
    std::atomic<uint64_t> mcRuns { 0 }, mcNodesAudio { 0 }, mcNodesWorkers { 0 }, mcJoinNs { 0 }, mcWorstJoinNs { 0 };
    std::atomic<bool> mcWorstReset { false };
    // MX-0 cp1: every summing point (master bus, outgoing-graph bus, group/aux bus inputs) accumulates in double so that
    // many full-scale tracks neither clip nor lose low bits internally; the single rounding to float happens at the output.
    std::vector<double> scratchL, scratchR, accL, accR;
    // R12b wide master (audio thread only): kMaxCh planar rows of kMaxBlock, zeroed, accumulated and folded into L/R inside each
    // mixGraph / mixParallel call (a crossfade renders two graphs that may have different formats). surTarget = per-slot target
    // matrix of the graph being mixed, written by the audio thread before any worker is released (workers only read).
    std::vector<double> accW;
    std::array<std::array<double, mmsurround::kMaxGains>, kMaxTracks> surTarget {};
    uint8_t surFormatApplied = 0; // the master format the slot ramps were primed for (a change snaps every ramp)
    int64_t surPos0 = 0;          // timeline frame of the segment being mixed (surroundBegin; read by addMasterTermsWide)
    static constexpr int64_t kSurroundGrid = 64; // surround lanes: gain knots every 64 timeline frames (block-size independent)
    std::vector<double> busIn; // per graph-track stereo input accumulators (L then R), allocated at construction only
    inline static std::atomic<uint64_t> nextSourceOwner { 1 };
    uint64_t sourceOwner = 0;
    std::vector<float> sourceScratch; // optional 128 x4096 samples, allocated at construction only
    std::vector<float> sourceScratchR; // DAW-E3b: right channel of a stereo source entry (same layout), construction only
    std::array<uint8_t, kMaxTracks * 2> segmentStereo {}; // DAW-E3b: entry rendered through renderStereo this block
    std::array<MonoSource*, kMaxTracks * 2> segmentSources {}; // nonowning, graph lifetime pins every entry
    int segmentSourceCount = 0;
    // DAW-MC2b: per entry, how many tracks of cur+old use it and whether this block's samples are in sourceScratch yet. A source
    // used by exactly one track is rendered inside that track's node (any thread; only that node touches the entry); shared ones
    // are rendered serially before the mix. Written by one thread per block, read after the mix's join (happens-before).
    std::array<uint8_t, kMaxTracks * 2> segmentRefs {};
    std::array<uint8_t, kMaxTracks * 2> segmentReady {};
    MonoSourceContext segmentContext {};
    std::atomic<uint64_t> sourceFailures { 0 };
    std::unique_ptr<mmdsp::Chain[]> chains; // kMaxTracks track chains + the master chain (index kMaxTracks)
    mmdsp::HwIo hwIo;                       // hardware inserts' device view (see hardwareIo)
    std::array<std::unique_ptr<float[]>, mmdsp::kHeavyBuffers> heavyPool;
    int heavyUsed = 0; // control thread only
    // 3589aa: buffers given back and zeroed, ready for reuse; positions whose buffer is waiting to be detached. Control thread.
    std::array<float*, mmdsp::kHeavyBuffers> heavySpare {};
    int heavySpareCount = 0;
    struct HeavyRetire { int chain = -1, pos = -1; uint64_t block = 0, frame = 0; };
    std::array<HeavyRetire, mmdsp::kHeavyBuffers> heavyRetire {};
    int heavyRetireCount = 0;
    // Convolution reverb convolvers waiting to be detached (old = the convOld slot, else conv) or, once detached, freed.
    // At most one entry per convolver (retireConv updates an existing one).
    struct ConvRetire { mmconv::Convolver* c = nullptr; int chain = -1, pos = -1; bool old = false, detached = false; uint64_t block = 0, frame = 0; };
    std::vector<ConvRetire> convRetire;
    void retireConv (mmconv::Convolver* c, int ci, int pos, bool old, bool detached)
    {
        const uint64_t blocks = blocksRendered(), frames = framesDone.load (std::memory_order_acquire);
        for (auto& r : convRetire)
            if (r.c == c)
            {
                if (detached && ! r.detached) { r.detached = true; r.block = blocks; }
                else if (! r.detached && old != r.old) { r.old = old; r.block = blocks; r.frame = frames; }
                return;
            }
        convRetire.push_back ({ c, ci, pos, old, detached, blocks, frames });
    }
    void freeConvolvers()
    {
        for (auto& r : convRetire) if (r.detached) delete r.c;
        convRetire.clear();
        if (! chains) return;
        for (int ci = 0; ci <= kMaxTracks; ++ci)
            for (auto& ip : chains[(size_t) ci].ins)
            {
                delete ip.conv.exchange (nullptr);
                delete ip.convOld.exchange (nullptr);
            }
    }
    std::atomic<uint64_t> framesDone { 0 }; // frames rendered (all blocks, playing or not): the heavy pool's time base
    MemoryHook memoryHook = nullptr; // control thread only (lockRealtimeRegions)
    std::atomic<uint64_t> missing { 0 };
    std::array<std::atomic<bool>, kMaxTracks + 1> faulted {};
    double dcX[2] = { 0.0, 0.0 }, dcY[2] = { 0.0, 0.0 };

    static bool badSamples (const float* a, const float* b, int n)
    {
        for (int i = 0; i < n; ++i)
            if (! (std::fabs (a[i]) <= kExtremeSample) || ! (std::fabs (b[i]) <= kExtremeSample)) return true; // NaN fails both
        return false;
    }
    std::array<std::array<std::atomic<mmph::PluginInsert*>, kMaxPluginSlots>, kMaxTracks + 1> plugins {};
    bool hasPlugins (int node) const
    {
        for (auto& a : plugins[(size_t) node]) if (a.load (std::memory_order_relaxed) != nullptr) return true;
        return false;
    }
    // Built-in chain or hosted plugins present: the node takes the insert path (and is never skipped as silent).
    bool nodeActive (int node) const { return chains[(size_t) node].active() || hasPlugins (node); }
    // DAW-E7c2: where a node's plugin parameter lanes are evaluated (content sample = pos0 + i - lag) and the participant's
    // change buffer (mmph::maxParamsFor (kMaxBlock) entries).
    // tempo: the tempo map of the graph being mixed (synced inserts read it at pos0 - lag, the same content alignment as lanes).
    // fol: the node's follower edges (track followIn or Graph::masterFollow) or null; folIns = some edge targets the chain.
    struct ParamCtx { Automation* au = nullptr; int64_t pos0 = 0; int32_t lag = 0; mmph::ParamEvt* buf = nullptr; const std::vector<mmdsp::TempoSeg>* tempo = nullptr;
                      const std::vector<Track::FollowEdge>* fol = nullptr; bool folIns = false; };
    static bool hasInsertFollower (const std::vector<Track::FollowEdge>& f) noexcept
    {
        for (const auto& e : f) if (e.prop >= 2) return true;
        return false;
    }
    // `mixc[k]` (DAW-E7c): the automated dry/wet of insert k per sample of this block, or nullptr (its atomic mix).
    // `pc` (DAW-E7c2): parameter lanes, filled per insert just before it runs; nullptr = none.
    void runPlugins (int node, float* l, float* r, int n, const float* const* mixc, const ParamCtx* pc = nullptr)
    {
        for (int k = 0; k < kMaxPluginSlots; ++k)
            if (auto* p = plugins[(size_t) node][(size_t) k].load (std::memory_order_acquire))
            {
                float* io[2] = { l, r };
                const int np = pc != nullptr && k < kAutoPositions ? fillParams (pc->au, node, k, pc->pos0, pc->lag, n, pc->buf) : 0;
                p->process (io, n, mixc != nullptr ? mixc[k] : nullptr, np > 0 ? pc->buf : nullptr, np);
            }
    }
    // DAW-E7c2 (spec section 8): the parameter changes of insert `k` of `node` for this segment, sorted by offset: every lane at
    // offset 0, then at each 32-sample content grid start where its value changes. The value of content sample s is the lane at
    // the start of its grid cell (s - floormod (s, 32)), so block boundaries never change it (live = offline). Returns the count.
    static int fillParams (Automation* au, int node, int k, int64_t pos0, int32_t lag, int n, mmph::ParamEvt* buf)
    {
        if (au == nullptr || buf == nullptr) return 0;
        const int c = au->prmCount[(size_t) node][(size_t) k];
        if (c == 0) return 0;
        const auto& ln = au->prm[(size_t) node][(size_t) k];
        constexpr int64_t G = mmph::kParamGrid;
        const int64_t s0 = pos0 - lag;
        auto at = [&] (int j, int64_t g) { return (float) std::clamp (au->value (ln[(size_t) j].lane, g), 0.0, 1.0); };
        float last[mmph::kMaxParamLanes];
        int cnt = 0;
        const int64_t cell0 = s0 - (((s0 % G) + G) % G);
        for (int j = 0; j < c; ++j) { last[j] = at (j, cell0); buf[cnt++] = { ln[(size_t) j].id, 0u, last[j] }; }
        for (int64_t g = cell0 + G; g < s0 + n; g += G)
            for (int j = 0; j < c; ++j)
            {
                const float v = at (j, g);
                if (v == last[j]) continue;
                last[j] = v;
                buf[cnt++] = { ln[(size_t) j].id, (uint32_t) (g - s0), v };
            }
        return cnt;
    }
    // DAW-E7c: fills `buf` (kAutoPositions x kMaxBlock) with the automated dry/wet of every insert of `node` that has a lane,
    // evaluated at `pos0 + i - lag`; out[k] = nullptr for the others. False when the node has no dry/wet lane.
    static bool fillMix (Automation* au, int node, int64_t pos0, int32_t lag, int n, float* buf, const float* out[kAutoPositions])
    {
        bool any = false;
        for (int k = 0; k < kAutoPositions; ++k)
        {
            out[k] = nullptr;
            const int l = au != nullptr ? au->mix[(size_t) node][(size_t) k] : -1;
            if (l < 0) continue;
            float* m = buf + (size_t) k * kMaxBlock;
            for (int i = 0; i < n; ++i) m[i] = (float) std::clamp (au->value (l, pos0 + i - lag), 0.0, 1.0);
            out[k] = m;
            any = true;
        }
        return any;
    }
    // 3589g: a node's built-in chain with its automated parameters and dry/wet. Audio thread (or the worker owning the node);
    // no allocation, no locks. The block is cut on the kInsertAutoGrid content-sample grid and each piece plays the lanes' values
    // at the start of its grid cell (content sample = pos0 - lag + offset), so the result does not depend on the callback size
    // (live == offline). Values change at most every 64 frames; the chain's own dry/wet slew smooths dry/wet steps.
    // keys: null or kMaxInserts entries for the whole block; each grid cell gets them offset to its first frame.
    void runChainAutomated (int node, float* l, float* r, int n, const ParamCtx& pc, const mmdsp::TempoView* tv, const mmdsp::KeyIn* keys = nullptr)
    {
        Automation* au = pc.au != nullptr && pc.au->insAny[(size_t) node] != 0 ? pc.au : nullptr;
        mmdsp::ChainAuto ca;
        if (au != nullptr)
            for (int k = 0; k < mmdsp::kMaxInserts; ++k)
            {
                if (au->imix[(size_t) node][(size_t) k] >= 0) ca.mixOn |= 1u << k;
                for (int j = 0; j < au->iprmCount[(size_t) node][(size_t) k]; ++j) ca.mask[k] |= 1u << au->iprm[(size_t) node][(size_t) k][(size_t) j].idx;
            }
        // Insert followers (EP-2): the lane (or, without one, the chain's own value) is the centre; one value per grid cell.
        const std::vector<Track::FollowEdge>* fol = pc.folIns ? pc.fol : nullptr;
        auto& chain = chains[(size_t) node];
        const uint32_t laneMix = ca.mixOn; // which values come from lanes (follower bits are added below)
        uint32_t laneMask[mmdsp::kMaxInserts];
        for (int k = 0; k < mmdsp::kMaxInserts; ++k) laneMask[k] = ca.mask[k];
        constexpr int64_t G = kInsertAutoGrid;
        const int64_t s0 = pc.pos0 - pc.lag;
        for (int off = 0; off < n;)
        {
            const int64_t s = s0 + off;
            const int64_t cell = s - (((s % G) + G) % G);
            const int len = (int) std::min<int64_t> ((int64_t) (n - off), cell + G - s);
            if (au != nullptr)
                for (int k = 0; k < mmdsp::kMaxInserts; ++k)
                {
                    const int ml = au->imix[(size_t) node][(size_t) k];
                    if (ml >= 0) ca.mix[k] = (float) std::clamp (au->value (ml, cell), 0.0, 1.0);
                    for (int j = 0; j < au->iprmCount[(size_t) node][(size_t) k]; ++j)
                    {
                        const auto& il = au->iprm[(size_t) node][(size_t) k][(size_t) j];
                        ca.p[k][il.idx] = (float) std::clamp (au->value (il.lane, cell), -kInsertParamBound, kInsertParamBound);
                    }
                }
            if (fol != nullptr)
                for (size_t i = 0; i < fol->size(); ++i)
                {
                    const auto& e = (*fol)[i];
                    if (e.prop < 2 || e.pos < 0 || e.pos >= mmdsp::kMaxInserts || e.param < 0 || e.param >= mmdsp::kParams) continue;
                    bool first = true; // several edges on one target are summed once (by the first)
                    for (size_t j = 0; j < i; ++j) if ((*fol)[j].sameTarget (e)) { first = false; break; }
                    if (! first) continue;
                    double sum = 0.0, lo = 0.0, hi = 1.0;
                    followSum (*fol, e, cell, sum, lo, hi);
                    const int k = e.pos;
                    if (e.prop == 2)
                    {
                        const double c = ((laneMix >> k) & 1u) != 0 ? (double) ca.mix[k] : (double) chain.ins[k].mix.load (std::memory_order_relaxed);
                        ca.mix[k] = (float) std::clamp (c + sum, lo, hi);
                        ca.mixOn |= 1u << k;
                    }
                    else
                    {
                        const int j = e.param;
                        const double v = ((laneMask[k] >> j) & 1u) != 0 ? (double) ca.p[k][j] : (double) chain.ins[k].p[j].load (std::memory_order_relaxed);
                        const double mn = e.nmin, mx = e.nmax;
                        const double x = std::clamp (v, mn, mx);
                        const double c = e.logScale ? std::log (x / mn) / std::log (mx / mn) : (x - mn) / (mx - mn);
                        const double t = std::clamp (c + sum, lo, hi);
                        const double out = t <= 0.0 ? mn : t >= 1.0 ? mx : (e.logScale ? mn * std::pow (mx / mn, t) : mn + (mx - mn) * t);
                        ca.p[k][j] = (float) std::clamp (out, mn, mx);
                        ca.mask[k] |= 1u << j;
                    }
                }
            mmdsp::TempoView t2;
            if (tv != nullptr) { t2 = *tv; t2.pos0 = tv->pos0 + off; }
            mmdsp::KeyIn kc[mmdsp::kMaxInserts] {};
            if (keys != nullptr)
                for (int k = 0; k < mmdsp::kMaxInserts; ++k)
                    if (keys[k].l != nullptr) kc[k] = mmdsp::KeyIn { keys[k].l + off, keys[k].r != nullptr ? keys[k].r + off : nullptr };
            chains[(size_t) node].process (l + off, r + off, len, rate, keys != nullptr ? kc : nullptr, tv != nullptr ? &t2 : nullptr, &ca);
            off += len;
        }
    }
    // Runs a node's chain with the fault guard. Returns false when the node is (now) muted and the buffers hold silence.
    // keys: the node's sidechain keys for this block (kMaxInserts entries) or null; the same array reaches both call sites.
    bool guardedChain (int node, float* l, float* r, int n, bool master, const float* const* mixc = nullptr, const ParamCtx* pc = nullptr,
                       const mmdsp::KeyIn* keys = nullptr)
    {
        if (faulted[(size_t) node].load (std::memory_order_relaxed))
        {
            if (! master) { std::memset (l, 0, sizeof (float) * (size_t) n); std::memset (r, 0, sizeof (float) * (size_t) n); }
            return ! master;
        }
        mmdsp::TempoView tv;
        const bool hasTempo = pc != nullptr && pc->tempo != nullptr && ! pc->tempo->empty();
        if (hasTempo) tv = { pc->tempo->data(), (int) pc->tempo->size(), pc->pos0 - pc->lag };
        if (pc != nullptr && ((pc->au != nullptr && pc->au->insAny[(size_t) node] != 0) || pc->folIns)) runChainAutomated (node, l, r, n, *pc, hasTempo ? &tv : nullptr, keys);
        else chains[(size_t) node].process (l, r, n, rate, keys, hasTempo ? &tv : nullptr);
        runPlugins (node, l, r, n, mixc, pc);
        if (! badSamples (l, r, n)) return true;
        faulted[(size_t) node].store (true, std::memory_order_release);
        nodeFaults.fetch_add (1, std::memory_order_relaxed);
        std::memset (l, 0, sizeof (float) * (size_t) n);
        std::memset (r, 0, sizeof (float) * (size_t) n);
        return false;
    }

    // -- published for other threads --
    std::atomic<bool> drivenFlag { false };
    std::atomic<uint32_t> curGen { 0 }, oldGen { 0 };
    std::atomic<uint32_t> curAutoSerial { 0 }, oldAutoSerial { 0 }; // DAW-E7c
    std::atomic<int64_t> clockMirror { 0 }, playheadMirror { 0 };
    std::atomic<bool> playingMirror { false };
    std::atomic<uint64_t> blocksDone { 0 }, late { 0 }, overrunCount { 0 }, swapCount { 0 }, busyNs { 0 }, budgetNs { 0 };
    std::atomic<float> cpuPeak { 0.0f };
    uint64_t winBusy = 0, winBudget = 0; // control thread only

    // -- DAW-E6c per-node timing (see PerfRead) --
    std::atomic<bool> perfOn { false };
    std::array<std::atomic<uint64_t>, kMaxTracks + 1> perfNodeNs {};
    std::array<std::atomic<float>, kMaxTracks + 1> perfNodePeak {};
    std::array<std::atomic<uint64_t>, kMaxWorkers + 1> perfPartNs {};
    std::array<uint64_t, kMaxTracks + 1> perfPrevNode {}; // control thread only
    std::array<uint64_t, kMaxWorkers + 1> perfPrevPart {};
    uint64_t perfPrevBudget = 0, perfPrevBusy = 0;
    // Times one node render while the panel is open. `part` < 0 = not a graph participant's node work (the master chain).
    struct PerfScope
    {
        Engine& e;
        const int node, part, n;
        const bool on;
        std::chrono::steady_clock::time_point t {};
        PerfScope (Engine& en, int nodeIndex, int participant, int frames) noexcept
            : e (en), node (nodeIndex), part (participant), n (frames), on (en.perfOn.load (std::memory_order_relaxed))
        {
            if (on) t = std::chrono::steady_clock::now();
        }
        ~PerfScope()
        {
            if (! on || node < 0 || node > kMaxTracks) return;
            const uint64_t ns = nsSince (t);
            e.perfNodeNs[(size_t) node].fetch_add (ns, std::memory_order_relaxed);
            if (part >= 0 && part <= kMaxWorkers) e.perfPartNs[(size_t) part].fetch_add (ns, std::memory_order_relaxed);
            const float f = (float) ((double) ns * e.rate / ((double) std::max (1, n) * 1.0e9));
            auto& pk = e.perfNodePeak[(size_t) node];
            if (f > pk.load (std::memory_order_relaxed)) pk.store (f, std::memory_order_relaxed);
        }
    };

    // -- stall instrumentation: audio-thread-owned worst list, published to readers as 64-bit words under a seqlock --
    static constexpr size_t kStallWords = sizeof (StallRecord) / 8 * (size_t) kStallSlots;
    std::array<StallRecord, kStallSlots> worst {};
    int worstCount = 0;
    uint64_t acDrain = 0, acSwap = 0, acOut = 0; // per render() call
    bool swapSeen = false;
    int64_t prevStartNs = 0, prevPeriodNs = 0;
    std::atomic<bool> stallReset { false }, gapReset { true };
    std::atomic<uint32_t> stallSeq { 0 };
    std::atomic<int> stallCount { 0 };
    std::array<std::atomic<uint64_t>, kStallWords> stallPub {};

    static uint64_t nsSince (std::chrono::steady_clock::time_point a)
    {
        return (uint64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - a).count();
    }
    struct AddNs // adds the elapsed time to `acc` when the scope ends (no allocation)
    {
        uint64_t& acc;
        std::chrono::steady_clock::time_point t;
        ~AddNs() { acc += nsSince (t); }
    };

    // Audio thread, end of render(): keeps the kStallSlots worst blocks by score and republishes only when the list changed.
    // Bounded (kStallSlots), no allocation, no waiting.
    void noteStall (std::chrono::steady_clock::time_point t0, int64_t startClock, int n, uint64_t busy, double budget)
    {
        const int64_t startNs = (int64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (t0.time_since_epoch()).count();
        int64_t lateNs = 0;
        if (gapReset.exchange (false, std::memory_order_acq_rel)) prevStartNs = 0;
        if (prevStartNs != 0) lateNs = startNs - prevStartNs - prevPeriodNs;
        prevStartNs = startNs;
        prevPeriodNs = (int64_t) ((double) n * 1.0e9 / rate);
        bool changed = false;
        if (stallReset.exchange (false, std::memory_order_acq_rel)) { worstCount = 0; changed = true; }
        const float score = (float) (((double) busy + (double) std::max<int64_t> (0, lateNs)) / budget);
        int slot = -1;
        if (worstCount < kStallSlots) slot = worstCount++;
        else
        {
            int lo = 0;
            for (int i = 1; i < kStallSlots; ++i) if (worst[(size_t) i].score < worst[(size_t) lo].score) lo = i;
            if (score > worst[(size_t) lo].score) slot = lo;
        }
        if (slot >= 0)
        {
            StallRecord r;
            r.clock = startClock; r.hostNs = startNs; r.lateNs = lateNs;
            r.busyNs = busy; r.drainNs = acDrain; r.swapNs = acSwap; r.outNs = acOut;
            const uint64_t known = acDrain + acSwap + acOut;
            r.mixNs = busy > known ? busy - known : 0;
            r.budgetNs = (uint32_t) std::min (budget, 4.0e9); r.frames = (uint32_t) n; r.score = score;
            StallPhase ph = StallPhase::Render; uint64_t top = r.mixNs;
            if (r.drainNs > top) { top = r.drainNs; ph = StallPhase::Drain; }
            if (r.swapNs > top) { top = r.swapNs; ph = StallPhase::Swap; }
            if (r.outNs > top) { top = r.outNs; ph = StallPhase::Output; }
            if (lateNs > 0 && (uint64_t) lateNs > top) ph = StallPhase::Schedule;
            r.phase = (uint8_t) ph;
            worst[(size_t) slot] = r;
            changed = true;
        }
        if (! changed) return;
        uint64_t w[kStallWords];
        std::memcpy (w, worst.data(), sizeof w);
        const uint32_t s = stallSeq.load (std::memory_order_relaxed);
        stallSeq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        for (size_t i = 0; i < kStallWords; ++i) stallPub[i].store (w[i], std::memory_order_relaxed);
        stallCount.store (worstCount, std::memory_order_relaxed);
        stallSeq.store (s + 2, std::memory_order_release);
    }

    void publish()
    {
        clockMirror.store (clockPos, std::memory_order_relaxed);
        playheadMirror.store (playhead, std::memory_order_relaxed);
        playingMirror.store (playing, std::memory_order_relaxed);
    }

    bool pop (Command& c)
    {
        const uint32_t t = tail.load (std::memory_order_relaxed);
        if (t == head.load (std::memory_order_acquire)) return false;
        c = ring[t & (kQueueCapacity - 1)];
        tail.store (t + 1, std::memory_order_release);
        return true;
    }

    // Moves commands from the ring into the small time-sorted pending list. Stops when the list is full: the rest waits
    // in the ring (still in order), nothing is dropped.
    void drain()
    {
        Command c;
        int drained = 0;
        while (drained < kPendingCapacity && pendingCount < kPendingCapacity && pop (c))
        {
            ++drained; // Stop may shrink pendingCount; producer refill must not extend this callback's work.
            // An explicit immediate Stop supersedes starts queued before it, including
            // a MIDI-aligned start still in the future. A later Play remains a new intent.
            if (c.type == CmdType::Stop && c.at < 0)
            {
                int kept = 0;
                for (int j = 0; j < pendingCount; ++j)
                    if (pending[(size_t) j].type != CmdType::Play)
                        pending[(size_t) kept++] = pending[(size_t) j];
                pendingCount = kept;
            }
            if (c.at < 0) c.at = clockPos;
            else if (c.at < clockPos) { late.fetch_add (1, std::memory_order_relaxed); c.at = clockPos; }
            int i = pendingCount;
            while (i > 0 && pending[(size_t) i - 1].at > c.at) { pending[(size_t) i] = pending[(size_t) i - 1]; --i; }
            pending[(size_t) i] = c;
            ++pendingCount;
        }
    }

    void apply (const Command& c)
    {
        switch (c.type)
        {
            case CmdType::Play: if (! playing) { clearPdc(); ++followEpoch; } playing = true; break;
            case CmdType::Stop: playing = false; break;
            case CmdType::Locate: playhead = c.a; clearPdc(); ++followEpoch; break;
            case CmdType::Loop: loopStart = c.a; loopEnd = c.b; loopOn = c.flag; break;
            case CmdType::Swap:
                if (c.graph != nullptr)
                {
                    carryFollowers (cur, c.graph);
                    old = c.flag ? nullptr : cur; // a swap during a fade abandons the older graph (it is no longer referenced here)
                    oldGen.store (old != nullptr ? old->gen : 0);
                    // DAW-E7c: the outgoing graph keeps the lanes it was resolved against (a reused slot never sees another
                    // track's lanes); the new graph's lanes come with the swap. Serials are published before `applied`.
                    autoOld = old != nullptr ? autoCur : nullptr;
                    oldAutoSerial.store (autoOld != nullptr ? autoOld->serial : 0);
                    autoCur = c.automation;
                    curAutoSerial.store (autoCur != nullptr ? autoCur->serial : 0);
                    if (autoCur != nullptr) autoCur->applied.store (true);
                    cur = c.graph;
                    curGen.store (cur->gen);
                    cur->applied.store (true);
                    fadePos = 0;
                    swapCount.fetch_add (1, std::memory_order_relaxed);
                }
                break;
            case CmdType::Automation: // DAW-E7c: new lanes for the current graph (the outgoing graph of a fade keeps its own)
                if (c.automation != nullptr)
                {
                    autoCur = c.automation;
                    curAutoSerial.store (autoCur->serial);
                    autoCur->applied.store (true);
                }
                break;
        }
    }

    // A graph swap (every edit during playback) hands each follower edge of the incoming graph the state of the same edge
    // (same target slot, source slot, property and times) in the outgoing one, so ducking goes on without a gap. The cell the
    // playback is in gets the held envelope (exact: E[k] is the envelope after the cells before k). Audio thread, bounded
    // (at most kMaxFollowTotal^2 compares), no allocation.
    static void carryFollowers (const Graph* from, Graph* to) noexcept
    {
        if (from == nullptr || to == nullptr || ! from->followMem || ! to->followMem) return;
        auto take = [&] (const std::vector<Track::FollowEdge>& olds, Track::FollowEdge& e) noexcept
        {
            for (auto& f : olds)
                if (f.st != nullptr && f.sameTarget (e) && f.a == e.a && f.r == e.r && from->tracks[(size_t) f.from].slot == to->tracks[(size_t) e.from].slot)
                {
                    FollowState& d = *e.st;
                    const FollowState& s = *f.st;
                    d.env = s.env; d.acc = s.acc; d.next = s.next; d.epoch = s.epoch; d.last = s.last;
                    if (s.next != INT64_MIN) d.put (floorDiv (s.next, kFollowGrid), followUnipolar (s.env));
                    return;
                }
        };
        auto carry = [&] (const Track& t, Track::FollowEdge& e) noexcept
        {
            for (auto& u : from->tracks)
                if (u.slot == t.slot) { take (u.followIn, e); return; }
        };
        for (auto& t : to->tracks)
            for (auto& e : t.followIn)
                if (e.st != nullptr) carry (t, e);
        for (auto& e : to->masterFollow)
            if (e.st != nullptr) take (from->masterFollow, e);
    }

    // DAW-E6: a locate or a fresh start forgets the delayed history (no audio from the old position plays late); a loop wrap
    // keeps it (the delayed tail continues like a plugin's own tail). O(tracks), no allocation.
    void clearPdc()
    {
        for (const Graph* g : { cur, old })
            if (g != nullptr)
                for (auto& t : g->tracks)
                    for (auto* r : { t.ringSrc.get(), t.ringPre.get(), t.ringPost.get() })
                        if (r != nullptr) r->clear();
    }

    void applyDue (int64_t now)
    {
        int used = 0;
        while (used < pendingCount && pending[(size_t) used].at <= now) { apply (pending[(size_t) used]); ++used; }
        if (used > 0)
        {
            std::memmove (&pending[0], &pending[(size_t) used], sizeof (Command) * (size_t) (pendingCount - used));
            pendingCount -= used;
        }
    }

    void computeTargets (Targets& t) const
    {
        bool anySolo = false;
        if (cur != nullptr)
            for (auto& tr : cur->tracks)
                if (slots[(size_t) tr.slot].solo.load (std::memory_order_relaxed)) { anySolo = true; break; }
        for (int i = 0; i < kMaxTracks; ++i)
        {
            auto& s = slots[(size_t) i];
            const bool audible = ! s.mute.load (std::memory_order_relaxed) && (! anySolo || s.solo.load (std::memory_order_relaxed))
                                 && ! s.recSilence.load (std::memory_order_relaxed); // R12b-resampling-b: master print target
            t.audible[i] = audible;
            t.gain[i] = audible ? std::clamp (s.gain.load (std::memory_order_relaxed), 0.0f, kMaxGain) : 0.0f;
            t.pan[i] = std::clamp (s.pan.load (std::memory_order_relaxed), -1.0f, 1.0f);
            t.trim[i] = std::clamp (s.trim.load (std::memory_order_relaxed), 0.0f, kMaxTrim);
        }
    }

    void fillClip (const Clip& c, int64_t pos0, int n, float* mono) const
    {
        const int64_t a = std::max (pos0, c.start);
        const int64_t b = std::min (pos0 + n, c.start + c.length);
        if (a >= b) return;
        switch (c.source)
        {
            case Source::Dc:
                for (int64_t p = a; p < b; ++p) mono[p - pos0] += c.amp;
                break;
            case Source::Click:
                if (c.start >= pos0 && c.start < pos0 + n) mono[c.start - pos0] += c.amp;
                break;
            case Source::Sine:
                for (int64_t p = a; p < b; ++p)
                {
                    const double cycles = std::fmod ((double) (p - c.start) * (double) c.freq / rate, 1.0);
                    mono[p - pos0] += c.amp * (float) std::sin (6.283185307179586 * cycles);
                }
                break;
            case Source::Audio: break; // see fillAudio
        }
    }

    // Adds the clip's stereo audio for [pos0, pos0+n) to sl/sr. Audio thread: reads only published pages, never waits.
    void fillAudio (const Clip& c, int64_t pos0, int n, float* sl, float* sr)
    {
        const int64_t a = std::max (pos0, c.start);
        const int64_t b = std::min (pos0 + n, c.start + c.length);
        if (a >= b) return;
        const ClipBuf* buf = c.buf.get();
        if (buf == nullptr) { missing.fetch_add ((uint64_t) (b - a), std::memory_order_relaxed); return; }
        const int64_t srcLen = buf->length.load (std::memory_order_acquire);
        const bool shaped = c.fadeIn > 0 || c.fadeOut > 0 || c.clipGain != 1.0f || c.envCount > 0;
        int envSeg = 0;
        int64_t k = a - c.start;
        int64_t rel = c.loopFrames > 0 ? k % c.loopFrames : k;
        int64_t cachedPage = -1;
        bool pageOk = false;
        uint64_t miss = 0;
        for (int64_t p = a; p < b; ++p, ++k)
        {
            const int64_t src = c.offset + rel;
            if (src < srcLen)
            {
                const int64_t page = src / kPageFrames;
                if (page != cachedPage) { cachedPage = page; pageOk = buf->pageReady (page); }
                if (pageOk)
                {
                    float l = buf->data[(size_t) src * 2], r = buf->data[(size_t) src * 2 + 1];
                    if (shaped)
                    {
                        const float g = c.clipGain * envelopeGain (c, k, envSeg) * fadeGain (k, c.length, c);
                        l *= g;
                        r *= g;
                    }
                    sl[p - pos0] += l;
                    sr[p - pos0] += r;
                }
                else ++miss;
            }
            ++rel;
            if (c.loopFrames > 0 && rel >= c.loopFrames) rel = 0;
        }
        if (miss > 0) missing.fetch_add (miss, std::memory_order_relaxed);
    }

    // Same context is shared by old/current graphs. Dedup by source identity, NOT
    // parameter slot (a slot can be reused by another tenant). No shared_ptr copies.
    // DAW-MC2b: sources used by one track only are deferred to that track's node (renderTrack -> renderSegmentSource) when the
    // block mixes a graph; shared sources (a crossfade's outgoing + current graph) and every source of a block that mixes nothing
    // (stopped, no graph) render here, serially, exactly once per block as before.
    void prepareMonoSources (int n, int64_t outputSample)
    {
        segmentSourceCount = 0;
        if (sourceOwner == 0) return;
        segmentContext = MonoSourceContext { outputSample, playhead, rate, playing };
        for (const Graph* g : { cur, old })
        {
            if (g == nullptr) continue;
            for (const auto& track : g->tracks)
            {
                auto* source = track.instrument.get();
                if (source == nullptr) continue;
                int index = 0;
                while (index < segmentSourceCount && segmentSources[(size_t) index] != source) ++index;
                if (index < segmentSourceCount)
                {
                    if (segmentRefs[(size_t) index] < 255) ++segmentRefs[(size_t) index];
                    continue;
                }
                // Controller bounds each graph to64tracks; two graphs fit128entries.
                if (segmentSourceCount == kMaxTracks * 2) { sourceFailures.fetch_add (1, std::memory_order_relaxed); continue; }
                segmentSources[(size_t) segmentSourceCount] = source;
                segmentRefs[(size_t) segmentSourceCount] = 1;
                segmentReady[(size_t) segmentSourceCount] = 0;
                ++segmentSourceCount;
            }
        }
        const bool mixes = playing && cur != nullptr;
        for (int index = 0; index < segmentSourceCount; ++index)
            if (! mixes || segmentRefs[(size_t) index] > 1 || segmentSources[(size_t) index]->linked()) renderSegmentSource (index, n);
    }

    // Renders entry `index` into its sourceScratch block once (owner/rate/finite checks, failures counted). Any thread: called
    // serially, or from the one node whose track is the entry's only user.
    void renderSegmentSource (int index, int n) noexcept
    {
        if (segmentReady[(size_t) index] != 0) return;
        segmentReady[(size_t) index] = 1;
        auto* source = segmentSources[(size_t) index];
        float* buffer = sourceScratch.data() + (size_t) index * kMaxBlock;
        float* right = sourceScratchR.data() + (size_t) index * kMaxBlock;
        std::fill_n (buffer, n, 0.0f);
        const bool st = source->stereo();
        segmentStereo[(size_t) index] = st ? 1 : 0;
        if (st) std::fill_n (right, n, 0.0f);
        bool ok = source->ownerToken == sourceOwner && source->preparedSampleRate == rate;
        if (ok) ok = st ? source->renderStereo (buffer, right, n, segmentContext) : source->renderMono (buffer, n, segmentContext);
        if (ok) for (int i = 0; i < n; ++i) if (! std::isfinite (buffer[i]) || (st && ! std::isfinite (right[i]))) { ok = false; break; }
        if (! ok) { std::fill_n (buffer, n, 0.0f); if (st) std::fill_n (right, n, 0.0f); sourceFailures.fetch_add (1, std::memory_order_relaxed); }
    }

    // After the mix (audio thread, workers joined): a deferred source no node rendered still advances once (safety net).
    void finishMonoSources (int n)
    {
        for (int index = 0; index < segmentSourceCount; ++index) renderSegmentSource (index, n);
    }

    // Audio thread: writes one record for a track's block. Wait-free, no allocation.
    void publishMeter (int s, const MeterAcc& a, int n)
    {
        auto& p = slots[(size_t) s];
        const uint32_t h = p.mHead.load (std::memory_order_relaxed);
        if (h - p.mTail.load (std::memory_order_acquire) >= ParamSlot::kMeterRing) { p.meterDrops.fetch_add (1, std::memory_order_relaxed); return; }
        p.mRing[h & (ParamSlot::kMeterRing - 1)] = ParamSlot::MeterRec { a.pl, a.pr, a.sl, a.sr, a.ppl, a.ppr, a.psl, a.psr, (uint32_t) n };
        p.mHead.store (h + 1, std::memory_order_release);
    }
    struct MeterScope
    {
        Engine& e;
        int slot, n;
        bool on;
        MeterAcc acc;
        ~MeterScope() { if (on) e.publishMeter (slot, acc, n); }
    };

    double* busL (size_t ti) { return busIn.data() + ti * 2 * kMaxBlock; }
    double* busR (size_t ti) { return busIn.data() + ti * 2 * kMaxBlock + kMaxBlock; }

    // Adds the graph's mix of [pos0, pos0+n) into L/R (double accumulators). `st` is advanced (callers pass a copy when mixing a fading graph).
    // DAW-MC2: with a worker pool and a level holding two or more tracks the tracks are rendered in parallel (pull summing, same
    // arithmetic); otherwise one thread pushes as before. Both give bit-identical output.
    void mixGraph (const Graph* g, std::array<SlotState, kMaxTracks>& st, const Targets& tg, double* L, double* R, int n, int64_t pos0,
                   bool useInserts = true, bool tap = false)
    {
        surroundBegin (g, n, pos0);
        if (workerHost != nullptr && g->mcWidest >= 2 && g->mcLevels() > 0) { mixParallel (g, st, tg, L, R, n, pos0, useInserts, tap); addClicks (g, L, R, n, pos0); return; }
        const NodeScratch sc { scratchMono.data(), scratchSL.data(), scratchSR.data(), autoMix (0), autoPrm (0) };
        NodeOut o { scratchTL.data(), scratchTR.data(), scratchPL.data(), scratchPR.data(), scratchDL.data(), scratchDR.data(), 0 };
        for (size_t ti = 0; ti < g->tracks.size(); ++ti)
            if (g->tracks[ti].hasInput)
            {
                std::memset (busL (ti), 0, sizeof (double) * (size_t) n);
                std::memset (busR (ti), 0, sizeof (double) * (size_t) n);
            }
        for (size_t ti = 0; ti < g->tracks.size(); ++ti)
        {
            const bool in = g->tracks[ti].hasInput;
            PerfScope perf (*this, g->tracks[ti].slot, 0, n); // DAW-E6c
            renderTrack (g, ti, st, tg, n, pos0, useInserts, sc, o, in ? busL (ti) : nullptr, in ? busR (ti) : nullptr);
            // The scratch NodeOut is reused by the next track: copy this source's keys out now.
            if (useInserts)
                for (auto& ko : g->tracks[ti].keyOut) fillKey (g->tracks[(size_t) ko.to].keyIn[(size_t) ko.edge], g->tracks[ti], o, n);
            // Followers read only postL/R (always written by the routed path), so the dry outgoing graph of a fade detects too:
            // each graph owns its own follower state.
            for (auto& fo : g->tracks[ti].followOut)
                followDetect (fo.to < 0 ? g->masterFollow[(size_t) fo.edge] : g->tracks[(size_t) fo.to].followIn[(size_t) fo.edge], o, n, pos0 - g->tracks[ti].autoPost);
            pushTrack (g, ti, tg, o, L, R, n, useInserts, sc);
            if (g->masterFormat != 0) addMasterTermsWide (g, ti, st, o, n);
            if (tap) tapTrack (g->tracks[ti].slot, o, n); // the serial scratch NodeOut is reused: tap before the next track
            if (recAny && g == cur) recordTap (g->tracks[ti], o, n);
        }
        surroundFold (g, L, R, n);
        addClicks (g, L, R, n, pos0);
    }

    // R12b, audio thread, before any worker of this mix is released: per master-bound track of `g` without surround lanes, the
    // target pan matrix of this segment (its base settings); the segment start for the laned tracks (addMasterTermsWide); the
    // wide accumulator rows zeroed. Stereo graphs return at once. No allocation, no locks (computeMatrix is a few sin/cos/sqrt).
    void surroundBegin (const Graph* g, int n, int64_t pos0) noexcept
    {
        if (g->masterFormat == 0) return;
        const auto f = (mmsurround::Format) g->masterFormat;
        surPos0 = pos0;
        for (const auto& tr : g->tracks)
            if (tr.outTo == -1 && tr.slot >= 0 && tr.slot < kMaxTracks && ! hasSurroundLanes (g, tr))
                mmsurround::computeMatrix (f, tr.surroundPan, 2, surTarget[(size_t) tr.slot].data());
        const int dests = mmsurround::channelCount (f);
        for (int d = 0; d < dests; ++d) std::memset (accW.data() + (size_t) d * kMaxBlock, 0, sizeof (double) * (size_t) n);
    }

    bool hasSurroundLanes (const Graph* g, const Track& tr) const noexcept
    {
        const Automation* au = autoFor (g);
        if (au == nullptr || tr.slot < 0 || tr.slot >= kMaxTracks) return false;
        for (int16_t l : au->sur[(size_t) tr.slot]) if (l >= 0) return true;
        return false;
    }

    // The panner settings of `tr` at timeline sample `at`: the base, with every field that has a lane replaced by the lane value
    // at that content sample (post-fader, so at - autoPost like the fader lane), mapped by fromNorm (linear, so azimuth moves
    // linearly in degrees). Audio thread only (the surround lane cursors are touched only here). No allocation, no locks.
    mmsurround::Pan surroundPanAt (const Graph* g, const Track& tr, int64_t at) const noexcept
    {
        mmsurround::Pan p = tr.surroundPan;
        Automation* au = autoFor (g);
        if (au == nullptr || tr.slot < 0 || tr.slot >= kMaxTracks) return p;
        const auto& row = au->sur[(size_t) tr.slot];
        const int64_t c = at - tr.autoPost;
        double* field[kSurroundLanes] = { &p.azimuth, &p.elevation, &p.spread, &p.width, &p.lfe };
        for (int k = 0; k < kSurroundLanes; ++k)
            if (row[(size_t) k] >= 0) *field[k] = mmsurround::fromNorm (k, au->value (row[(size_t) k], c));
        return p;
    }

    // R12b: one track's master terms into the wide accumulator through its slot ramp, once per (track, segment): kinds 2 / 3 add
    // two terms with the same per-sample gains (the matrix is linear). Audio thread (serial push or the parallel join).
    // A track with surround lanes: its gains are linear between knots on a fixed timeline grid (the matrix at the lanes' value
    // on the last frame of every kSurroundGrid cell), applied piece by piece, so the result does not depend on how the timeline
    // is cut into segments (device block size, the export's 4096-frame chunks, command splits) beyond float rounding.
    void addMasterTermsWide (const Graph* g, size_t ti, std::array<SlotState, kMaxTracks>& st, const NodeOut& o, int n) noexcept
    {
        if (o.kind == 0) return;
        const Track& tr = g->tracks[ti];
        const int slot = tr.slot;
        if (slot < 0 || slot >= kMaxTracks) return;
        const auto f = (mmsurround::Format) g->masterFormat;
        const int dests = mmsurround::channelCount (f);
        double* acc[mmsurround::kMaxCh];
        for (int d = 0; d < mmsurround::kMaxCh; ++d) acc[d] = accW.data() + (size_t) d * kMaxBlock;
        if (! tr.objects.empty()) // IMM-objects: constant per-graph matrices (no ramp state to advance, so a fading graph is safe)
        {
            for (const auto& ob : tr.objects)
            {
                mmsurround::Ramp r;
                r.snap (ob.gains, ob.dests, 2);
                if (o.kind == 1 || o.kind == 3) r.addTerm (o.postL, o.postR, acc, n);
                if (o.kind == 2 || o.kind == 3) r.addTerm (o.dL, o.dR, acc, n);
            }
            return;
        }
        auto& r = st[(size_t) slot].sur;
        if (! hasSurroundLanes (g, tr))
        {
            r.begin (surTarget[(size_t) slot].data(), dests, 2);
            if (o.kind == 1 || o.kind == 3) r.addTerm (o.postL, o.postR, acc, n);
            if (o.kind == 2 || o.kind == 3) r.addTerm (o.dL, o.dR, acc, n);
            r.end();
            return;
        }
        constexpr int64_t G = kSurroundGrid;
        double ka[mmsurround::kMaxGains], kb[mmsurround::kMaxGains], target[mmsurround::kMaxGains];
        int64_t knotB = INT64_MIN; // timeline frame whose matrix kb holds
        const int64_t end = surPos0 + n;
        for (int64_t s = surPos0; s < end;)
        {
            const int64_t cell = (s >= 0 ? s / G : -((-s + G - 1) / G)) * G; // floor to the grid (count-in positions are negative)
            const int64_t e = std::min (cell + G, end);
            if (knotB == cell - 1) std::memcpy (ka, kb, sizeof (ka));
            else mmsurround::computeMatrix (f, surroundPanAt (g, tr, cell - 1), 2, ka);
            knotB = cell + G - 1;
            mmsurround::computeMatrix (f, surroundPanAt (g, tr, knotB), 2, kb);
            const double t = (double) (e - cell) / (double) G; // the piece's last frame e - 1 between knots cell - 1 and cell + G - 1
            for (int k = 0; k < mmsurround::kMaxGains; ++k) target[k] = ka[k] + (kb[k] - ka[k]) * t;
            const int off = (int) (s - surPos0), len = (int) (e - s);
            double* pa[mmsurround::kMaxCh];
            for (int d = 0; d < mmsurround::kMaxCh; ++d) pa[d] = acc[d] + off;
            r.begin (target, dests, 2);
            if (o.kind == 1 || o.kind == 3) r.addTerm (o.postL + off, o.postR + off, pa, len);
            if (o.kind == 2 || o.kind == 3) r.addTerm (o.dL + off, o.dR + off, pa, len);
            r.end();
            s = e;
        }
    }

    // R12b: folds the wide accumulator into the stereo master accumulators L/R (busConversion(format, '2.0'), LFE dropped). Audio
    // thread, after every track of `g` was added; stereo graphs return at once.
    void surroundFold (const Graph* g, double* L, double* R, int n) noexcept
    {
        if (g->masterFormat == 0) return;
        double gl[mmsurround::kMaxCh], gr[mmsurround::kMaxCh];
        const int dests = mmsurround::foldGains ((mmsurround::Format) g->masterFormat, gl, gr);
        for (int d = 0; d < dests; ++d)
        {
            const double* w = accW.data() + (size_t) d * kMaxBlock;
            if (gl[d] != 0.0) for (int i = 0; i < n; ++i) L[i] += w[i] * gl[d];
            if (gr[d] != 0.0) for (int i = 0; i < n; ++i) R[i] += w[i] * gr[d];
        }
    }

    // MX-2i cp1c: read-only copy of one track's rendered terms into the solo accumulators. AFL = the track's own contribution to the
    // master (a track routed to another track, kind 0, taps its post-fader output instead), PFL = the post-insert pre-fader signal.
    // Delay: AFL via a delayed master edge (kind 2) is time-aligned, PFL and kind 0 are undelayed. Never writes the mix.
    void tapTrack (int slot, const NodeOut& o, int n) noexcept
    {
        const uint8_t mode = tapSnap[(size_t) slot];
        if (mode == 0) return;
        double* L = soloAccL.data();
        double* R = soloAccR.data();
        if (mode == 2) { for (int i = 0; i < n; ++i) { L[i] += o.preL[i]; R[i] += o.preR[i]; } return; }
        if (o.kind == 0) { for (int i = 0; i < n; ++i) { L[i] += o.postL[i]; R[i] += o.postR[i]; } return; }
        addMasterTerms (o, L, R, n);
    }

    // R12b-resampling-b: read-only copy of one track's post-fader output of this segment into its record tap buffer at recOff.
    // A track routed to another track (kind 0: a track into a bus, a bus into a bus) gives its post-fader output, late by its own
    // PDC position autoPost; a master-bound track gives its contribution to the master (the same terms the master sums, so its
    // delayed master edge aligns it with the master: late by pdcTotal). Controller::recordTapLatency says which. Audio thread
    // (serial push or after the parallel join); no allocation, no wait.
    void recordTap (const Track& tr, const NodeOut& o, int n) noexcept
    {
        const int s = tr.slot;
        if (s < 0 || s >= kMaxTracks || recSnap[(size_t) s] == 0) return;
        float* L = recOut.data() + (size_t) s * 2 * kMaxBlock + (size_t) recOff;
        float* R = L + kMaxBlock;
        if (o.kind == 0)
        {
            std::memcpy (L, o.postL, sizeof (float) * (size_t) n);
            std::memcpy (R, o.postR, sizeof (float) * (size_t) n);
            return;
        }
        double* aL = recAccL.data();
        double* aR = recAccR.data();
        std::memset (aL, 0, sizeof (double) * (size_t) n);
        std::memset (aR, 0, sizeof (double) * (size_t) n);
        addMasterTerms (o, aL, aR, n);
        for (int i = 0; i < n; ++i) { L[i] = (float) aL[i]; R[i] = (float) aR[i]; }
    }

    // One sidechain key edge for this block: the source's post-fader output, delayed by the edge's PDC delay through the
    // source's post ring (written by renderTrack this block; DelayRing::read is const, so several keyed nodes may read it at
    // once), or copied as is. Audio thread or the worker rendering the keyed node; no allocation, no wait.
    static void fillKey (const Track::KeyEdge& e, const Track& src, const NodeOut& so, int n) noexcept
    {
        if (e.l == nullptr || e.r == nullptr) return;
        if (e.delay > 0 && src.ringPost) { src.ringPost->read (e.l, e.r, n, e.delay); return; }
        std::memcpy (e.l, so.postL, sizeof (float) * (size_t) n);
        std::memcpy (e.r, so.postR, sizeof (float) * (size_t) n);
    }

    // One follower edge for this block: the source's post-fader samples at source content c0 .. c0 + n - 1 feed the cell peak;
    // every finished 32-sample cell updates the envelope and writes its value to the ring. Called exactly once per block per
    // edge (serial: by the source after it rendered; parallel: by the target node). Audio thread or that worker; no allocation,
    // no wait. A content jump (start, locate, loop wrap) restarts the cell; play from stop and locate (a new followEpoch) also
    // reset the envelope, so live playback and an offline render from the same position agree.
    void followDetect (const Track::FollowEdge& e, const NodeOut& so, int n, int64_t c0) noexcept
    {
        if (e.st == nullptr || n <= 0) return;
        FollowState& s = *e.st;
        const uint32_t ep = followEpoch;
        if (s.epoch != ep) { s.epoch = ep; s.env = 0.0; s.next = INT64_MIN; }
        if (c0 != s.next)
        {
            s.acc = 0.0f;
            s.put (floorDiv (c0, kFollowGrid), followUnipolar (s.env)); // the cell the jump lands in plays the held envelope
        }
        int64_t c = c0;
        for (int i = 0; i < n; ++i, ++c)
        {
            const float x = std::max (std::fabs (so.postL[i]), std::fabs (so.postR[i]));
            if (x > s.acc && x <= 1000.0f) s.acc = x; // NaN / inf never enter the envelope
            if ((c + 1) % kFollowGrid == 0)          // end of a cell (c + 1 is a multiple of 32 on either side of 0)
            {
                const double det = s.acc;
                s.env = det > s.env ? det + e.a * (s.env - det) : det + e.r * (s.env - det);
                s.acc = 0.0f;
                s.put (floorDiv (c + 1, kFollowGrid), followUnipolar (s.env));
            }
        }
        s.next = c0 + n;
    }

    // Follower sum on `prop` at the target's content sample c: sum of depth * response(out) and the tightest lo / hi.
    // false = no follower on `prop`. Read-only on the edge state; same thread as followDetect for this node.
    static bool followSum (const Track& tr, uint8_t prop, int64_t c, double& sum, double& lo, double& hi) noexcept
    {
        Track::FollowEdge want;
        want.prop = prop;
        return followSum (tr.followIn, want, c, sum, lo, hi);
    }
    // Same for the target of `want` (prop, and pos / param for insert targets) among `edges`.
    static bool followSum (const std::vector<Track::FollowEdge>& edges, const Track::FollowEdge& want, int64_t c, double& sum, double& lo, double& hi) noexcept
    {
        bool any = false;
        sum = 0.0; lo = 0.0; hi = 1.0;
        const int64_t k = floorDiv (c, kFollowGrid);
        for (const auto& e : edges)
        {
            if (! e.sameTarget (want) || e.st == nullptr) continue;
            any = true;
            double x = e.st->get (k);
            if (e.bipolar) x = 2.0 * x - 1.0;
            const double ax = std::fabs (x);
            const double y = e.curve == 1 ? ax * ax : e.curve == 2 ? std::sqrt (ax) : ax;
            sum += (double) e.depth * (x < 0.0 ? -y : y);
            lo = std::max (lo, (double) e.lo);
            hi = std::min (hi, (double) e.hi);
        }
        if (hi < lo) hi = lo;
        return any;
    }

    // Serial push of one rendered track: pre sends, post sends, then the main output (a later track's bus or the master), the same
    // additions in the same order as the engine before DAW-MC2.
    void pushTrack (const Graph* g, size_t ti, const Targets& tg, const NodeOut& o, double* L, double* R, int n, bool useInserts,
                    const NodeScratch& sc)
    {
        const auto& tr = g->tracks[ti];
        if (tr.routed)
        {
            const float audibleMul = tg.audible[tr.slot] ? 1.0f : 0.0f;
            for (auto& sd : tr.sends)
                if (! sd.post && sd.to > (int) ti && sd.to < (int) g->tracks.size())
                    addEdge (busL ((size_t) sd.to), busR ((size_t) sd.to), o.preL, o.preR, sd.level * audibleMul,
                             useInserts ? tr.ringPre.get() : nullptr, sd.delay, sc, n);
            for (auto& sd : tr.sends)
                if (sd.post && sd.to > (int) ti && sd.to < (int) g->tracks.size())
                    addEdge (busL ((size_t) sd.to), busR ((size_t) sd.to), o.postL, o.postR, sd.level,
                             useInserts ? tr.ringPost.get() : nullptr, sd.delay, sc, n);
            if (tr.outTo > (int) ti && tr.outTo < (int) g->tracks.size())
                addEdge (busL ((size_t) tr.outTo), busR ((size_t) tr.outTo), o.postL, o.postR, 1.0f,
                         useInserts ? tr.ringPost.get() : nullptr, tr.outDelay, sc, n);
        }
        if (g->masterFormat == 0) addMasterTerms (o, L, R, n); // a surround master takes the terms in mixGraph (addMasterTermsWide)
    }

    // Adds one routing edge (send or main output into a later track's bus) scaled by k. DAW-E6: an edge with a compensating
    // delay reads its sender's ring (written by renderTrack this block) through the node's float scratch; without one it reads
    // the sender's block directly (the additions are the same as before PDC, so plain graphs stay bit-exact: x * 1.0f == x).
    static void addEdge (double* dl, double* dr, const float* sl, const float* sr, float k, const mmpdc::DelayRing* ring,
                         int32_t delay, const NodeScratch& sc, int n) noexcept
    {
        if (ring != nullptr && delay > 0)
        {
            ring->read (sc.sl, sc.sr, n, delay);
            sl = sc.sl;
            sr = sc.sr;
        }
        for (int i = 0; i < n; ++i) { dl[i] += sl[i] * k; dr[i] += sr[i] * k; }
    }

    static void addMasterTerms (const NodeOut& o, double* L, double* R, int n)
    {
        switch (o.kind)
        {
            case 1: for (int i = 0; i < n; ++i) { L[i] += o.postL[i]; R[i] += o.postR[i]; } break;
            case 2: for (int i = 0; i < n; ++i) { L[i] += o.dL[i]; R[i] += o.dR[i]; } break;
            case 3:
                for (int i = 0; i < n; ++i)
                {
                    L[i] += o.postL[i]; // same two additions per sample, same order as the plain stereo path always made
                    L[i] += o.dL[i];
                    R[i] += o.postR[i];
                    R[i] += o.dR[i];
                }
                break;
            default: break;
        }
    }

    // DAW-MC2 parallel run (audio thread): publish the run, wake the workers, take part, then sum the master in ascending track
    // index. The audio thread claims and renders every node no worker has claimed, so it only ever waits (spins) for nodes a
    // worker is already rendering: the one documented exception to the no-waiting rule (spec section 2), measured as join time.
    void mixParallel (const Graph* g, std::array<SlotState, kMaxTracks>& st, const Targets& tg, double* L, double* R, int n,
                      int64_t pos0, bool useInserts, bool tap = false)
    {
        if (++mcGen == 0) mcGen = 1;
        const uint32_t gen = mcGen;
        mcRun.g = g; mcRun.st = &st; mcRun.tg = &tg; mcRun.n = n; mcRun.pos0 = pos0; mcRun.useInserts = useInserts;
        const int levels = std::min (g->mcLevels(), kMaxTracks);
        for (int l = 0; l < std::max (levels, mcPrevLevels); ++l)
        {
            uint64_t start = 0, size = 0;
            if (l < levels)
            {
                start = g->mcLevelStart[(size_t) l];
                size = (uint64_t) g->mcLevelStart[(size_t) l + 1] - start;
            }
            mcDone[(size_t) l].store (0, std::memory_order_relaxed);
            mcClaim[(size_t) l].store (((uint64_t) gen << 32) | (start << 16) | (size << 8), std::memory_order_release);
        }
        mcPrevLevels = levels;
        mcLevelCount.store (levels, std::memory_order_relaxed);
        mcCurrent.store (gen, std::memory_order_release);
        workerHost->wake();
        const uint64_t spun = mcParticipate (gen, 0, levels);
        mcRuns.fetch_add (1, std::memory_order_relaxed);
        mcJoinNs.fetch_add (spun, std::memory_order_relaxed);
        if (mcWorstReset.exchange (false, std::memory_order_acq_rel)) mcWorstJoinNs.store (0, std::memory_order_relaxed);
        if (spun > mcWorstJoinNs.load (std::memory_order_relaxed)) mcWorstJoinNs.store (spun, std::memory_order_relaxed);
        // Master followers: every source node is finished; detected here exactly once per block (the serial path does it in
        // mixGraph right after the source rendered).
        for (const auto& e : g->masterFollow) followDetect (e, mcNodes[(size_t) e.from], n, pos0 - g->tracks[(size_t) e.from].autoPost);
        if (g->masterFormat == 0)
            for (size_t ti = 0; ti < g->tracks.size(); ++ti) addMasterTerms (mcNodes[ti], L, R, n);
        else
        {
            for (size_t ti = 0; ti < g->tracks.size(); ++ti) addMasterTermsWide (g, ti, st, mcNodes[ti], n);
            surroundFold (g, L, R, n);
        }
        if (tap)
            for (size_t ti = 0; ti < g->tracks.size(); ++ti) tapTrack (g->tracks[ti].slot, mcNodes[ti], n);
        if (recAny && g == cur)
            for (size_t ti = 0; ti < g->tracks.size(); ++ti) recordTap (g->tracks[ti], mcNodes[ti], n);
    }

    static void mcRelax() noexcept
    {
#if MM_HAS_MXCSR
        _mm_pause();
#endif
    }

    // Claims and renders nodes level by level. Returns the ns spent waiting at level barriers. A worker returns as soon as the
    // run's generation is gone; it touches mcRun / the graph only after winning a claim (the run is then still live).
    uint64_t mcParticipate (uint32_t gen, int p, int levels) noexcept
    {
        uint64_t spun = 0, nodes = 0;
        const bool audio = p == 0;
        for (int l = 0; l < levels; ++l)
        {
            auto& c = mcClaim[(size_t) l];
            uint32_t size = 0;
            bool gone = false;
            for (;;)
            {
                uint64_t v = c.load (std::memory_order_acquire);
                if ((uint32_t) (v >> 32) != gen) { gone = true; break; }
                size = (uint32_t) ((v >> 8) & 0xffu);
                const uint32_t idx = (uint32_t) (v & 0xffu);
                if (idx >= size) break;
                if (! c.compare_exchange_weak (v, v + 1, std::memory_order_acq_rel, std::memory_order_acquire)) continue;
                mcNode (mcRun.g->mcOrder[(size_t) ((v >> 16) & 0xffu) + idx], p);
                ++nodes;
                mcDone[(size_t) l].fetch_add (1, std::memory_order_acq_rel);
            }
            if (gone) break;
            if (mcDone[(size_t) l].load (std::memory_order_acquire) < size)
            {
                const auto t0 = std::chrono::steady_clock::now();
                while (mcDone[(size_t) l].load (std::memory_order_acquire) < size)
                {
                    if (! audio && mcCurrent.load (std::memory_order_acquire) != gen) { gone = true; break; }
                    mcRelax();
                }
                spun += nsSince (t0);
                if (gone) break;
            }
        }
        if (nodes > 0) (audio ? mcNodesAudio : mcNodesWorkers).fetch_add (nodes, std::memory_order_relaxed);
        return spun;
    }

    // Pull: sum this track's inputs in the stored (serial push) order into its own bus slot, then render it into its NodeOut.
    void mcNode (int ti, int p) noexcept
    {
        const McRun& r = mcRun;
        const auto& tr = r.g->tracks[(size_t) ti];
        PerfScope perf (*this, tr.slot, p, r.n); // DAW-E6c
        const double* bl = nullptr;
        const double* br = nullptr;
        const int n = r.n;
        if (tr.hasInput)
        {
            double* dl = busL ((size_t) ti);
            double* dr = busR ((size_t) ti);
            std::memset (dl, 0, sizeof (double) * (size_t) n);
            std::memset (dr, 0, sizeof (double) * (size_t) n);
            for (const auto& e : tr.inputs)
            {
                const NodeOut& so = mcNodes[(size_t) e.from];
                const auto& sender = r.g->tracks[(size_t) e.from];
                if (e.kind == 0)
                {
                    const float k = e.level * (r.tg->audible[sender.slot] ? 1.0f : 0.0f);
                    addEdge (dl, dr, so.preL, so.preR, k, r.useInserts ? sender.ringPre.get() : nullptr, e.delay, mcScratch[(size_t) p], n);
                }
                else
                    addEdge (dl, dr, so.postL, so.postR, e.kind == 1 ? e.level : 1.0f, r.useInserts ? sender.ringPost.get() : nullptr,
                             e.delay, mcScratch[(size_t) p], n);
            }
            bl = dl;
            br = dr;
        }
        // Keys: every source is in an earlier level (finished; its NodeOut and ring are kept for the whole block).
        if (r.useInserts)
            for (const auto& e : tr.keyIn) fillKey (e, r.g->tracks[(size_t) e.from], mcNodes[(size_t) e.from], n);
        for (const auto& e : tr.followIn) followDetect (e, mcNodes[(size_t) e.from], n, r.pos0 - r.g->tracks[(size_t) e.from].autoPost);
        renderTrack (r.g, (size_t) ti, *r.st, *r.tg, n, r.pos0, r.useInserts, mcScratch[(size_t) p], mcNodes[(size_t) ti], bl, br);
    }

    // Renders one track of `g` into `o` (sources -> trim -> pan/polarity -> inserts -> fader, meters). `bl/br` = its summed bus
    // input or nullptr. Touches only this track's slot state, chain, fault flag and meter ring, plus `sc` and `o`: several tracks
    // of one level may run on different threads at once.
    void renderTrack (const Graph* g, size_t ti, std::array<SlotState, kMaxTracks>& st, const Targets& tg, int n, int64_t pos0,
                      bool useInserts, const NodeScratch& sc, NodeOut& o, const double* bl, const double* br)
    {
        float* mono = sc.mono;
        const float step = 1.0f / (float) kSlewSamples;
        o.kind = 0;
        {
            auto& tr = g->tracks[ti];
            std::memset (mono, 0, sizeof (float) * (size_t) n);
            float* sl = sc.sl;
            float* sr = sc.sr;
            bool stereo = false; // some audio clip overlaps this block (or a stereo instrument source plays, DAW-E3b)
            if (tr.instrument)
                for (int source = 0; source < segmentSourceCount; ++source)
                    if (segmentSources[(size_t) source] == tr.instrument.get())
                    {
                        renderSegmentSource (source, n); // DAW-MC2b: a deferred (single-user) source renders in this node
                        if (segmentStereo[(size_t) source] != 0)
                        {
                            std::copy_n (sourceScratch.data() + (size_t) source * kMaxBlock, n, sl);
                            std::copy_n (sourceScratchR.data() + (size_t) source * kMaxBlock, n, sr);
                            stereo = true;
                        }
                        else std::copy_n (sourceScratch.data() + (size_t) source * kMaxBlock, n, mono);
                        break;
                    }
            for (auto& c : tr.clips)
            {
                if (c.start >= pos0 + n) break; // sorted by start
                if (c.source == Source::Audio)
                {
                    if (c.start + c.length <= pos0) continue;
                    if (! stereo)
                    {
                        std::memset (sl, 0, sizeof (float) * (size_t) n);
                        std::memset (sr, 0, sizeof (float) * (size_t) n);
                        stereo = true;
                    }
                    fillAudio (c, pos0, n, sl, sr);
                }
                else
                    fillClip (c, pos0, n, mono);
            }
            auto& s = st[(size_t) tr.slot];
            const float tgG = tg.gain[tr.slot], tgP = tg.pan[tr.slot];
            // DAW-E7c automation: an automated value replaces the glide target of its sample (the slew still runs); a node without
            // lanes uses the static targets exactly as before. Pan and dry/wet act before the inserts (content at pos - autoPre),
            // the fader after them (pos - autoPost). Volume = dB added to the strip gain (0 while muted: tgG is 0 then).
            Automation* au = autoFor (g);
            const int lv = au != nullptr ? au->vol[(size_t) tr.slot] : -1;
            const int lp = au != nullptr ? au->pan[(size_t) tr.slot] : -1;
            double gv = std::numeric_limits<double>::quiet_NaN();
            float gk = tgG;
            // EP-2 followers: value = clamp(lo, hi, centre + sum) in the normalised range (volume -60..24 dB, pan -1..1); the
            // centre is the lane value at that content sample, else 0 dB / the static pan. Tracks without followers: unchanged.
            bool folVol = false, folPan = false;
            for (const auto& e : tr.followIn) { if (e.prop == 0) folVol = true; else if (e.prop == 1) folPan = true; }
            auto gainT = [&] (int i) -> float
            {
                if (lv < 0 && ! folVol) return tgG;
                const int64_t c = pos0 + i - tr.autoPost;
                double v = lv >= 0 ? au->value (lv, c) : 0.0;
                if (folVol)
                {
                    double sum = 0.0, lo = 0.0, hi = 1.0;
                    followSum (tr, 0, c, sum, lo, hi);
                    v = -60.0 + 84.0 * std::clamp ((v + 60.0) / 84.0 + sum, lo, hi);
                }
                if (! (v == gv)) { gv = v; gk = (float) std::clamp ((double) tgG * std::pow (10.0, v / 20.0), 0.0, (double) kMaxGain); }
                return gk;
            };
            auto panT = [&] (int i) -> float
            {
                if (! folPan) return lp < 0 ? tgP : (float) std::clamp (au->value (lp, pos0 + i - tr.autoPre), -1.0, 1.0);
                const int64_t c = pos0 + i - tr.autoPre;
                const double p = lp >= 0 ? std::clamp (au->value (lp, c), -1.0, 1.0) : (double) tgP;
                double sum = 0.0, lo = 0.0, hi = 1.0;
                followSum (tr, 1, c, sum, lo, hi);
                return (float) (2.0 * std::clamp ((p + 1.0) / 2.0 + sum, lo, hi) - 1.0);
            };
            const float* mixc[kAutoPositions] {};
            const bool hasMix = sc.mix != nullptr && fillMix (au, tr.slot, pos0, tr.autoPre, n, sc.mix, mixc);
            // DAW-E7c2: parameter lanes, same content alignment as dry/wet; insert followers read the same content grid.
            const ParamCtx prmCtx { au, pos0, tr.autoPre, sc.prm, &g->tempo, &tr.followIn, hasInsertFollower (tr.followIn) };
            // Sidechain keys of this track's chain, already filled for this block (serial: by the source's fillKeys; parallel: by
            // mcNode). Stack only; null positions key from their own input.
            mmdsp::KeyIn keyArr[mmdsp::kMaxInserts] {};
            const bool hasKeys = useInserts && ! tr.keyIn.empty();
            if (hasKeys)
                for (auto& e : tr.keyIn)
                    if (e.pos >= 0 && e.pos < mmdsp::kMaxInserts) keyArr[e.pos] = mmdsp::KeyIn { e.l, e.r };
            const mmdsp::KeyIn* keys = hasKeys ? keyArr : nullptr;
            // MX-1b2 input trim: the track's own sources (instrument, MIDI, audio clips) are scaled before pan and the insert chain.
            // A trim of exactly 1 (0 dB, the default) skips this block, so untrimmed graphs stay bit-exact. No allocation, no waiting.
            if (s.trim != 1.0f || tg.trim[tr.slot] != 1.0f)
            {
                const float tgT = tg.trim[tr.slot];
                for (int i = 0; i < n; ++i)
                {
                    if (s.trim != tgT)
                    {
                        const float d = tgT - s.trim;
                        const float ts = step * 4.0f; // trim spans up to 16x: a proportionally larger slew step
                        s.trim = d > ts ? s.trim + ts : (d < -ts ? s.trim - ts : tgT);
                    }
                    mono[i] *= s.trim;
                    if (stereo) { sl[i] *= s.trim; sr[i] *= s.trim; }
                }
            }
            MeterScope meter { *this, tr.slot, n, useInserts, {} }; // MX-1 cp1: post-fader level, published when the track is done
            if (tr.routed)
            {
                // Routed path (DAW-CARRY-2b): sources + bus input -> pan -> polarity -> inserts (pre-fader) -> pre sends ->
                // fader * folder gain -> post sends -> output (master, a later track, or nowhere).
                float* tl = o.preL;
                float* tr2 = o.preR;
                if (! tr.hasInput) bl = br = nullptr;
                const float pol = tr.invert ? -1.0f : 1.0f;
                // DAW-E6: own sources delayed by the bus input's arrival time. The sources are panned first (per-sample balance
                // kept in mono/sl, which are free once read), delayed through the ring, then the bus input is added.
                // A keyed track delayed by a late key has a source delay without a bus input (bl null): same ring, no bus term.
                mmpdc::DelayRing* srcRing = useInserts && tr.srcDelay > 0 && (bl != nullptr || ! tr.keyIn.empty()) ? tr.ringSrc.get() : nullptr;
                for (int i = 0; i < n; ++i)
                {
                    if (const float tP = panT (i); s.pan != tP)
                    {
                        const float d = tP - s.pan;
                        s.pan = d > step ? s.pan + step : (d < -step ? s.pan - step : tP);
                        panGains (s.pan, s.pl, s.pr, lawApplied);
                    }
                    const float bal_l = s.pan > 0.0f ? 1.0f - s.pan : 1.0f, bal_r = s.pan < 0.0f ? 1.0f + s.pan : 1.0f;
                    double a = mono[i] * s.pl, b = mono[i] * s.pr;
                    if (stereo) { a += sl[i] * bal_l; b += sr[i] * bal_r; }
                    if (srcRing != nullptr)
                    {
                        tl[i] = (float) a;
                        tr2[i] = (float) b;
                        mono[i] = bal_l;
                        sl[i] = bal_r;
                        continue;
                    }
                    if (bl != nullptr) { a += bl[i] * bal_l; b += br[i] * bal_r; }
                    tl[i] = (float) (a * pol);
                    tr2[i] = (float) (b * pol);
                }
                if (srcRing != nullptr)
                {
                    srcRing->write (tl, tr2, n);
                    srcRing->read (tl, tr2, n, tr.srcDelay);
                    if (bl != nullptr)
                        for (int i = 0; i < n; ++i)
                        {
                            tl[i] = (float) (((double) tl[i] + bl[i] * mono[i]) * pol);
                            tr2[i] = (float) (((double) tr2[i] + br[i] * sl[i]) * pol);
                        }
                    else
                        for (int i = 0; i < n; ++i) { tl[i] = (float) ((double) tl[i] * pol); tr2[i] = (float) ((double) tr2[i] * pol); }
                }
                if (useInserts && nodeActive (tr.slot)) guardedChain (tr.slot, tl, tr2, n, false, hasMix ? mixc : nullptr, &prmCtx, keys);
                // tl/tr2 now hold the pre-fader signal (pre sends read it); the fader writes the post-fader copy.
                for (int i = 0; i < n; ++i)
                {
                    if (const float tG = gainT (i); s.gain != tG)
                    {
                        const float d = tG - s.gain;
                        s.gain = d > step ? s.gain + step : (d < -step ? s.gain - step : tG);
                    }
                    const float k = s.gain * tr.folderGain;
                    o.postL[i] = tl[i] * k;
                    o.postR[i] = tr2[i] * k;
                    meter.acc.add (o.postL[i], o.postR[i]);
                    meter.acc.addPre (tl[i], tr2[i]);
                }
                o.kind = tr.outTo == -1 ? 1 : 0;
                if (useInserts)
                {
                    // DAW-E6: history for the delayed edges (read by pushTrack / the pulling node), and the delayed master term.
                    if (tr.ringPre) tr.ringPre->write (tl, tr2, n);
                    if (tr.ringPost)
                    {
                        tr.ringPost->write (o.postL, o.postR, n);
                        if (tr.outTo == -1 && tr.outDelay > 0)
                        {
                            tr.ringPost->read (sl, sr, n, tr.outDelay);
                            for (int i = 0; i < n; ++i) { o.dL[i] = sl[i]; o.dR[i] = sr[i]; }
                            o.kind = 2;
                        }
                    }
                }
                return;
            }
            if (useInserts && nodeActive (tr.slot))
            {
                // Insert path (DAW-C8): pan, then the insert chain (pre-fader), then the fader gain.
                float* tl = o.preL;
                float* tr2 = o.preR;
                for (int i = 0; i < n; ++i)
                {
                    if (const float tP = panT (i); s.pan != tP)
                    {
                        const float d = tP - s.pan;
                        s.pan = d > step ? s.pan + step : (d < -step ? s.pan - step : tP);
                        panGains (s.pan, s.pl, s.pr, lawApplied);
                    }
                    tl[i] = mono[i] * s.pl;
                    tr2[i] = mono[i] * s.pr;
                    if (stereo)
                    {
                        tl[i] += sl[i] * (s.pan > 0.0f ? 1.0f - s.pan : 1.0f);
                        tr2[i] += sr[i] * (s.pan < 0.0f ? 1.0f + s.pan : 1.0f);
                    }
                }
                guardedChain (tr.slot, tl, tr2, n, false, hasMix ? mixc : nullptr, &prmCtx, keys);
                for (int i = 0; i < n; ++i)
                {
                    if (const float tG = gainT (i); s.gain != tG)
                    {
                        const float d = tG - s.gain;
                        s.gain = d > step ? s.gain + step : (d < -step ? s.gain - step : tG);
                    }
                    const double ol = (double) tl[i] * s.gain, orr = (double) tr2[i] * s.gain;
                    o.dL[i] = ol;
                    o.dR[i] = orr;
                    meter.acc.add (ol, orr);
                    meter.acc.addPre (tl[i], tr2[i]);
                }
                o.kind = 2;
                return;
            }
            const bool pfl = tapSnap[(size_t) tr.slot] == 2;
            for (int i = 0; i < n; ++i)
            {
                if (const float tG = gainT (i); s.gain != tG)
                {
                    const float d = tG - s.gain;
                    s.gain = d > step ? s.gain + step : (d < -step ? s.gain - step : tG);
                }
                if (const float tP = panT (i); s.pan != tP)
                {
                    const float d = tP - s.pan;
                    s.pan = d > step ? s.pan + step : (d < -step ? s.pan - step : tP);
                    panGains (s.pan, s.pl, s.pr, lawApplied);
                }
                const float v = mono[i] * s.gain;
                double ml = v * s.pl, mr = v * s.pr;
                double pml = (double) mono[i] * s.pl, pmr = (double) mono[i] * s.pr; // pre-fader meter tap (same pan, no gain)
                // Stereo audio keeps its image: the pan control is a balance (the louder side stays at unity), so centre,
                // unity gain and unity clip gain give back the decoded samples bit for bit.
                o.postL[i] = v * s.pl; // the master adds this term, then (stereo) the next one: the same additions as before
                o.postR[i] = v * s.pr;
                if (pfl) // MX-2i cp1c: pre-fader copy for the PFL solo tap, written to buffers this path leaves unused (after the main terms)
                {
                    float pl2 = mono[i] * s.pl, pr2 = mono[i] * s.pr;
                    if (stereo)
                    {
                        pl2 += sl[i] * (s.pan > 0.0f ? 1.0f - s.pan : 1.0f);
                        pr2 += sr[i] * (s.pan < 0.0f ? 1.0f + s.pan : 1.0f);
                    }
                    o.preL[i] = pl2;
                    o.preR[i] = pr2;
                }
                if (stereo)
                {
                    const double al = sl[i] * s.gain * (s.pan > 0.0f ? 1.0f - s.pan : 1.0f);
                    const double ar = sr[i] * s.gain * (s.pan < 0.0f ? 1.0f + s.pan : 1.0f);
                    o.dL[i] = al;
                    o.dR[i] = ar;
                    ml += al;
                    mr += ar;
                    pml += sl[i] * (s.pan > 0.0f ? 1.0f - s.pan : 1.0f);
                    pmr += sr[i] * (s.pan < 0.0f ? 1.0f + s.pan : 1.0f);
                }
                meter.acc.add (ml, mr);
                meter.acc.addPre (pml, pmr);
            }
            o.kind = stereo ? 3 : 1;
        }
    }

    // MU-7b: metronome clicks planned on the control side (integer timeline samples). Stateless and allocation-free: every burst is a pure
    // function of (position - click sample), so a locate or a loop jump replays it correctly and the callback only reads the immutable list.
    void addClicks (const Graph* g, double* L, double* R, int n, int64_t pos0) const
    {
        if (g->clicks.empty()) return;
        const int64_t len = (int64_t) (kClickSeconds * rate);
        const auto first = std::upper_bound (g->clicks.begin(), g->clicks.end(), pos0 - len,
                                             [] (int64_t v, const ClickEvt& c) { return v < c.sample; });
        for (auto it = first; it != g->clicks.end() && it->sample < pos0 + n; ++it)
        {
            const double amp = it->level == 0 ? 1.0 : (it->level == 1 ? 0.7 : 0.4);
            const double hz = it->level == 0 ? 1600.0 : 1000.0;
            const int64_t a = std::max<int64_t> (it->sample, pos0), b = std::min<int64_t> (it->sample + len, pos0 + n);
            for (int64_t p = a; p < b; ++p)
            {
                const double t = (double) (p - it->sample);
                const double v = amp * (double) g->clickGain * std::exp (-t * 6.0 / (double) len) * std::sin (6.283185307179586 * hz * t / rate);
                L[p - pos0] += v;
                R[p - pos0] += v;
            }
        }
    }

    void snapStates (const Targets& tg)
    {
        for (int i = 0; i < kMaxTracks; ++i)
        {
            auto& st = state[(size_t) i];
            st.gain = tg.gain[i];
            st.pan = tg.pan[i];
            st.trim = tg.trim[i];
            panGains (st.pan, st.pl, st.pr, lawApplied);
            st.sur.primed = false; // R12b: stopped: the next play starts at its targets
        }
    }

    void renderSegment (float* outL, float* outR, int n, int64_t outputSample, int blockOff)
    {
        double* L = accL.data();
        double* R = accR.data();
        std::memset (L, 0, sizeof (double) * (size_t) n);
        std::memset (R, 0, sizeof (double) * (size_t) n);
        prepareMonoSources (n, outputSample);
        Targets tg;
        computeTargets (tg);
        for (int i = 0; i < kMaxTracks; ++i)
            if (slots[(size_t) i].snap.exchange (false, std::memory_order_relaxed))
            {
                state[(size_t) i].gain = tg.gain[i];
                state[(size_t) i].pan = tg.pan[i];
                state[(size_t) i].trim = tg.trim[i];
                panGains (state[(size_t) i].pan, state[(size_t) i].pl, state[(size_t) i].pr, lawApplied);
                state[(size_t) i].sur.primed = false; // R12b: the surround ramp jumps with the rest of the slot
            }
        if (cur != nullptr && cur->panLaw != lawApplied) // MX-4: the current graph carries another pan law: recompute every slot once
        {
            lawApplied = cur->panLaw;
            for (auto& st : state) panGains (st.pan, st.pl, st.pr, lawApplied);
        }
        if (cur != nullptr && cur->masterFormat != surFormatApplied) // R12b: another master format: every surround ramp snaps
        {
            surFormatApplied = cur->masterFormat;
            for (auto& st : state) st.sur.primed = false;
        }
        // MX-2i cp1c: snapshot the solo taps once per segment (before any worker is released); only the current graph is tapped.
        bool tapAny = false;
        for (int i = 0; i < kMaxTracks; ++i)
        {
            tapSnap[(size_t) i] = slots[(size_t) i].tapMode.load (std::memory_order_relaxed);
            tapAny = tapAny || tapSnap[(size_t) i] != 0;
        }
        tapAny = tapAny && playing && cur != nullptr;
        recOff = blockOff; // R12b-resampling-b: record taps write this segment at its block offset
        if (tapAny)
        {
            std::memset (soloAccL.data(), 0, sizeof (double) * (size_t) n);
            std::memset (soloAccR.data(), 0, sizeof (double) * (size_t) n);
        }
        if (playing)
        {
            if (cur != nullptr && old == nullptr) mixGraph (cur, state, tg, L, R, n, playhead, true, tapAny);
            else if (cur != nullptr)
            {
                const auto tf = std::chrono::steady_clock::now(); // stall attribution: a crossfade block counts as "graph swap"
                AddNs fadeTimer { acSwap, tf };
                // Fading: render the old graph from a copy of the state so the shared smoothing advances once.
                std::array<SlotState, kMaxTracks>& copy = fadeCopy; // member: SlotState carries the surround ramp (too big for the stack)
                copy = state;
                double* xl = scratchL.data();
                double* xr = scratchR.data();
                std::memset (xl, 0, sizeof (double) * (size_t) n);
                std::memset (xr, 0, sizeof (double) * (size_t) n);
                mixGraph (old, copy, tg, xl, xr, n, playhead, false); // the outgoing graph is dry: insert state advances once
                mixGraph (cur, state, tg, L, R, n, playhead, true, tapAny);
                for (int i = 0; i < n; ++i)
                {
                    const int k = fadePos + i;
                    const double w = k >= kCrossfadeSamples ? 1.0 : (double) (k + 1) / (double) kCrossfadeSamples;
                    L[i] = L[i] * w + xl[i] * (1.0 - w);
                    R[i] = R[i] * w + xr[i] * (1.0 - w);
                }
            }
            playhead += n;
        }
        else
            snapStates (tg);
        finishMonoSources (n);
        if (tapAny)
        {
            if (! soloBlockActive) // first tapped segment of this block: earlier segments of the block carry silence
            {
                std::memset (soloOutL.data(), 0, sizeof (float) * kMaxBlock);
                std::memset (soloOutR.data(), 0, sizeof (float) * kMaxBlock);
                soloBlockActive = true;
            }
            for (int i = 0; i < n; ++i)
            {
                soloOutL[(size_t) (blockOff + i)] = (float) soloAccL[(size_t) i];
                soloOutR[(size_t) (blockOff + i)] = (float) soloAccR[(size_t) i];
            }
        }
        if (old != nullptr)
        {
            fadePos += n;
            if (fadePos >= kCrossfadeSamples) { old = nullptr; oldGen.store (0); autoOld = nullptr; oldAutoSerial.store (0); }
        }
        // master: per-sample glide, then output
        AddNs outTimer { acOut, std::chrono::steady_clock::now() };
        const float step = 1.0f / (float) kSlewSamples;
        const float mt = std::clamp (masterGain.load (std::memory_order_relaxed), 0.0f, kMaxGain);
        if (! playing) masterState.gain = mt;
        // DAW-E7c master lanes (only while playing): the master content is late by the graph's PDC total; the playhead has
        // already moved past this segment, so its first sample is playhead - n.
        Automation* am = playing && cur != nullptr ? autoCur : nullptr;
        const int lmv = am != nullptr ? am->vol[(size_t) kMaxTracks] : -1;
        const int64_t mpos0 = playhead - n - (cur != nullptr ? cur->pdcTotal : 0);
        // EP-2 master followers (only while playing, like the lanes): every source track is earlier than the master and its
        // content is not later than the master's (pdcTotal covers every track's latency), so E[k] is written before it is read.
        const std::vector<Track::FollowEdge>* mfol = playing && cur != nullptr && ! cur->masterFollow.empty() ? &cur->masterFollow : nullptr;
        bool mfVol = false;
        if (mfol != nullptr) for (const auto& e : *mfol) if (e.prop == 0) mfVol = true;
        double mv = std::numeric_limits<double>::quiet_NaN();
        float mk = mt;
        for (int i = 0; i < n; ++i)
        {
            float tM = mt;
            if (lmv >= 0 || mfVol)
            {
                double v = lmv >= 0 ? am->value (lmv, mpos0 + i) : 0.0;
                if (mfVol)
                {
                    double sum = 0.0, lo = 0.0, hi = 1.0;
                    Track::FollowEdge want;
                    followSum (*mfol, want, mpos0 + i, sum, lo, hi);
                    v = -60.0 + 84.0 * std::clamp ((v + 60.0) / 84.0 + sum, lo, hi);
                }
                if (! (v == mv)) { mv = v; mk = (float) std::clamp ((double) mt * std::pow (10.0, v / 20.0), 0.0, (double) kMaxGain); }
                tM = mk;
            }
            if (masterState.gain != tM)
            {
                const float d = tM - masterState.gain;
                masterState.gain = d > step ? masterState.gain + step : (d < -step ? masterState.gain - step : tM);
            }
            outL[i] = (float) (L[i] * (double) masterState.gain); // the one rounding to float on the master path
            outR[i] = (float) (R[i] * (double) masterState.gain);
        }
        if (playing && nodeActive (kMaxTracks))
        {
            PerfScope perf (*this, kMaxTracks, -1, n); // DAW-E6c
            const float* mixc[kAutoPositions] {};
            const bool hasMix = fillMix (am, kMaxTracks, mpos0, 0, n, autoMix (0), mixc);
            const ParamCtx prmCtx { am, mpos0, 0, autoPrm (0), cur != nullptr ? &cur->tempo : nullptr, mfol, mfol != nullptr && hasInsertFollower (*mfol) };
            guardedChain (kMaxTracks, outL, outR, n, true, hasMix ? mixc : nullptr, &prmCtx);
        }
        // Output stage (MX-0 cp5): nothing non-finite or extreme reaches the device; optional DC removal.
        if (badSamples (outL, outR, n))
        {
            outputFaults.fetch_add (1, std::memory_order_relaxed);
            for (int i = 0; i < n; ++i)
            {
                if (! (std::fabs (outL[i]) <= kExtremeSample)) outL[i] = 0.0f;
                if (! (std::fabs (outR[i]) <= kExtremeSample)) outR[i] = 0.0f;
            }
        }
        if (dcBlock.load (std::memory_order_relaxed))
        {
            const double R0 = 1.0 - 6.283185307179586 * 2.0 / rate;
            for (int i = 0; i < n; ++i)
            {
                const double xl = outL[i], xr = outR[i];
                const double yl = xl - dcX[0] + R0 * dcY[0], yr = xr - dcX[1] + R0 * dcY[1];
                dcX[0] = xl; dcX[1] = xr; dcY[0] = yl; dcY[1] = yr;
                outL[i] = (float) yl; outR[i] = (float) yr;
            }
        }
    }

    // One block of at most kMaxBlock frames, cut into segments at command times and at the loop end.
    void renderBlock (float* L, float* R, int n)
    {
        auto td = std::chrono::steady_clock::now();
        drain();
        acDrain += nsSince (td);
        soloBlockActive = false;
        // R12b-resampling-b: snapshot the record taps once per block and start every tapped buffer silent, so frames no segment
        // writes (stopped, slot not in the current graph yet) read as silence. The acquire pairs with the release store made
        // after ensureRecordTaps allocated the buffers.
        recAny = false;
        if (recReady.load (std::memory_order_acquire))
            for (int s = 0; s < kMaxTracks; ++s)
            {
                const bool on = slots[(size_t) s].recTap.load (std::memory_order_acquire);
                recSnap[(size_t) s] = on ? 1 : 0;
                if (! on) continue;
                recAny = true;
                std::memset (recOut.data() + (size_t) s * 2 * kMaxBlock, 0, sizeof (float) * (size_t) n);
                std::memset (recOut.data() + (size_t) s * 2 * kMaxBlock + kMaxBlock, 0, sizeof (float) * (size_t) n);
            }
        int done = 0;
        while (done < n)
        {
            const uint64_t swapsBefore = swapCount.load (std::memory_order_relaxed);
            const auto ta = std::chrono::steady_clock::now();
            applyDue (clockPos + done);
            if (swapCount.load (std::memory_order_relaxed) != swapsBefore) { acSwap += nsSince (ta); swapSeen = true; }
            else acDrain += nsSince (ta);
            if (playing && loopOn && loopEnd > loopStart && playhead >= loopEnd) playhead = loopStart;
            int seg = n - done;
            if (pendingCount > 0) seg = (int) std::min<int64_t> (seg, pending[0].at - (clockPos + done));
            if (playing && loopOn && loopEnd > loopStart) seg = (int) std::min<int64_t> (seg, loopEnd - playhead);
            if (seg < 1) seg = 1; // cannot happen (due commands were applied), kept as a guard against an endless loop
            for (int i = 0; i < seg; ++i) posTag[(size_t) (done + i)] = playing ? playhead + i : -1; // DAW-D16b: timeline sample of each frame
            renderSegment (L + done, R + done, seg, clockPos + done, done);
            done += seg;
        }
        clockPos += n;
        framesDone.fetch_add ((uint64_t) n, std::memory_order_release); // 3589aa: before blocksDone (heavy buffer reuse rule)
        blocksDone.fetch_add (1, std::memory_order_relaxed);
        publish();
    }
};

// ---------------------------------------------------------------------------------------------------------------
// Control side: builds graphs, assigns parameter slots, sends commands, frees graphs the audio thread is done with.
// All methods are for the control thread only.
struct SendSpec
{
    std::string to; // track id (an aux return or bus)
    float level = 1.0f; // linear, 0..kMaxGain
    bool post = false;
};

struct InsertSpec
{
    uint8_t type = 0;
    bool bypass = false;
    float mix = 1.0f;
    std::array<float, mmdsp::kParams> p {};
    // Convolution reverb user impulse response (protocol 28, `ir` field): loaded clip handles (ClipStore, interleaved stereo at
    // the engine rate) and the IR layout. irCh 1 = clip channel 0 is the mono IR; 2 = the clip's L/R are the L->L / R->R IRs;
    // 4 = true stereo, clip = L->L, L->R and irClip2 = R->L, R->R. irCh 0 = no user IR (the built-in IR plays).
    uint32_t irClip = 0, irClip2 = 0;
    uint8_t irCh = 0;
    // Protocol 31 sidechain key (compressor / gate of a track chain only): graph index of an EARLIER track whose post-fader
    // output feeds this position's detector; -1 = none (own input). Checked by Controller::setGraph.
    int key = -1;
};

struct TrackSpec
{
    std::vector<InsertSpec> inserts; // 3589a: built-in chain, index = position (type 0 = empty); used when GraphSpec::chains
    // DAW-CARRY-2b routing. The tracks of a GraphSpec must be in mix order (a track after every track that feeds it).
    std::string outTo;      // "" = master, otherwise the id of a later track (group bus / aux return)
    bool noOutput = false;  // folder: renders nothing to the mix itself
    bool invert = false;    // polarity
    float folderGain = 1.0f; // product of the folder ancestors' gains
    std::vector<SendSpec> sends;
    std::string id;
    float gain = 1.0f, pan = 0.0f, trim = 1.0f; // trim: linear, 0..kMaxTrim (MX-1b2)
    bool mute = false, solo = false;
    std::vector<Clip> clips;
    std::shared_ptr<MonoSource> instrument; // opt-in only; never shared across Engines/offline renders
    // Protocol 33 audio followers on this track's volume (prop 0) / pan (1): `from` = graph index of an EARLIER track,
    // attack / release seconds 0..30, depth -1..1, curve 0..2, lo / hi normalised 0..1 (lo <= hi). Checked by setGraph.
    // Protocol 34: prop 2 = built-in insert dry/wet at chain position `pos`, prop 3 = its parameter `param` with range
    // nmin..nmax (the parameter's own unit, |x| <= kInsertParamBound) and `logScale` (nmin > 0).
    struct FollowSpec
    {
        int from = -1; uint8_t prop = 0; float attack = 0.0f, release = 0.0f; bool bipolar = false; float depth = 0.0f; uint8_t curve = 0; float lo = 0.0f, hi = 1.0f;
        int pos = 0, param = 0; float nmin = 0.0f, nmax = 1.0f; bool logScale = false;
    };
    std::vector<FollowSpec> follow;
    // R12b surround panner of the post-fader pair into a wide master (used only when GraphSpec::masterFormat != 0); degrees /
    // linear as mmsurround::Pan, range-checked by Main parseGraph and sanitised again by the kernel.
    mmsurround::Pan surroundPan;
};

// IMM-objects (protocol 45): a point source fed by the post-fader pair of track `track` (an id in the same GraphSpec).
struct ObjectSpec
{
    std::string id, track;
    mmobject::Object object;
};

struct GraphSpec
{
    float master = 1.0f;
    // R12b: mmsurround::Format of the mix into the master (0 stereo, 1 LCR, 2 5.1, 3 7.1, 4 7.1.4); folded to stereo before the
    // master gain. 0 keeps the stereo path exactly as before.
    uint8_t masterFormat = 0;
    uint8_t panLaw = 1; // MX-4: 0 = 0 dB, 1 = -3 dB (default), 2 = -4.5 dB, 3 = -6 dB
    std::vector<ClickEvt> clicks; // MU-7b metronome (sorted by sample, validated by setGraph); empty = none
    float clickGain = 0.5f;
    // Tempo map for tempo-synced inserts: strictly increasing timeline samples, BPM kMinBpm..kMaxBpm, at most kMaxTempoSegs;
    // empty = none (synced inserts use their manual time/rate).
    std::vector<mmdsp::TempoSeg> tempo;
    std::vector<TrackSpec> tracks;
    // IMM-objects: only with masterFormat != 0 (an object has nowhere to go in a stereo master); empty = none (graph unchanged).
    std::vector<ObjectSpec> objects;
    // 3589a: true = this spec is authoritative for every built-in chain (each track's `inserts` and `masterInserts`, absent
    // positions empty), applied by setGraph. Graphs from the protocol set it (Main parseGraph); a GraphSpec built in C++
    // without it leaves the chains as they are (setInsert only).
    bool chains = false;
    std::vector<InsertSpec> masterInserts;
    // Protocol 34 followers on the master: prop 0 volume, 2 / 3 master insert dry/wet / parameter; `from` = any track.
    std::vector<TrackSpec::FollowSpec> masterFollow;
};

// Value checks of one follower spec (the order rule is checked by the caller). master: pan is not a master target.
inline const char* followSpecError (const TrackSpec::FollowSpec& f, bool master) noexcept
{
    if (f.prop > 3 || (master && f.prop == 1) || f.curve > 2) return "bad follower";
    if (! (f.attack >= 0.0f && f.attack <= 30.0f && f.release >= 0.0f && f.release <= 30.0f && f.depth >= -1.0f && f.depth <= 1.0f
           && f.lo >= 0.0f && f.hi <= 1.0f && f.lo <= f.hi)) return "follower value out of range";
    if (f.prop >= 2 && (f.pos < 0 || f.pos >= mmdsp::kMaxInserts)) return "bad follower";
    if (f.prop == 3)
    {
        if (f.param < 0 || f.param >= mmdsp::kParams) return "bad follower";
        if (! (std::isfinite (f.nmin) && std::isfinite (f.nmax) && f.nmin < f.nmax && f.nmin >= -kInsertParamBound && f.nmax <= kInsertParamBound)
            || (f.logScale && ! (f.nmin > 0.0f))) return "follower value out of range";
    }
    return nullptr;
}

// 3589a: writes one position into an authoritative spec (`@master` or a track id), so a re-publish of the spec (PDC re-plan,
// offline render) carries the live chain. Trailing empty positions are dropped. false = not authoritative or no such track.
inline bool patchSpecInsert (GraphSpec& g, const std::string& id, int pos, const InsertSpec& s)
{
    if (! g.chains || pos < 0 || pos >= mmdsp::kMaxInserts) return false;
    std::vector<InsertSpec>* v = nullptr;
    if (id == "@master") v = &g.masterInserts;
    else
        for (auto& t : g.tracks)
            if (t.id == id) { v = &t.inserts; break; }
    if (v == nullptr) return false;
    if ((int) v->size() <= pos) v->resize ((size_t) pos + 1);
    (*v)[(size_t) pos] = s;
    while (! v->empty() && v->back().type == 0) v->pop_back();
    return true;
}

struct ParamUpdate
{
    std::optional<float> gain, pan, trim;
    std::optional<bool> mute, solo;
    std::optional<uint8_t> tap; // MX-2i cp1c solo bus tap: 0 none, 1 AFL, 2 PFL
};

class Controller
{
public:
    explicit Controller (Engine& e) : engine (e) {}

    // Whole-or-nothing: returns "" on success, otherwise the reason; on error the previous graph stays active and no
    // parameter of a live track has been touched.
    // `cut` (DAW-E6-2): the swap has no crossfade. Only for a graph published before the engine produced any output that
    // matters (an offline render applying its plugin latency before the first frame); live playback always crossfades.
    // A checked follower spec -> its engine edge (one-pole coefficients per 32-sample cell; 0 s = follow at once). Control thread.
    Track::FollowEdge followEdgeOf (const TrackSpec::FollowSpec& f)
    {
        auto coef = [&] (float sec) { return sec > 0.0f ? std::exp (-(double) kFollowGrid / ((double) sec * engine.sampleRate())) : 0.0; };
        Track::FollowEdge e;
        e.from = f.from; e.prop = f.prop; e.a = coef (f.attack); e.r = coef (f.release); e.bipolar = f.bipolar; e.depth = f.depth;
        e.curve = f.curve; e.lo = f.lo; e.hi = f.hi; e.pos = f.pos; e.param = f.param; e.nmin = f.nmin; e.nmax = f.nmax; e.logScale = f.logScale;
        return e;
    }

    std::string setGraph (const GraphSpec& spec, int64_t atSample = -1, bool cut = false)
    {
        if (spec.tracks.size() > (size_t) kMaxTracks) return "too many tracks";
        if (! (spec.master >= 0.0f && spec.master <= kMaxGain)) return "master gain out of range";
        if (spec.panLaw >= kPanLawCount) return "pan law out of range";
        if (spec.masterFormat > (uint8_t) mmsurround::Format::S714) return "unknown master format";
        if (! spec.objects.empty())
        {
            if (spec.masterFormat == 0) return "objects need a master format";
            if (spec.objects.size() > (size_t) mmobject::kMaxObjects) return "too many objects";
            for (size_t i = 0; i < spec.objects.size(); ++i)
            {
                const auto& ob = spec.objects[i];
                bool known = false;
                for (const auto& t : spec.tracks) known = known || t.id == ob.track;
                if (ob.id.empty() || ob.id.size() > 64 || ! known) return "object track is not in the graph";
                for (size_t j = 0; j < i; ++j) if (spec.objects[j].id == ob.id) return "duplicate object id";
                const auto& v = ob.object;
                if (! (std::isfinite (v.azimuth) && v.azimuth >= -180.0 && v.azimuth <= 180.0 && std::isfinite (v.elevation) && v.elevation >= 0.0 && v.elevation <= 90.0
                       && std::isfinite (v.distance) && v.distance >= 0.1 && v.distance <= 100.0 && std::isfinite (v.size) && v.size >= 0.0 && v.size <= 1.0
                       && std::isfinite (v.gainDb) && v.gainDb >= -96.0 && v.gainDb <= 12.0)) return "object value out of range";
            }
        }
        if (spec.clicks.size() > kMaxClickEvents) return "too many clicks";
        if (! (spec.clickGain >= 0.0f && spec.clickGain <= 1.0f)) return "click gain out of range";
        for (size_t i = 0; i < spec.clicks.size(); ++i)
            if (spec.clicks[i].level > 2 || spec.clicks[i].sample < -kMaxCountIn || (i > 0 && spec.clicks[i].sample < spec.clicks[i - 1].sample)) return "clicks must be sorted, at or after the count-in limit, level 0 to 2";
        if (spec.tempo.size() > mmdsp::kMaxTempoSegs) return "too many tempo segments";
        for (size_t i = 0; i < spec.tempo.size(); ++i)
            if (! (spec.tempo[i].bpm >= mmdsp::kMinBpm && spec.tempo[i].bpm <= mmdsp::kMaxBpm) || (i > 0 && spec.tempo[i].sample <= spec.tempo[i - 1].sample))
                return "tempo segments must be strictly increasing, 20 to 999 BPM";
        size_t clips = 0;
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            auto& t = spec.tracks[i];
            if (t.id.empty() || t.id.size() > 128) return "bad track id";
            if (t.instrument)
            {
                if (engine.monoSourceOwner() == 0) return "instrument sources unavailable";
                if (t.instrument->ownerToken != engine.monoSourceOwner()) return "foreign instrument source owner";
                if (! std::isfinite (t.instrument->preparedSampleRate) || t.instrument->preparedSampleRate != engine.sampleRate()) return "instrument sample rate mismatch";
                for (size_t j = 0; j < i; ++j)
                    if (spec.tracks[j].instrument.get() == t.instrument.get()) return "duplicate instrument source";
            }
            for (size_t j = 0; j < i; ++j)
                if (spec.tracks[j].id == t.id) return "duplicate track id";
            if (! (t.gain >= 0.0f && t.gain <= kMaxGain)) return "gain out of range";
            if (! (t.trim >= 0.0f && t.trim <= kMaxTrim)) return "trim out of range";
            if (! (t.pan >= -1.0f && t.pan <= 1.0f)) return "pan out of range";
            if (t.clips.size() > (size_t) kMaxClipsPerTrack) return "too many clips on a track";
            clips += t.clips.size();
            for (auto& c : t.clips)
            {
                if (c.start < 0 || c.start > kMaxSample) return "clip start out of range";
                if (c.length < 1 || c.length > kMaxSample) return "clip length out of range";
                if (! (c.freq >= 1.0f && c.freq <= 20000.0f)) return "frequency out of range";
                if (! (c.amp >= 0.0f && c.amp <= 1.0f)) return "amplitude out of range";
                if (c.source == Source::Audio)
                {
                    if (c.handle < 1) return "bad clip handle";
                    if (c.offset < 0 || c.offset > kMaxSample) return "source offset out of range";
                    if (c.loopFrames < 0 || c.loopFrames > kMaxSample) return "source loop length out of range";
                    if (c.fadeIn < 0 || c.fadeIn > c.length || c.fadeOut < 0 || c.fadeOut > c.length) return "fade longer than the clip";
                    if (! (c.clipGain >= 0.0f && c.clipGain <= kMaxGain)) return "clip gain out of range";
                    if (c.envCount < 0 || c.envCount > Clip::kMaxEnv) return "bad clip envelope";
                    for (int e = 0; e < c.envCount; ++e)
                        if (c.envAt[e] < 0 || c.envAt[e] > c.length || (e > 0 && c.envAt[e] < c.envAt[e - 1]) || ! (c.envGain[e] >= 0.0f && c.envGain[e] <= kMaxGain)) return "bad clip envelope point";
                }
            }
        }
        if (clips > (size_t) kMaxClipsTotal) return "too many clips";
        if (atSample > kMaxSample) return "sample position out of range";
        // 3589a: the built-in chains of an authoritative spec, checked before anything is touched (same rules as setInsert).
        if (spec.chains)
        {
            if (spec.masterInserts.size() > (size_t) mmdsp::kMaxInserts) return "too many inserts";
            for (auto& s : spec.masterInserts)
                if (auto e = insertProblem (s); ! e.empty()) return e;
            for (auto& t : spec.tracks)
            {
                if (t.inserts.size() > (size_t) mmdsp::kMaxInserts) return "too many inserts";
                for (auto& s : t.inserts)
                    if (auto e = insertProblem (s); ! e.empty()) return e;
            }
        }

        // Routing: every target exists and comes LATER in the list, so the graph is acyclic by construction and one pass
        // renders sources before the buses they feed. A cycle never reaches the audio thread.
        std::vector<Track> routing (spec.tracks.size());
        auto indexOf = [&] (const std::string& id) -> int
        {
            for (size_t j = 0; j < spec.tracks.size(); ++j)
                if (spec.tracks[j].id == id) return (int) j;
            return -1;
        };
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            auto& t = spec.tracks[i];
            auto& r = routing[i];
            if (! (t.folderGain >= 0.0f && t.folderGain <= kMaxGain)) return "folder gain out of range";
            if (t.sends.size() > (size_t) kMaxSendsPerTrack) return "too many sends";
            r.invert = t.invert;
            r.folderGain = t.folderGain;
            if (t.noOutput) r.outTo = -2;
            else if (! t.outTo.empty())
            {
                const int to = indexOf (t.outTo);
                if (to < 0) return "unknown output target";
                if (to <= (int) i) return "routing cycle or tracks not in mix order";
                r.outTo = to;
            }
            for (auto& sd : t.sends)
            {
                const int to = indexOf (sd.to);
                if (to < 0) return "unknown send target";
                if (to <= (int) i) return "routing cycle or tracks not in mix order";
                if (! (sd.level >= 0.0f && sd.level <= kMaxGain)) return "send level out of range";
                r.sends.push_back (SendTap { to, sd.level, sd.post });
            }
            // Protocol 31 sidechain keys: compressor / gate only, from an EARLIER track (a key is a routing edge: same order rule).
            if (spec.chains)
                for (auto& s : t.inserts)
                    if (s.key >= 0)
                    {
                        if (s.type != (uint8_t) mmdsp::FxType::Compressor && s.type != (uint8_t) mmdsp::FxType::Gate) return "bad key input";
                        if (s.key >= (int) i) return "routing cycle or tracks not in mix order";
                    }
            // Protocol 33 followers: from an EARLIER track (same order rule as keys), bounded counts and values.
            if (t.follow.size() > (size_t) kMaxFollowPerTrack) return "too many followers";
            for (auto& f : t.follow)
            {
                if (f.from < 0 || f.from >= (int) i) return "routing cycle or tracks not in mix order";
                if (const char* e = followSpecError (f, false)) return e;
            }
        }
        {
            if (spec.masterFollow.size() > (size_t) kMaxFollowPerTrack) return "too many followers";
            for (auto& f : spec.masterFollow)
            {
                if (f.from < 0 || f.from >= (int) spec.tracks.size()) return "bad follower";
                if (const char* e = followSpecError (f, true)) return e;
            }
            size_t followTotal = spec.masterFollow.size();
            for (auto& t : spec.tracks) followTotal += t.follow.size();
            if (followTotal > (size_t) kMaxFollowTotal) return "too many followers";
        }
        for (auto& r : routing)
        {
            if (r.outTo >= 0) routing[(size_t) r.outTo].hasInput = true;
            for (auto& sd : r.sends) routing[(size_t) sd.to].hasInput = true;
        }
        for (auto& r : routing)
            r.routed = r.outTo != -1 || r.invert || r.hasInput || r.folderGain != 1.0f || ! r.sends.empty();
        // A key source leaves the plain path: only the routed path writes the post-fader block (NodeOut::postL/R) and its ring.
        std::vector<bool> keyed (spec.tracks.size(), false);
        if (spec.chains)
            for (size_t i = 0; i < spec.tracks.size(); ++i)
                for (auto& s : spec.tracks[i].inserts)
                    if (s.key >= 0) { routing[(size_t) s.key].routed = true; keyed[i] = true; }
        for (auto& t : spec.tracks) // a follower source too (its post-fader block is read)
            for (auto& f : t.follow) routing[(size_t) f.from].routed = true;
        for (auto& f : spec.masterFollow) routing[(size_t) f.from].routed = true;

        // Slot assignment: a track keeps its slot (and its smoothing state) across swaps.
        std::vector<std::pair<std::string, int>> next;
        std::array<bool, kMaxTracks> taken {};
        for (auto& t : spec.tracks)
        {
            int s = -1;
            for (auto& [id, slot] : model)
                if (id == t.id) { s = slot; break; }
            if (s >= 0) taken[(size_t) s] = true;
            next.emplace_back (t.id, s);
        }
        std::vector<bool> fresh (next.size(), false);
        std::array<bool, kMaxTracks> live {}; // slots the running graph still uses: avoided for new tracks when possible
        for (auto& [id, slot] : model) live[(size_t) slot] = true;
        for (size_t i = 0; i < next.size(); ++i)
            if (next[i].second < 0)
            {
                int s = 0;
                while (s < kMaxTracks && (taken[(size_t) s] || live[(size_t) s])) ++s;
                if (s >= kMaxTracks)
                {
                    s = 0;
                    while (s < kMaxTracks && taken[(size_t) s]) ++s;
                }
                if (s >= kMaxTracks) return "too many tracks";
                taken[(size_t) s] = true;
                next[i].second = s;
                fresh[i] = true;
            }
        // 3589a: every delay/reverb position without a buffer needs one from the session pool (claimed below, after validation).
        if (spec.chains)
        {
            releaseUnusedChains(); // 3589aa: removed tracks give their delay/reverb buffers back (reusable after the time rule)
            int need = heavyNeeded (kMaxTracks, spec.masterInserts);
            for (size_t i = 0; i < spec.tracks.size(); ++i) need += heavyNeeded (next[i].second, spec.tracks[i].inserts);
            if (need > engine.heavyFree()) return "no delay/reverb buffer left (limit 8 per session)";
        }

        // DAW-E6 PDC: own latency per track (built-in look-ahead on its slot + hosted plugins), then the per-edge delays.
        // 3589a: an authoritative spec gives the built-in latency from its own chain (bypassed processors keep their latency).
        std::vector<int32_t> latencies (spec.tracks.size(), 0);
        std::vector<mmpdc::TrackIn> pin (spec.tracks.size());
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            const int32_t own = spec.chains ? specLatency (spec.tracks[i].inserts) : builtinLatency (next[i].second);
            latencies[i] = mmpdc::clampLatency ((int64_t) own + pluginLatencyOf (spec.tracks[i].id));
            pin[i].latency = latencies[i];
            pin[i].outTo = routing[i].outTo;
            pin[i].live = lowLatencyOn && std::find (lowLatencyIds.begin(), lowLatencyIds.end(), spec.tracks[i].id) != lowLatencyIds.end();
            for (auto& sd : routing[i].sends) pin[i].sends.push_back ({ sd.to, sd.post });
            if (keyed[i])
            {
                const auto& ins = spec.tracks[i].inserts;
                int32_t pre = 0; // built-in look-ahead of the positions before the keyed one (bypassed ones keep theirs)
                for (size_t k = 0; k < ins.size(); ++k)
                {
                    if (ins[k].key >= 0) pin[i].keys.push_back ({ ins[k].key, pre });
                    pre = mmpdc::clampLatency ((int64_t) pre + mmdsp::latencyFor ((mmdsp::FxType) ins[k].type, ins[k].p.data(), engine.sampleRate()));
                }
            }
        }
        const mmpdc::Plan pdc = mmpdc::plan (pin);
        // The source's post-fader ring must also serve its key edges (else the key would be silently undelayed).
        std::vector<int32_t> keyPostMax (spec.tracks.size(), 0);
        for (size_t i = 0; i < spec.tracks.size(); ++i)
            for (size_t k = 0; k < pin[i].keys.size(); ++k)
                keyPostMax[(size_t) pin[i].keys[k].from] = std::max (keyPostMax[(size_t) pin[i].keys[k].from], pdc.tracks[i].keyDelay[k]);
        std::vector<RingSet> rings (spec.tracks.size());
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            auto& r = routing[i];
            const auto& tp = pdc.tracks[i];
            r.srcDelay = tp.srcDelay;
            r.outDelay = tp.outDelay;
            int32_t preMax = 0, postMax = std::max (r.outTo == -2 ? 0 : tp.outDelay, keyPostMax[i]);
            for (size_t k = 0; k < r.sends.size(); ++k)
            {
                r.sends[k].delay = tp.sendDelay[k];
                (r.sends[k].post ? postMax : preMax) = std::max (r.sends[k].post ? postMax : preMax, tp.sendDelay[k]);
            }
            const bool ownSources = ! spec.tracks[i].clips.empty() || spec.tracks[i].instrument != nullptr;
            // A keyed track can be delayed by a late key without having a bus input: its own sources then go through the ring too.
            const int32_t srcMax = (r.hasInput || keyed[i]) && ownSources ? tp.srcDelay : 0;
            if (srcMax > 0 || preMax > 0 || postMax > 0) r.routed = true; // PDC runs on the routed path only
            rings[i] = ringsFor (spec.tracks[i].id, srcMax, preMax, postMax);
        }

        auto g = std::make_unique<Graph>();
        g->gen = nextGen;
        g->panLaw = spec.panLaw;
        g->masterFormat = spec.masterFormat;
        g->pdcTotal = pdc.total;
        g->pdcLimited = pdc.limited;
        g->clicks = spec.clicks;
        g->clickGain = spec.clickGain;
        g->tempo = spec.tempo;
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            Track t;
            t.slot = next[i].second;
            t.instrument = spec.tracks[i].instrument;
            t.outTo = routing[i].outTo;
            t.invert = routing[i].invert;
            t.hasInput = routing[i].hasInput;
            t.routed = routing[i].routed;
            t.folderGain = routing[i].folderGain;
            t.sends = routing[i].sends;
            t.srcDelay = routing[i].srcDelay;
            t.outDelay = routing[i].outDelay;
            t.autoPre = pdc.tracks[i].arrival; // DAW-E7c content-aligned automation
            t.autoPost = (int32_t) std::min<int64_t> ((int64_t) pdc.tracks[i].out, INT32_MAX);
            t.ringSrc = rings[i].src;
            t.ringPre = rings[i].pre;
            t.ringPost = rings[i].post;
            t.surroundPan = mmsurround::sanitize (spec.tracks[i].surroundPan);
            for (const auto& ob : spec.objects)
                if (ob.track == spec.tracks[i].id)
                {
                    Track::ObjectTerm term;
                    term.dests = mmobject::matrixOf ((mmsurround::Format) spec.masterFormat, ob.object, 2, term.gains);
                    t.objects.push_back (term);
                }
            if (keyed[i])
            {
                size_t j = 0;
                const auto& ins = spec.tracks[i].inserts;
                for (size_t k = 0; k < ins.size(); ++k)
                    if (ins[k].key >= 0) t.keyIn.push_back ({ ins[k].key, (int) k, pdc.tracks[i].keyDelay[j++], nullptr, nullptr });
            }
            for (auto& f : spec.tracks[i].follow) t.followIn.push_back (followEdgeOf (f));
            t.clips = spec.tracks[i].clips;
            // A handle that is not loaded (media missing, or not streamed yet) leaves buf null: the clip is silent, not an error.
            if (store != nullptr)
                for (auto& c : t.clips)
                    if (c.source == Source::Audio) c.buf = store->find (c.handle);
            std::stable_sort (t.clips.begin(), t.clips.end(), [] (const Clip& a, const Clip& b) { return a.start < b.start; });
            g->tracks.push_back (std::move (t));
            if (fresh[i]) writeParams (next[i].second, spec.tracks[i], true); // not audible until the swap
            // 3589a: a fresh slot no running graph uses gets its chain now (clean state); every other chain after the swap.
            if (spec.chains && fresh[i] && ! live[(size_t) next[i].second]) applyChain (next[i].second, spec.tracks[i].inserts, true);
        }
        // Sidechain key buffers: one stereo pair of kMaxBlock frames per edge, owned by this graph (none when nothing is keyed).
        size_t keyCount = 0;
        for (auto& t : g->tracks) keyCount += t.keyIn.size();
        if (keyCount > 0)
        {
            g->keyMem.reset (new float[keyCount * 2 * (size_t) kMaxBlock]());
            float* p = g->keyMem.get();
            for (size_t i = 0; i < g->tracks.size(); ++i)
                for (size_t j = 0; j < g->tracks[i].keyIn.size(); ++j)
                {
                    auto& e = g->tracks[i].keyIn[j];
                    e.l = p;
                    e.r = p + kMaxBlock;
                    p += 2 * (size_t) kMaxBlock;
                    g->tracks[(size_t) e.from].keyOut.push_back ({ (int) i, (int) j });
                }
        }
        // Follower state: one FollowState per edge, owned by this graph (none when nothing follows).
        for (auto& f : spec.masterFollow) g->masterFollow.push_back (followEdgeOf (f));
        size_t followCount = g->masterFollow.size();
        for (auto& t : g->tracks) followCount += t.followIn.size();
        if (followCount > 0)
        {
            g->followMem.reset (new FollowState[followCount]);
            FollowState* p = g->followMem.get();
            auto bind = [&] (Track::FollowEdge& e, int to, int edge)
            {
                std::fill (std::begin (p->cellK), std::end (p->cellK), INT64_MIN);
                std::fill (std::begin (p->cellU), std::end (p->cellU), 0.0f);
                e.st = p++;
                g->tracks[(size_t) e.from].followOut.push_back ({ to, edge });
            };
            for (size_t i = 0; i < g->tracks.size(); ++i)
                for (size_t j = 0; j < g->tracks[i].followIn.size(); ++j) bind (g->tracks[i].followIn[j], (int) i, (int) j);
            for (size_t j = 0; j < g->masterFollow.size(); ++j) bind (g->masterFollow[j], -1, (int) j);
        }
        buildSchedule (*g); // DAW-MC2: pull lists + levels, built here so the audio thread never allocates or sorts
        Graph* raw = g.get();
        // DAW-E7c: the lanes resolved against THIS graph's slots travel with the swap (one command: never a stale mapping).
        std::unique_ptr<Automation> au = hasAutomation ? resolveAutomation (lastAutomation, next) : nullptr;
        dropLostRecordTaps (next); // R12b-resampling-b: before the swap can hand a tapped slot to a new tenant
        Command c;
        c.type = CmdType::Swap;
        c.at = atSample;
        c.flag = cut;
        c.graph = raw;
        c.automation = au.get();
        if (! send (c)) return "engine busy: the command queue is full";
        ++nextGen;
        owned.push_back (std::move (g));
        lastSwapAt = atSample;
        if (au) autos.push_back (std::move (au));
        if (spec.chains)
        {
            // Same writes as setInsert (parameters, mix, bypass, then type): the chain's click-free add/remove/replace glide
            // applies; an unchanged chain is rewritten with equal values (no glide, no flush).
            for (size_t i = 0; i < spec.tracks.size(); ++i)
                if (! fresh[i] || live[(size_t) next[i].second]) applyChain (next[i].second, spec.tracks[i].inserts, fresh[i]);
            applyChain (kMaxTracks, spec.masterInserts, false);
        }
        model = std::move (next);
        // R12b-resampling-b: how late each track's record tap is (Engine::recordTap): routed tracks give their own post-fader
        // output (PDC position `out`), master-bound tracks their master-aligned contribution (out + the master edge delay: the PDC
        // total, or only the track's own path latency for a live path in low-latency record mode).
        tapLatencies.clear();
        for (size_t i = 0; i < spec.tracks.size(); ++i)
            tapLatencies.emplace_back (spec.tracks[i].id, (int32_t) std::min<int64_t> ((int64_t) pdc.tracks[i].out + (routing[i].outTo == -1 ? pdc.tracks[i].outDelay : 0), INT32_MAX));
        // DAW-E6: keep what a latency change needs to re-plan (the spec is re-published as is), drop rings of removed tracks
        // (a graph still referencing one keeps it alive until reclaimed).
        if (&spec != &lastSpec) lastSpec = spec;
        hasLastSpec = true;
        lastLatencies = latencies;
        pdcTotalSeen = pdc.total;
        pdcLimitedSeen = pdc.limited;
        bool anyLive = false;
        for (auto& t : pin) anyLive = anyLive || t.live;
        liveLatencySeen = anyLive ? pdc.liveLatency : pdc.total;
        ringCache.clear();
        for (size_t i = 0; i < spec.tracks.size(); ++i)
            if (rings[i].src || rings[i].pre || rings[i].post) ringCache.push_back ({ spec.tracks[i].id, rings[i] });
        for (size_t i = 0; i < spec.tracks.size(); ++i)
            if (! fresh[i]) writeParams (model[i].second, spec.tracks[i], false);
        engine.masterGain.store (spec.master);
        flushIdle();
        reclaim();
        return {};
    }

    // R12b-resampling-b record taps. Control thread. Taps the post-fader output of every id in `tapIds` (read through
    // Engine::recTapL/R(nodeOf(id))) and leaves every id in `silenceIds` out of the mix (ids not in the graph play nothing and are
    // skipped); replaces the previous set (empty lists clear every flag and the lost mark). Refused (nothing changed) when a tap
    // id is not in the committed graph, or when a silenced track is also tapped (it would record silence).
    std::string setRecordTaps (const std::vector<std::string>& tapIds, const std::vector<std::string>& silenceIds)
    {
        std::vector<int> tapSlots, silenceSlots;
        std::vector<std::string> silenced;
        for (const auto& id : tapIds)
        {
            const int s = id == "@master" ? -1 : nodeOf (id);
            if (s < 0) return "a record source is not in the playing project";
            tapSlots.push_back (s);
        }
        for (const auto& id : silenceIds)
        {
            const int s = id == "@master" ? -1 : nodeOf (id);
            if (s < 0) continue; // a track that is not in the graph plays nothing: nothing to leave out
            if (std::find (tapIds.begin(), tapIds.end(), id) != tapIds.end()) return "a track recorded elsewhere cannot be silenced";
            silenceSlots.push_back (s);
            silenced.push_back (id);
        }
        if (! tapSlots.empty()) engine.ensureRecordTaps();
        for (int s = 0; s < kMaxTracks; ++s)
        {
            auto& p = engine.slot (s);
            // Store silence before tap (both release): a block must not see the tap while the silence flag is still stale.
            p.recSilence.store (std::find (silenceSlots.begin(), silenceSlots.end(), s) != silenceSlots.end(), std::memory_order_release);
            p.recTap.store (std::find (tapSlots.begin(), tapSlots.end(), s) != tapSlots.end(), std::memory_order_release);
        }
        recTapIds = tapIds;
        recSilenceIds = std::move (silenced);
        recTapLost = false;
        return {};
    }
    // Samples the record tap of track `id` is late against the playhead in the committed graph (-1: not in it). "@master" = the
    // master mix as the device callback hands it to the recorder (after the master chain): the whole output latency.
    int32_t recordTapLatency (const std::string& id) const
    {
        if (id == "@master") return outputLatency();
        for (const auto& [tid, l] : tapLatencies)
            if (tid == id) return l;
        return -1;
    }
    // True once a tapped or silenced track left the graph since setRecordTaps (its flags were cleared; the take misses it).
    bool recordTapLost() const { return recTapLost; }

    std::string setTrack (const std::string& id, const ParamUpdate& u)
    {
        int s = -1;
        for (auto& [tid, slot] : model)
            if (tid == id) { s = slot; break; }
        if (s < 0) return "unknown track";
        if (u.gain && ! (*u.gain >= 0.0f && *u.gain <= kMaxGain)) return "gain out of range";
        if (u.pan && ! (*u.pan >= -1.0f && *u.pan <= 1.0f)) return "pan out of range";
        if (u.trim && ! (*u.trim >= 0.0f && *u.trim <= kMaxTrim)) return "trim out of range";
        if (u.tap && *u.tap > 2) return "bad solo tap";
        auto& p = engine.slot (s);
        if (u.tap) p.tapMode.store (*u.tap, std::memory_order_relaxed);
        if (u.gain) p.gain.store (*u.gain);
        if (u.pan) p.pan.store (*u.pan);
        if (u.trim) p.trim.store (*u.trim);
        if (u.mute) p.mute.store (*u.mute);
        if (u.solo) p.solo.store (*u.solo);
        return {};
    }

    // Insert slot of a track ("" is invalid) or of the master ("@master"). Parameters are written first and the type last, so
    // the audio thread never sees a new type with the previous processor's parameters for long (they are clamped anyway).
    std::string setInsert (const std::string& id, int pos, const InsertSpec& s)
    {
        if (pos < 0 || pos >= mmdsp::kMaxInserts) return "insert position out of range";
        if (auto e = insertProblem (s); ! e.empty()) return e;
        int ci = -1;
        if (id == "@master") ci = kMaxTracks;
        else
            for (auto& [tid, slot] : model)
                if (tid == id) { ci = slot; break; }
        if (ci < 0) return "unknown track";
        auto& ip = engine.chain (ci).ins[pos];
        if (mmdsp::needsHeavy ((mmdsp::FxType) s.type) && ip.heavy.load() == nullptr)
        {
            float* h = engine.claimHeavy();
            if (h == nullptr) return "no delay/reverb buffer left (limit 8 per session)";
            ip.heavy.store (h, std::memory_order_release);
        }
        const int wasLat = mmdsp::insertLatency (ip, engine.sampleRate());
        syncConv (ci, pos, s); // the IR is ready before the type says convolution reverb
        for (int i = 0; i < mmdsp::kParams; ++i) ip.p[(size_t) i].store (s.p[(size_t) i], std::memory_order_relaxed);
        ip.mix.store (s.mix);
        ip.bypass.store (s.bypass);
        const uint8_t wasType = ip.type.exchange (s.type);
        const bool latChanged = mmdsp::insertLatency (ip, engine.sampleRate()) != wasLat;
        if (! mmdsp::needsHeavy ((mmdsp::FxType) s.type)) engine.retireHeavy (ci, pos); // 3589aa: buffer back to the pool later
        if (engine.nodeFaulted (ci)) engine.clearNodeFault (ci); // the user changed the chain: try it again from a clean state
        // 3589a: an authoritative spec follows the live chain, so a re-publish (PDC re-plan below) never reverts this edit.
        if (hasLastSpec) patchSpecInsert (lastSpec, id, pos, s);
        // DAW-E6: a processor with look-ahead came or went on a track, or its look-ahead setting (gate look-ahead, limiter
        // true-peak mode) changed: re-plan PDC (no-op when the latency is unchanged). The master is output latency, not PDC.
        if (ci < kMaxTracks && (wasType != s.type || latChanged)) return refreshPdc();
        return {};
    }

    // DAW-E3a2: engine node of a graph track id, kMaxTracks for "@master", -1 when the current graph has no such track.
    int nodeOf (const std::string& id) const
    {
        if (id == "@master") return kMaxTracks;
        for (auto& [tid, slot] : model)
            if (tid == id) return slot;
        return -1;
    }

    // Look-ahead latency (frames) of the processors on a chain; 0 for an unknown id.
    int chainLatency (const std::string& id, double rate)
    {
        int ci = -1;
        if (id == "@master") ci = kMaxTracks;
        else
            for (auto& [tid, slot] : model)
                if (tid == id) { ci = slot; break; }
        if (ci < 0) return 0;
        int sum = 0;
        for (auto& ip : engine.chain (ci).ins) sum += mmdsp::insertLatency (ip, rate);
        return sum;
    }

    std::string setMaster (float g)
    {
        if (! (g >= 0.0f && g <= kMaxGain)) return "master gain out of range";
        engine.masterGain.store (g);
        return {};
    }

    std::string play (int64_t at = -1) { return simple (CmdType::Play, at, 0, 0, false); }
    std::string stop (int64_t at = -1) { return simple (CmdType::Stop, at, 0, 0, false); }
    std::string locate (int64_t pos, int64_t at = -1)
    {
        if (pos < -kMaxCountIn || pos > kMaxSample) return "position out of range"; // negative = count-in before the timeline start
        return simple (CmdType::Locate, at, pos, 0, false);
    }
    std::string setLoop (int64_t start, int64_t end, bool enabled, int64_t at = -1)
    {
        if (start < 0 || end > kMaxSample || end <= start) return "bad loop range";
        const auto e = simple (CmdType::Loop, at, start, end, enabled);
        if (e.empty()) { loopStartSeen = start; loopEndSeen = end; loopOnSeen = enabled; }
        return e;
    }

    // Frees graphs the audio thread no longer references (never called from the audio thread).
    void reclaim()
    {
        // Per graph: `applied` first, THEN current, THEN fading (all seq_cst). The audio thread's Swap stores oldGen, then
        // curGen, then applied (Engine::apply), so observing applied(g) means curGen == g->gen (or a later swap) is already
        // visible; a later swap stores oldGen = g before moving curGen on, so reading current before fading cannot miss g
        // while it is still referenced. Loading current/fading once before the applied check let a graph the audio thread
        // had just swapped to look unreferenced and be freed while it rendered.
        owned.erase (std::remove_if (owned.begin(), owned.end(),
                                     [&] (const std::unique_ptr<Graph>& g)
                                     {
                                         if (! g->applied.load()) return false;
                                         const uint32_t c = engine.currentGen(), o = engine.fadingGen();
                                         return g->gen != c && g->gen != o;
                                     }),
                     owned.end());
        // DAW-E7c: same rule for automation objects (applied first, then current, then fading; see Engine::apply)
        autos.erase (std::remove_if (autos.begin(), autos.end(),
                                     [&] (const std::unique_ptr<Automation>& a)
                                     {
                                         if (! a->applied.load()) return false;
                                         const uint32_t ac = engine.currentAutoSerial(), ao = engine.fadingAutoSerial();
                                         return a->serial != ac && a->serial != ao;
                                     }),
                     autos.end());
    }

    // ---- DAW-E7c automation (design docs/spec/2026-11-12-automation-native-apply.md) ----
    // Validates the whole snapshot, keeps it by track id (re-resolved at every setGraph) and publishes the lanes for the
    // current slots. A snapshot older than the last one is refused; at most 2 objects wait unapplied ("automation busy").
    std::string setAutomation (const AutomationSpec& spec, int* applied = nullptr, int* ignored = nullptr)
    {
        if (const auto e = automationProblem (spec); ! e.empty()) return e;
        if (hasAutomation && spec.gen < lastAutomation.gen) return "stale automation";
        auto waiting = [&]
        {
            int w = 0;
            for (auto& a : autos) if (! a->applied.load()) ++w;
            return w;
        };
        if (waiting() >= 2) { flushIdle(); reclaim(); }
        if (waiting() >= 2) return "automation busy";
        auto au = resolveAutomation (spec, model);
        Command c;
        c.type = CmdType::Automation;
        c.automation = au.get();
        // A swap still waiting for its time: these lanes (resolved against the newest slots) must not apply before it.
        const Graph* latest = owned.empty() ? nullptr : owned.back().get();
        c.at = latest != nullptr && latest->gen + 1 == nextGen && ! latest->applied.load() ? lastSwapAt : -1;
        if (! send (c)) return "engine busy: the command queue is full";
        if (applied != nullptr) *applied = au->applies;
        if (ignored != nullptr) *ignored = au->ignored;
        autos.push_back (std::move (au));
        lastAutomation = spec;
        hasAutomation = true;
        flushIdle();
        reclaim();
        return {};
    }
    const AutomationSpec* automation() const { return hasAutomation ? &lastAutomation : nullptr; }
    size_t automationObjects() const { return autos.size(); }

    // MX-1 cp1: the post-fader level of every track since the previous call (control thread; reads what the audio thread published).
    std::vector<std::pair<std::string, MeterReading>> takeMeters()
    {
        std::vector<std::pair<std::string, MeterReading>> out;
        out.reserve (model.size());
        for (auto& [id, slot] : model) out.emplace_back (id, engine.takeMeter (slot));
        return out;
    }

    // MX5a: gain reduction (dB, <= 0) of each insert position of a track, trimmed after the last non-zero one (empty = none).
    std::vector<float> takeInsertGr (const std::string& id)
    {
        std::vector<float> out;
        const int ci = nodeOf (id);
        if (ci < 0) return out;
        for (int k = 0; k < mmdsp::kMaxInserts; ++k) out.push_back (mmdsp::insertGrDb (engine.chain (ci).ins[k]));
        while (! out.empty() && out.back() == 0.0f) out.pop_back();
        return out;
    }

    // ---- DAW-E6 plugin delay compensation (control thread) ----
    // Hosted plugin latency of a track (sum of its plugin slots: handoff + the plugin's reported latency; a bypassed plugin
    // keeps it). Re-plans when anything changed: the last graph is re-published, so the new delays apply at the next graph
    // swap with the usual crossfade (a safe boundary, no click). Returns "" or the setGraph error.
    // `cut`: see setGraph (offline render before its first frame only).
    std::string setPluginLatency (const std::string& id, int32_t samples, bool cut = false)
    {
        const int32_t v = mmpdc::clampLatency (samples);
        bool found = false;
        for (auto& [tid, l] : pluginLatency)
            if (tid == id) { l = v; found = true; break; }
        if (! found && v > 0) pluginLatency.emplace_back (id, v);
        return refreshPdc (cut);
    }
    // Re-plans after an insert/plugin change; "" when nothing changed or the graph was re-published.
    std::string refreshPdc (bool cut = false)
    {
        if (! hasLastSpec) return {};
        bool changed = lastLatencies.size() != lastSpec.tracks.size();
        for (size_t i = 0; ! changed && i < lastSpec.tracks.size(); ++i)
        {
            int slot = -1;
            for (auto& [tid, s] : model) if (tid == lastSpec.tracks[i].id) { slot = s; break; }
            changed = mmpdc::clampLatency ((int64_t) builtinLatency (slot) + pluginLatencyOf (lastSpec.tracks[i].id)) != lastLatencies[i];
        }
        if (! changed) return {};
        ++pdcReplans;
        return setGraph (lastSpec, -1, cut);
    }
    // R12b low-latency record mode. Control thread. While on, the tracks in `liveIds` (the armed / monitored ones; unknown ids
    // are ignored) and everything their signal reaches are never delayed to line up with slower tracks (mmpdc::plan, `live`).
    // A change re-plans and re-publishes the last graph: it applies at the next swap with the usual crossfade, the audio thread
    // never waits. Off restores the normal plan exactly (same spec, no live track). Returns "" or the setGraph error (the old
    // mode is kept on error).
    std::string setLowLatency (bool on, std::vector<std::string> liveIds)
    {
        if (! on) liveIds.clear();
        if (on == lowLatencyOn && liveIds == lowLatencyIds) return {};
        const bool wasOn = lowLatencyOn;
        auto wasIds = lowLatencyIds;
        lowLatencyOn = on;
        lowLatencyIds = std::move (liveIds);
        if (! hasLastSpec) return {};
        std::string e = setGraph (lastSpec, -1, false);
        if (! e.empty()) { lowLatencyOn = wasOn; lowLatencyIds = std::move (wasIds); return e; }
        ++pdcReplans;
        return {};
    }
    bool lowLatency() const { return lowLatencyOn; }
    const std::vector<std::string>& lowLatencyTracks() const { return lowLatencyIds; }
    // Samples a live (monitored) signal is late by at the master, before the master chain and the device: the live path's own
    // plugin latency in low-latency mode, the PDC total otherwise.
    int32_t liveLatency() const { return liveLatencySeen; }
    int32_t pdcTotal() const { return pdcTotalSeen; }      // samples the master is late by after compensation
    // 3589aa: look-ahead of the master's built-in chain (e.g. a master limiter; bypassed processors keep it). It delays the whole
    // mix on top of pdcTotal(); the offline render drops both (OfflineRender::prime), getPdc reports both for video sync.
    // 3589aab: plus the hosted plugin slots on the master (setPluginLatency("@master"): live = handoff + the plugin's latency,
    // offline lockstep = the plugin's own latency). PDC never compensates them (the master is not a track), so they are output
    // latency like the built-in look-ahead. Control thread.
    int32_t masterLatency() const
    {
        int32_t sum = 0;
        for (auto& ip : engine.chain (kMaxTracks).ins) sum += mmdsp::insertLatency (ip, engine.sampleRate());
        return mmpdc::clampLatency ((int64_t) sum + pluginLatencyOf ("@master"));
    }
    int32_t outputLatency() const { return pdcTotalSeen + masterLatency(); } // whole-mix delay at the output (samples)
    bool pdcLimited() const { return pdcLimitedSeen; }
    uint64_t pdcReplanCount() const { return pdcReplans; }
    // Own latency per track of the last graph (diagnostics; ids only, never a path).
    std::vector<std::pair<std::string, int32_t>> trackLatencies() const
    {
        std::vector<std::pair<std::string, int32_t>> out;
        for (size_t i = 0; i < lastSpec.tracks.size() && i < lastLatencies.size(); ++i) out.emplace_back (lastSpec.tracks[i].id, lastLatencies[i]);
        return out;
    }

    // DAW-E6c: committed track id -> engine slot (the performance panel maps per-slot timings to ids; ids only, never a path).
    const std::vector<std::pair<std::string, int>>& trackSlots() const { return model; }

    size_t ownedGraphs() const { return owned.size(); }
    // Control thread (tests): whether the graph with this generation is still owned (not reclaimed). Read-only.
    bool ownsGen (uint32_t gen) const
    {
        for (auto& g : owned) if (g->gen == gen) return true;
        return false;
    }
    int trackCount() const { return (int) model.size(); }
    int64_t loopStartOf() const { return loopStartSeen; }
    int64_t loopEndOf() const { return loopEndSeen; }
    bool loopEnabled() const { return loopOnSeen; }
    int timeoutMs = 2000;
    ClipStore* store = nullptr; // where Source::Audio handles are resolved

private:
    Engine& engine;
    std::vector<std::unique_ptr<Graph>> owned;
    std::vector<std::pair<std::string, int>> model; // track id -> slot (committed)
    // R12b-resampling-b: the ids setRecordTaps resolved; a graph that drops one (or moves it to another slot) clears its flags
    // first, so a slot handed to a new tenant is never recorded or silenced in its place.
    std::vector<std::string> recTapIds, recSilenceIds;
    bool recTapLost = false;
    std::vector<std::pair<std::string, int32_t>> tapLatencies; // committed graph: track id -> record tap latency (samples)
    void dropLostRecordTaps (const std::vector<std::pair<std::string, int>>& next)
    {
        auto slotIn = [] (const std::vector<std::pair<std::string, int>>& m, const std::string& id) {
            for (const auto& [tid, slot] : m) if (tid == id) return slot;
            return -1;
        };
        auto drop = [&] (std::vector<std::string>& ids, bool tap) {
            for (size_t i = 0; i < ids.size();)
            {
                const int was = slotIn (model, ids[i]);
                if (was >= 0 && slotIn (next, ids[i]) == was) { ++i; continue; }
                if (was >= 0)
                {
                    if (tap) engine.slot (was).recTap.store (false, std::memory_order_release);
                    else engine.slot (was).recSilence.store (false, std::memory_order_relaxed);
                }
                ids.erase (ids.begin() + (std::ptrdiff_t) i);
                recTapLost = true;
            }
        };
        drop (recTapIds, true);
        drop (recSilenceIds, false);
    }
    uint32_t nextGen = 1;
    int64_t loopStartSeen = 0, loopEndSeen = 0;
    bool loopOnSeen = false;
    // DAW-E6
    struct RingSet { std::shared_ptr<mmpdc::DelayRing> src, pre, post; };
    std::vector<std::pair<std::string, RingSet>> ringCache;  // per track id of the last graph
    std::vector<std::pair<std::string, int32_t>> pluginLatency;
    GraphSpec lastSpec;
    bool hasLastSpec = false;
    std::vector<int32_t> lastLatencies;
    int32_t pdcTotalSeen = 0;
    int32_t liveLatencySeen = 0;
    bool lowLatencyOn = false;
    std::vector<std::string> lowLatencyIds;
    bool pdcLimitedSeen = false;
    uint64_t pdcReplans = 0;
    // DAW-E7c
    std::vector<std::unique_ptr<Automation>> autos;
    AutomationSpec lastAutomation;
    bool hasAutomation = false;
    int64_t lastSwapAt = -1;
    uint32_t nextAutoSerial = 1;

    // Lanes by engine node for the slot model `m` (track id -> slot; "@master" = the master node). Lanes the engine cannot play
    // (unknown track, master pan, more than kMaxParamLanes parameters on one insert) are counted in `ignored`. Control thread:
    // allocates.
    std::unique_ptr<Automation> resolveAutomation (const AutomationSpec& s, const std::vector<std::pair<std::string, int>>& m)
    {
        auto a = std::make_unique<Automation>();
        a->serial = nextAutoSerial++;
        a->gen = s.gen;
        a->vol.fill (-1);
        a->pan.fill (-1);
        for (auto& row : a->mix) row.fill (-1);
        for (auto& row : a->imix) row.fill (-1);
        for (auto& row : a->sur) row.fill (-1);
        size_t total = 0;
        for (auto& l : s.lanes) total += l.at.size();
        a->at.reserve (total);
        a->v.reserve (total);
        a->hold.reserve (total);
        for (auto& l : s.lanes)
        {
            int node = -1;
            if (l.track == "@master") node = kMaxTracks;
            else
                for (auto& [id, slot] : m)
                    if (id == l.track) { node = slot; break; }
            int16_t* target = nullptr;
            if (node >= 0)
            {
                if (l.kind == AutoKind::Volume) target = &a->vol[(size_t) node];
                else if (l.kind == AutoKind::Pan && node < kMaxTracks) target = &a->pan[(size_t) node];
                else if (surroundParamOf (l.kind) >= 0 && node < kMaxTracks) target = &a->sur[(size_t) node][(size_t) surroundParamOf (l.kind)];
                else if (l.kind == AutoKind::PluginMix && l.pos >= 0 && l.pos < kAutoPositions) target = &a->mix[(size_t) node][(size_t) l.pos];
                else if (l.kind == AutoKind::PluginParam && l.pos >= 0 && l.pos < kAutoPositions)
                {
                    // DAW-E7c2: up to kMaxParamLanes parameters per insert; the excess is ignored (counted)
                    uint8_t& c = a->prmCount[(size_t) node][(size_t) l.pos];
                    if (c < mmph::kMaxParamLanes)
                    {
                        auto& pl = a->prm[(size_t) node][(size_t) l.pos][c++];
                        pl.id = l.param;
                        target = &pl.lane;
                    }
                }
                else if (l.kind == AutoKind::InsertMix && l.pos >= 0 && l.pos < mmdsp::kMaxInserts)
                {
                    target = &a->imix[(size_t) node][(size_t) l.pos];
                    a->insAny[(size_t) node] = 1;
                }
                else if (l.kind == AutoKind::InsertParam && l.pos >= 0 && l.pos < mmdsp::kMaxInserts && l.param < (uint32_t) mmdsp::kParams)
                {
                    uint8_t& c = a->iprmCount[(size_t) node][(size_t) l.pos];
                    if (c < kMaxInsertParamLanes)
                    {
                        auto& il = a->iprm[(size_t) node][(size_t) l.pos][c++];
                        il.idx = (uint8_t) l.param;
                        target = &il.lane;
                        a->insAny[(size_t) node] = 1;
                    }
                }
            }
            if (target == nullptr) { ++a->ignored; continue; }
            *target = (int16_t) a->lanes.size();
            a->lanes.push_back ({ (uint32_t) a->at.size(), (uint32_t) l.at.size() });
            a->at.insert (a->at.end(), l.at.begin(), l.at.end());
            a->v.insert (a->v.end(), l.v.begin(), l.v.end());
            a->hold.insert (a->hold.end(), l.hold.begin(), l.hold.end());
            ++a->applies;
        }
        a->cursor.reset (new AutoCursor[std::max<size_t> (1, a->lanes.size())]);
        return a;
    }

    int32_t pluginLatencyOf (const std::string& id) const
    {
        for (auto& [tid, l] : pluginLatency) if (tid == id) return l;
        return 0;
    }
    // ---- 3589a built-in chains carried by the graph ----
    static std::string insertProblem (const InsertSpec& s)
    {
        if (s.type >= mmdsp::kTypeCount) return "unknown processor type";
        if (! (s.mix >= 0.0f && s.mix <= 1.0f)) return "dry/wet out of range";
        for (float v : s.p)
            if (! std::isfinite (v) || std::fabs (v) > 1.0e6f) return "parameter out of range";
        return {};
    }
    // Look-ahead of a spec chain: the same sum builtinLatency makes over a slot's live types (bypass keeps the latency).
    int32_t specLatency (const std::vector<InsertSpec>& ins) const
    {
        int32_t sum = 0;
        for (auto& s : ins) sum += mmdsp::latencyFor ((mmdsp::FxType) s.type, s.p.data(), engine.sampleRate());
        return sum;
    }
    // 3589aa: delay/reverb positions on slots of tracks that left the graph are emptied so their buffers go back to the pool
    // (Engine::retireHeavy). Only while the committed graph is the only one the audio thread may render (applied, nothing
    // fading or waiting): then no graph uses those slots. Other positions of such a slot are left as they are (a fresh track
    // on the slot rewrites its whole chain anyway).
    void releaseUnusedChains()
    {
        reclaim();
        if (owned.size() != 1 || ! owned[0]->applied.load()) return;
        std::array<bool, kMaxTracks> used {};
        for (auto& [id, s] : model) used[(size_t) s] = true;
        for (int s = 0; s < kMaxTracks; ++s)
            if (! used[(size_t) s])
                for (int k = 0; k < mmdsp::kMaxInserts; ++k)
                {
                    auto& ip = engine.chain (s).ins[k];
                    if (ip.conv.load() != nullptr && mmdsp::needsConv ((mmdsp::FxType) ip.type.load()))
                    {
                        ip.type.store (0);
                        engine.detachConv (s, k); // the IR's memory goes too
                        continue;
                    }
                    if (ip.heavy.load() == nullptr || ! mmdsp::needsHeavy ((mmdsp::FxType) ip.type.load())) continue;
                    ip.type.store (0);
                    engine.retireHeavy (s, k);
                }
    }
    // FEATURE-convolution-reverb. Control thread. Position `pos` of chain `ci` is about to be written with `s`: a convolution
    // reverb gets a convolver for its IR settings (built here when they changed: IR generation + partition FFTs, tens of ms
    // for a long IR); any other type gives an attached convolver back (Engine::detachConv).
    void syncConv (int ci, int pos, const InsertSpec& s)
    {
        auto& ip = engine.chain (ci).ins[pos];
        if (! mmdsp::needsConv ((mmdsp::FxType) s.type))
        {
            if (ip.conv.load() != nullptr) engine.detachConv (ci, pos);
            return;
        }
        const double rate = engine.sampleRate();
        const bool user = userIrReady (s);
        const uint64_t tag = user ? userConvTag (s, rate) : convTag (s, rate);
        if (auto* have = ip.conv.load(); have != nullptr && have->tag == tag) return;
        auto c = user ? buildUserConv (s, rate) : nullptr;
        // A user IR that cannot be built: the built-in IR plays under the same tag (no rebuild on every write; main tells the editor).
        if (c == nullptr) c = buildConv (s, rate);
        if (c != nullptr) { c->tag = tag; engine.attachConv (ci, pos, std::move (c)); }
    }
    // Control thread. The user IR is used when source = own file (p7 = 1), the `ir` field named clips and every page of them
    // is in the store (main sends the field only after endClip; a clip dropped meanwhile falls back to the built-in IR).
    bool userIrReady (const InsertSpec& s) const
    {
        if (s.irCh == 0 || std::lround (s.p[7]) != 1 || store == nullptr) return false;
        auto whole = [this] (uint32_t h)
        {
            auto b = store->find (h);
            if (b == nullptr) return false;
            const int64_t len = b->length.load();
            if (len <= 0) return false;
            for (int64_t pg = 0, n = (len + kPageFrames - 1) / kPageFrames; pg < n; ++pg)
                if (! b->pageReady (pg)) return false;
            return true;
        };
        return whole (s.irClip) && (s.irCh != 4 || whole (s.irClip2));
    }
    // Identity of a user IR: clip handles (main gives a new handle to every load), layout, trim and rate. Bit 63 keeps it
    // apart from built-in tags.
    static uint64_t userConvTag (const InsertSpec& s, double rate)
    {
        uint64_t h = 0xcbf29ce484222325ull;
        for (uint64_t v : { (uint64_t) s.irClip, (uint64_t) s.irClip2, (uint64_t) s.irCh, (uint64_t) convTrimPermille (s), (uint64_t) std::llround (rate) })
            h = (h ^ v) * 0x100000001b3ull;
        return h | (1ull << 63);
    }
    std::unique_ptr<mmconv::Convolver> buildUserConv (const InsertSpec& s, double rate) const
    {
        if (! (rate > 0)) return nullptr;
        auto a = store->find (s.irClip);
        auto b = s.irCh == 4 ? store->find (s.irClip2) : nullptr;
        if (a == nullptr || (s.irCh == 4 && b == nullptr)) return nullptr;
        int64_t len = a->length.load();
        if (b != nullptr) len = std::min (len, b->length.load());
        if (len <= 0 || (double) len > mmconv::kMaxIrSeconds * rate) return nullptr;
        mmconv::IrData ir;
        ir.channels = s.irCh;
        for (int c = 0; c < ir.channels; ++c) ir.ch[c].assign ((size_t) len, 0.0f);
        // clip data is interleaved stereo; channel c of the IR = (clip, side) below
        for (int c = 0; c < ir.channels; ++c)
        {
            const ClipBuf& src = (c >= 2) ? *b : *a;
            const int side = ir.channels == 1 ? 0 : (c & 1);
            for (int64_t i = 0; i < len; ++i) ir.ch[c][(size_t) i] = src.data[(size_t) (2 * i + side)];
        }
        mmconv::trimIr (ir, convTrimPermille (s) / 10.0);
        const float* ch[mmconv::kMaxIrChannels] = {};
        for (int c = 0; c < ir.channels; ++c) ch[c] = ir.ch[c].data();
        return mmconv::Convolver::build (ch, ir.channels, ir.length(), rate);
    }
    static int convIrIndex (const InsertSpec& s) { return std::clamp ((int) std::lround (s.p[0]), 0, mmconv::kBuiltinIrCount - 1); }
    static int convTrimPermille (const InsertSpec& s) { return (int) std::lround (10.0 * mmdsp::clampf (s.p[2], 10, 100)); }
    // Identity of the built-in IR an insert asks for (0 is never a tag; user IRs use userConvTag).
    static uint64_t convTag (const InsertSpec& s, double rate)
    {
        return 1u + (uint64_t) convIrIndex (s) + ((uint64_t) convTrimPermille (s) << 8) + ((uint64_t) std::llround (rate) << 20);
    }
    static std::unique_ptr<mmconv::Convolver> buildConv (const InsertSpec& s, double rate)
    {
        if (! (rate > 0)) return nullptr;
        mmconv::IrData ir = mmconv::builtinIr (convIrIndex (s), rate);
        mmconv::trimIr (ir, convTrimPermille (s) / 10.0);
        const float* ch[mmconv::kMaxIrChannels] = {};
        for (int c = 0; c < ir.channels; ++c) ch[c] = ir.ch[c].data();
        return mmconv::Convolver::build (ch, ir.channels, ir.length(), rate);
    }
    // Delay/reverb positions of `ins` on chain `ci` that have no buffer attached yet.
    int heavyNeeded (int ci, const std::vector<InsertSpec>& ins)
    {
        int n = 0;
        for (size_t k = 0; k < ins.size() && k < (size_t) mmdsp::kMaxInserts; ++k)
            if (mmdsp::needsHeavy ((mmdsp::FxType) ins[k].type) && engine.chain (ci).ins[k].heavy.load() == nullptr) ++n;
        return n;
    }
    // Writes one position like setInsert (parameters, mix, bypass, then type). true = a value differed.
    static bool writeInsert (mmdsp::InsertParams& ip, const InsertSpec& s)
    {
        bool changed = ip.type.load() != s.type || ip.mix.load() != s.mix || ip.bypass.load() != s.bypass;
        for (int i = 0; i < mmdsp::kParams; ++i)
        {
            if (ip.p[i].load (std::memory_order_relaxed) != s.p[(size_t) i]) changed = true;
            ip.p[i].store (s.p[(size_t) i], std::memory_order_relaxed);
        }
        ip.mix.store (s.mix);
        ip.bypass.store (s.bypass);
        ip.type.store (s.type);
        return changed;
    }
    // Writes all kMaxInserts positions of chain `ci` (empty past the list). A fresh slot starts clean (flush, fault cleared);
    // a faulted chain that changed is retried from a clean state, as with setInsert. Heavy buffers were counted by setGraph.
    void applyChain (int ci, const std::vector<InsertSpec>& ins, bool fresh)
    {
        static const InsertSpec none {};
        bool changed = false;
        for (int k = 0; k < mmdsp::kMaxInserts; ++k)
        {
            const InsertSpec& s = k < (int) ins.size() ? ins[(size_t) k] : none;
            auto& ip = engine.chain (ci).ins[k];
            if (mmdsp::needsHeavy ((mmdsp::FxType) s.type) && ip.heavy.load() == nullptr)
                if (float* h = engine.claimHeavy()) ip.heavy.store (h, std::memory_order_release);
            syncConv (ci, k, s);
            changed = writeInsert (ip, s) || changed;
            if (! mmdsp::needsHeavy ((mmdsp::FxType) s.type)) engine.retireHeavy (ci, k); // 3589aa: no-op without a buffer
        }
        if (fresh || (changed && engine.nodeFaulted (ci))) engine.clearNodeFault (ci);
    }

    int32_t builtinLatency (int slot) const
    {
        if (slot < 0 || slot >= kMaxTracks) return 0;
        int32_t sum = 0;
        for (auto& ip : engine.chain (slot).ins) sum += mmdsp::insertLatency (ip, engine.sampleRate());
        return sum;
    }
    // Rings for a track: the cached ones when big enough (history kept across graph swaps), otherwise new zeroed ones.
    RingSet ringsFor (const std::string& id, int32_t srcMax, int32_t preMax, int32_t postMax)
    {
        RingSet was;
        for (auto& [tid, rs] : ringCache) if (tid == id) { was = rs; break; }
        auto pick = [] (const std::shared_ptr<mmpdc::DelayRing>& have, int32_t need) -> std::shared_ptr<mmpdc::DelayRing>
        {
            if (need <= 0) return {};
            const uint32_t cap = mmpdc::ringCapacity (need, kMaxBlock);
            if (have && have->capacity() >= cap) return have;
            return std::make_shared<mmpdc::DelayRing> (cap);
        };
        return RingSet { pick (was.src, srcMax), pick (was.pre, preMax), pick (was.post, postMax) };
    }

    void writeParams (int slot, const TrackSpec& t, bool fresh)
    {
        auto& p = engine.slot (slot);
        p.gain.store (t.gain);
        p.pan.store (t.pan);
        p.trim.store (t.trim);
        p.mute.store (t.mute);
        p.solo.store (t.solo);
        if (fresh) p.snap.store (true);
    }

    void flushIdle()
    {
        if (! engine.driven()) engine.service();
    }

    // Transport and swap commands are never dropped: wait for room (control thread only), give up after timeoutMs.
    bool send (const Command& c)
    {
        const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds (timeoutMs);
        while (! engine.tryPush (c))
        {
            if (! engine.driven()) engine.service();
            else std::this_thread::sleep_for (std::chrono::milliseconds (1));
            if (std::chrono::steady_clock::now() > until) return false;
        }
        return true;
    }

    std::string simple (CmdType t, int64_t at, int64_t a, int64_t b, bool flag)
    {
        if (at > kMaxSample) return "sample position out of range";
        Command c;
        c.type = t;
        c.at = at;
        c.a = a;
        c.b = b;
        c.flag = flag;
        if (! send (c)) return "engine busy: the command queue is full";
        flushIdle();
        return {};
    }
};
} // namespace mmrt
