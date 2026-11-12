// DAW-MC1 prototype: multicore rendering of a mixer graph (design: docs/spec/2026-11-11-multicore-audio-graph.md).
//
// DISABLED PROTOTYPE. Nothing in the service includes this header; kEnabledInService is false and RtEngine/Main are unchanged.
// It is compiled only into test/mc_bench.cpp (mm-mc-bench), which proves determinism (parallel == serial, bit for bit) and
// measures scaling. The graph here is a faithful model of the routed path of mmrt::Engine::mixGraph (source -> pan/polarity ->
// insert chain (real mmdsp::Chain) -> pre sends -> fader * folder gain -> post sends -> output to master or a later node), not the
// production graph; production integration is task 3516.
//
// Real-time rules (native/audio-service/README.md) hold for render()/participate(): no allocation, no locks, no I/O, bounded
// loops. The one documented exception is the level barrier: a thread that finds no unclaimed node in a level spins until the
// nodes claimed by other participants are done (bounded by the longest single node; measured as joinWaitNs).
#pragma once

#include "Dsp.h"
#include "RtEngine.h" // mmrt::panGains (same pan law table as the engine)
#include "RtThread.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <thread>
#include <vector>

#ifdef _WIN32
 #include <windows.h>
#else
 #include <semaphore.h>
#endif

namespace mmmc
{
constexpr bool kEnabledInService = false; // the flag: production engine never uses this prototype (DAW-MC1)
constexpr int kMaxNodes = 128;
constexpr int kMaxBlock = 4096;
constexpr int kMaxLevels = kMaxNodes + 1;
constexpr int kMaxWorkers = 31;

inline void cpuRelax() noexcept
{
#if MM_HAS_MXCSR
    _mm_pause();
#else
    std::this_thread::yield();
#endif
}

// ---- graph description (control side) ---------------------------------------------------------------------------------
struct SendSpec { int to = -1; float level = 0.5f; bool post = true; };
struct InsertSpec { mmdsp::FxType type = mmdsp::FxType::None; float mix = 1.0f; };
struct NodeSpec
{
    bool source = true;     // renders a deterministic test signal (a track); false = bus / aux return
    uint32_t seed = 1;
    float freq = 220.0f;
    float gain = 0.8f, pan = 0.0f, folderGain = 1.0f;
    bool invert = false;
    int outTo = -1;         // -1 master, >= 0 a LATER node, -2 no output
    std::vector<SendSpec> sends;
    std::vector<InsertSpec> inserts;
};
struct GraphSpec
{
    std::vector<NodeSpec> nodes;
    std::vector<InsertSpec> master;
    double rate = 48000.0;
};

// An input edge of a summing node, in the exact order the serial push path would add it.
struct Edge { int from = -1; uint8_t kind = 0; float level = 1.0f; }; // kind 0 = pre send, 1 = post send, 2 = main output

struct Node
{
    NodeSpec spec;
    float pl = 1.0f, pr = 1.0f, balL = 1.0f, balR = 1.0f;
    std::unique_ptr<mmdsp::Chain> chain; // per-node state: only the thread that renders the node this block touches it
    std::vector<std::unique_ptr<float[]>> heavy;
    double phase = 0.0;
    uint32_t rng = 1;
    std::unique_ptr<float[]> pre, post; // [2 * kMaxBlock]: post-insert pre-fader, post-fader (L then R)
    std::vector<Edge> inputs;           // pull list, ascending sender index then pre, post, main
    bool hasInput = false;
    int level = 0;
};

struct Graph
{
    double rate = 48000.0;
    std::vector<Node> nodes;
    std::vector<Edge> masterInputs;
    std::unique_ptr<mmdsp::Chain> masterChain;
    std::vector<std::unique_ptr<float[]>> masterHeavy;
    // topological levels (control side): nodes of level l are order[levelStart[l] .. levelStart[l+1])
    std::vector<int> order, levelStart;
    int levels() const { return (int) levelStart.size() - 1; }
};

inline void attachChain (mmdsp::Chain& c, const std::vector<InsertSpec>& ins, std::vector<std::unique_ptr<float[]>>& heavy)
{
    for (int k = 0; k < (int) ins.size() && k < mmdsp::kMaxInserts; ++k)
    {
        auto& ip = c.ins[k];
        float p[mmdsp::kParams];
        mmdsp::defaultParams (ins[(size_t) k].type, p);
        for (int j = 0; j < mmdsp::kParams; ++j) ip.p[j].store (p[j]);
        ip.mix.store (ins[(size_t) k].mix);
        if (mmdsp::needsHeavy (ins[(size_t) k].type))
        {
            heavy.emplace_back (new float[(size_t) mmdsp::kHeavyFrames * 2]());
            ip.heavy.store (heavy.back().get());
        }
        ip.type.store ((uint8_t) ins[(size_t) k].type); // type last, like Controller::setInsert
    }
}

// Control thread. Returns nullptr for an invalid graph (edge to an earlier/own node, too many nodes).
inline std::unique_ptr<Graph> buildGraph (const GraphSpec& s)
{
    const int n = (int) s.nodes.size();
    if (n > kMaxNodes) return nullptr;
    auto g = std::make_unique<Graph>();
    g->rate = s.rate;
    g->nodes.resize ((size_t) n);
    for (int i = 0; i < n; ++i)
    {
        auto& nd = g->nodes[(size_t) i];
        nd.spec = s.nodes[(size_t) i];
        if (nd.spec.outTo >= 0 && nd.spec.outTo <= i) return nullptr;
        if (nd.spec.outTo >= n) return nullptr;
        for (auto& sd : nd.spec.sends) if (sd.to <= i || sd.to >= n) return nullptr;
        mmrt::panGains (nd.spec.pan, nd.pl, nd.pr, 1);
        nd.balL = nd.spec.pan > 0.0f ? 1.0f - nd.spec.pan : 1.0f;
        nd.balR = nd.spec.pan < 0.0f ? 1.0f + nd.spec.pan : 1.0f;
        nd.chain = std::make_unique<mmdsp::Chain>();
        attachChain (*nd.chain, nd.spec.inserts, nd.heavy);
        nd.rng = nd.spec.seed * 2654435761u + 1u;
        nd.pre.reset (new float[2 * kMaxBlock]());
        nd.post.reset (new float[2 * kMaxBlock]());
    }
    // Input edges in the serial push order: sender i adds its pre sends, then post sends, then its main output.
    for (int i = 0; i < n; ++i)
    {
        auto& nd = g->nodes[(size_t) i];
        for (auto& sd : nd.spec.sends) if (! sd.post) g->nodes[(size_t) sd.to].inputs.push_back ({ i, 0, sd.level });
        for (auto& sd : nd.spec.sends) if (sd.post) g->nodes[(size_t) sd.to].inputs.push_back ({ i, 1, sd.level });
        if (nd.spec.outTo >= 0) g->nodes[(size_t) nd.spec.outTo].inputs.push_back ({ i, 2, 1.0f });
        else if (nd.spec.outTo == -1) g->masterInputs.push_back ({ i, 2, 1.0f });
    }
    int maxLevel = 0;
    for (int i = 0; i < n; ++i)
    {
        auto& nd = g->nodes[(size_t) i];
        nd.hasInput = ! nd.inputs.empty();
        for (auto& e : nd.inputs) nd.level = std::max (nd.level, g->nodes[(size_t) e.from].level + 1);
        maxLevel = std::max (maxLevel, nd.level);
    }
    for (int l = 0; l <= maxLevel; ++l)
    {
        g->levelStart.push_back ((int) g->order.size());
        for (int i = 0; i < n; ++i) if (g->nodes[(size_t) i].level == l) g->order.push_back (i);
    }
    g->levelStart.push_back ((int) g->order.size());
    g->masterChain = std::make_unique<mmdsp::Chain>();
    attachChain (*g->masterChain, s.master, g->masterHeavy);
    return g;
}

// ---- per-node arithmetic (shared by the serial reference and the parallel path) ---------------------------------------
// `bl/br` = this node's summed input (double), or nullptr. Writes node.pre / node.post. Audio-thread safe.
inline void renderNode (Graph& g, Node& nd, const double* bl, const double* br, int n) noexcept
{
    float mono[kMaxBlock];
    if (nd.spec.source)
    {
        // Deterministic test signal: sine + quiet white noise (sample-sequential state, block independent).
        const double inc = 6.283185307179586 * (double) nd.spec.freq / g.rate;
        for (int i = 0; i < n; ++i)
        {
            nd.rng ^= nd.rng << 13; nd.rng ^= nd.rng >> 17; nd.rng ^= nd.rng << 5;
            const float noise = ((float) (nd.rng & 0xffffu) / 32768.0f - 1.0f) * 0.05f;
            mono[i] = (float) (0.3 * std::sin (nd.phase)) + noise;
            nd.phase += inc;
            if (nd.phase > 6.283185307179586) nd.phase -= 6.283185307179586;
        }
    }
    else
        std::memset (mono, 0, sizeof (float) * (size_t) n);
    float* tl = nd.pre.get();
    float* tr = nd.pre.get() + kMaxBlock;
    const float pol = nd.spec.invert ? -1.0f : 1.0f;
    for (int i = 0; i < n; ++i)
    {
        double a = mono[i] * nd.pl, b = mono[i] * nd.pr;
        if (bl != nullptr) { a += bl[i] * nd.balL; b += br[i] * nd.balR; }
        tl[i] = (float) (a * pol);
        tr[i] = (float) (b * pol);
    }
    if (nd.chain->active()) nd.chain->process (tl, tr, n, g.rate);
    float* ol = nd.post.get();
    float* orr = nd.post.get() + kMaxBlock;
    const float k = nd.spec.gain * nd.spec.folderGain;
    for (int i = 0; i < n; ++i) { ol[i] = tl[i] * k; orr[i] = tr[i] * k; }
}

// Adds one edge's contribution into a double accumulator (identical arithmetic in push and pull).
inline void addEdge (const Graph& g, const Edge& e, double* L, double* R, int n) noexcept
{
    const Node& src = g.nodes[(size_t) e.from];
    const float* sl = e.kind == 0 ? src.pre.get() : src.post.get();
    const float* sr = sl + kMaxBlock;
    if (e.kind == 2) { for (int i = 0; i < n; ++i) { L[i] += sl[i]; R[i] += sr[i]; } }
    else { for (int i = 0; i < n; ++i) { L[i] += sl[i] * e.level; R[i] += sr[i] * e.level; } }
}

inline void finishMaster (Graph& g, const double* L, const double* R, float* outL, float* outR, int n) noexcept
{
    for (int i = 0; i < n; ++i) { outL[i] = (float) L[i]; outR[i] = (float) R[i]; }
    if (g.masterChain->active()) g.masterChain->process (outL, outR, n, g.rate);
}

// ---- serial reference: today's push order (index order, bus accumulators filled by the senders) -----------------------
class SerialRenderer
{
public:
    SerialRenderer() : bus ((size_t) kMaxNodes * 2 * kMaxBlock, 0.0), accL ((size_t) kMaxBlock), accR ((size_t) kMaxBlock) {}
    void render (Graph& g, float* outL, float* outR, int n) noexcept
    {
        mmdsp::ScopedNoDenormals ftz;
        const int count = (int) g.nodes.size();
        for (int i = 0; i < count; ++i)
            if (g.nodes[(size_t) i].hasInput)
            {
                std::memset (busL (i), 0, sizeof (double) * (size_t) n);
                std::memset (busR (i), 0, sizeof (double) * (size_t) n);
            }
        std::fill_n (accL.data(), n, 0.0);
        std::fill_n (accR.data(), n, 0.0);
        for (int i = 0; i < count; ++i)
        {
            auto& nd = g.nodes[(size_t) i];
            renderNode (g, nd, nd.hasInput ? busL (i) : nullptr, nd.hasInput ? busR (i) : nullptr, n);
            for (auto& sd : nd.spec.sends) if (! sd.post) addEdge (g, { i, 0, sd.level }, busL (sd.to), busR (sd.to), n);
            for (auto& sd : nd.spec.sends) if (sd.post) addEdge (g, { i, 1, sd.level }, busL (sd.to), busR (sd.to), n);
            if (nd.spec.outTo >= 0) addEdge (g, { i, 2, 1.0f }, busL (nd.spec.outTo), busR (nd.spec.outTo), n);
            else if (nd.spec.outTo == -1) addEdge (g, { i, 2, 1.0f }, accL.data(), accR.data(), n);
        }
        finishMaster (g, accL.data(), accR.data(), outL, outR, n);
    }
private:
    std::vector<double> bus, accL, accR;
    double* busL (int i) { return bus.data() + (size_t) i * 2 * kMaxBlock; }
    double* busR (int i) { return bus.data() + (size_t) i * 2 * kMaxBlock + kMaxBlock; }
};

// ---- worker wake-up (one auto-reset event / semaphore per worker; posting never blocks) -------------------------------
class Wake
{
public:
#ifdef _WIN32
    Wake() : h (CreateEventW (nullptr, FALSE, FALSE, nullptr)) {}
    ~Wake() { if (h != nullptr) CloseHandle (h); }
    bool ok() const { return h != nullptr; }
    void post() noexcept { SetEvent (h); }   // an already-set event stays set: extra wakes never accumulate
    void wait() noexcept { WaitForSingleObject (h, INFINITE); }
private:
    HANDLE h;
#else
    Wake() { okFlag = sem_init (&s, 0, 0) == 0; }
    ~Wake() { if (okFlag) sem_destroy (&s); }
    bool ok() const { return okFlag; }
    void post() noexcept { sem_post (&s); } // stale extra wakes are harmless (generation check)
    void wait() noexcept { while (sem_wait (&s) != 0) {} }
private:
    sem_t s;
    bool okFlag = false;
#endif
    Wake (const Wake&) = delete;
    Wake& operator= (const Wake&) = delete;
};

struct PoolStats
{
    std::atomic<uint64_t> blocks { 0 }, joinWaitNs { 0 }, worstJoinWaitNs { 0 };
    std::atomic<uint64_t> nodesByAudioThread { 0 }, nodesByWorkers { 0 };
};

// ---- parallel renderer: level scheduler + pull summing ------------------------------------------------------------------
class ParallelRenderer
{
public:
    explicit ParallelRenderer (int workers, bool rtPriority = true)
        : bus ((size_t) kMaxNodes * 2 * kMaxBlock, 0.0), accL ((size_t) kMaxBlock), accR ((size_t) kMaxBlock)
    {
        workers = std::clamp (workers, 0, kMaxWorkers);
        for (int w = 0; w < workers; ++w)
        {
            wakes.emplace_back (new Wake());
            if (! wakes.back()->ok()) { wakes.pop_back(); break; } // fallback: fewer workers (0 = single thread)
        }
        for (int w = 0; w < (int) wakes.size(); ++w)
            threads.emplace_back ([this, w, rtPriority] { workerLoop (w, rtPriority); });
    }
    ~ParallelRenderer()
    {
        quit.store (true, std::memory_order_release);
        for (auto& w : wakes) w->post();
        for (auto& t : threads) t.join();
    }
    ParallelRenderer (const ParallelRenderer&) = delete;
    ParallelRenderer& operator= (const ParallelRenderer&) = delete;
    int workerCount() const { return (int) threads.size(); }
    PoolStats stats;

    // Audio thread. `g` must stay alive and unchanged until this returns (it does: every node is done before return).
    void render (Graph& g, float* outL, float* outR, int n) noexcept
    {
        mmdsp::ScopedNoDenormals ftz;
        const uint64_t gen = ++genCounter;
        const int L = std::min (g.levels(), kMaxLevels);
        for (int l = 0; l < L; ++l)
        {
            claim[(size_t) l].store (gen << 32, std::memory_order_relaxed);
            done[(size_t) l].store (0, std::memory_order_relaxed);
        }
        auto& slot = slots[gen & 1];
        slot.graph.store (&g, std::memory_order_relaxed);
        slot.frames.store (n, std::memory_order_relaxed);
        current.store (gen, std::memory_order_release);
        bool wide = false;
        for (int l = 0; l < L; ++l) wide = wide || (g.levelStart[(size_t) l + 1] - g.levelStart[(size_t) l]) > 1;
        if (wide) for (auto& w : wakes) w->post();
        const uint64_t waited = participate (g, gen, n, true);
        stats.joinWaitNs.fetch_add (waited, std::memory_order_relaxed);
        if (waited > stats.worstJoinWaitNs.load (std::memory_order_relaxed)) stats.worstJoinWaitNs.store (waited, std::memory_order_relaxed);
        stats.blocks.fetch_add (1, std::memory_order_relaxed);
        std::fill_n (accL.data(), n, 0.0);
        std::fill_n (accR.data(), n, 0.0);
        for (auto& e : g.masterInputs) addEdge (g, e, accL.data(), accR.data(), n);
        finishMaster (g, accL.data(), accR.data(), outL, outR, n);
    }

private:
    std::vector<double> bus, accL, accR;
    std::vector<std::unique_ptr<Wake>> wakes;
    std::vector<std::thread> threads;
    std::atomic<bool> quit { false };
    std::atomic<uint64_t> current { 0 };
    uint64_t genCounter = 0; // audio thread only
    struct Slot { std::atomic<Graph*> graph { nullptr }; std::atomic<int> frames { 0 }; };
    Slot slots[2];
    std::atomic<uint64_t> claim[kMaxLevels];
    std::atomic<uint32_t> done[kMaxLevels];

    double* busL (int i) { return bus.data() + (size_t) i * 2 * kMaxBlock; }
    double* busR (int i) { return bus.data() + (size_t) i * 2 * kMaxBlock + kMaxBlock; }

    // Pull: sum this node's inputs in fixed edge order, then render it. Only this thread touches node i this block.
    void runNode (Graph& g, int i, int n) noexcept
    {
        auto& nd = g.nodes[(size_t) i];
        if (nd.hasInput)
        {
            double* L = busL (i);
            double* R = busR (i);
            std::memset (L, 0, sizeof (double) * (size_t) n);
            std::memset (R, 0, sizeof (double) * (size_t) n);
            for (auto& e : nd.inputs) addEdge (g, e, L, R, n);
            renderNode (g, nd, L, R, n);
        }
        else
            renderNode (g, nd, nullptr, nullptr, n);
    }

    // Returns ns spent spinning at barriers. Workers return early when the generation moves on.
    uint64_t participate (Graph& g, uint64_t gen, int n, bool audioThread) noexcept
    {
        uint64_t spun = 0;
        const int L = std::min (g.levels(), kMaxLevels);
        for (int l = 0; l < L; ++l)
        {
            const int start = g.levelStart[(size_t) l];
            const uint32_t size = (uint32_t) (g.levelStart[(size_t) l + 1] - start);
            auto& c = claim[(size_t) l];
            for (;;)
            {
                uint64_t v = c.load (std::memory_order_acquire);
                if ((v >> 32) != gen) return spun;
                const uint32_t idx = (uint32_t) (v & 0xffffffffu);
                if (idx >= size) break;
                if (! c.compare_exchange_weak (v, v + 1, std::memory_order_acq_rel)) continue;
                runNode (g, g.order[(size_t) start + idx], n);
                (audioThread ? stats.nodesByAudioThread : stats.nodesByWorkers).fetch_add (1, std::memory_order_relaxed);
                done[(size_t) l].fetch_add (1, std::memory_order_acq_rel);
            }
            if (done[(size_t) l].load (std::memory_order_acquire) < size)
            {
                const auto t0 = std::chrono::steady_clock::now();
                while (done[(size_t) l].load (std::memory_order_acquire) < size)
                {
                    if (! audioThread && current.load (std::memory_order_acquire) != gen) return spun;
                    cpuRelax();
                }
                spun += (uint64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - t0).count();
            }
        }
        return spun;
    }

    void workerLoop (int w, bool rtPriority)
    {
        void* mmcss = nullptr;
        const mmrt::RtPriority prio = rtPriority ? mmrt::applyRtPriority (mmcss) : mmrt::RtPriority::None;
        uint64_t last = 0;
        for (;;)
        {
            wakes[(size_t) w]->wait();
            if (quit.load (std::memory_order_acquire)) break;
            const uint64_t gen = current.load (std::memory_order_acquire);
            if (gen == last) continue;
            last = gen;
            auto& slot = slots[gen & 1];
            Graph* g = slot.graph.load (std::memory_order_relaxed);
            const int n = slot.frames.load (std::memory_order_relaxed);
            if (current.load (std::memory_order_acquire) != gen || g == nullptr) continue; // slot reused: block already over
            mmdsp::ScopedNoDenormals ftz;
            participate (*g, gen, n, false);
        }
        mmrt::revertRtPriority (mmcss, prio);
    }
};
} // namespace mmmc
