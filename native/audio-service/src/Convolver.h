// Partitioned FFT convolution for the built-in convolution reverb. Header only, standard C++17, no JUCE.
//
// Why our own instead of juce::dsp::Convolution: Dsp.h and its test targets (mm-dsp-test, mm-rt-test, mm-pdc-test) are
// JUCE-free, and JUCE's convolution loads/swaps impulse responses on its own background thread, so when a new IR becomes
// audible depends on thread timing. The engine needs the opposite: an offline render and the live engine at any block size
// and any worker count must produce the same samples. This convolver is sample-sequential: all work is tied to the absolute
// input sample count (a "tick" every kLat frames), never to callback sizes or threads, so the output is bit-identical for
// any block size / segment cut.
//
// Layout (non-uniform partitioning, three uniform stages):
//   head   partition kLat (128)  covers IR [0, 1920)            computed whole at every tick
//   mid    partition 1024        covers IR [1920, 16256)        work spread over the 8 ticks after its block completed
//   tail   partition 8192        covers IR [16256, end)         work spread over the 64 ticks after its block completed
// A stage with partition P starts at IR offset 2P - kLat, so its results are first needed P frames after its input block
// completed: its FFT / multiply-accumulate / inverse FFT are spread over those ticks (no CPU spike every 8192 frames).
// Latency: exactly kLat frames (reported to PDC by the insert). Output = the wet signal only.
//
// Threads: build() and everything that allocates run on the control thread. process() runs on the audio thread: no
// allocation, no locks, no I/O (it only touches vectors sized by build()).
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <vector>

namespace mmconv
{
constexpr int kLat = 128;                   // frames of latency (= head partition)
constexpr double kMaxIrSeconds = 12.0;      // longest IR accepted (at the engine rate)
constexpr int kMaxIrChannels = 4;           // 1 mono, 2 stereo, 4 true stereo (L->L, L->R, R->L, R->R)
constexpr int kMaxPreFrames = 38400;        // pre-delay ceiling: 200 ms at 192 kHz

struct Cpx { float re, im; };

// Complex radix-2 FFT of size n (power of two). Tables built on the control thread.
class Fft
{
public:
    explicit Fft (int size) : n (size), rev ((size_t) size), tw ((size_t) std::max (1, size / 2))
    {
        int bits = 0;
        while ((1 << bits) < n) ++bits;
        for (int i = 0; i < n; ++i)
        {
            int r = 0;
            for (int b = 0; b < bits; ++b) if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
            rev[(size_t) i] = r;
        }
        for (int k = 0; k < n / 2; ++k)
        {
            const double a = -6.283185307179586 * k / n;
            tw[(size_t) k] = { (float) std::cos (a), (float) std::sin (a) };
        }
    }
    int size() const { return n; }
    int log2n() const { int b = 0; while ((1 << b) < n) ++b; return b; }
    // In place. inverse = e^{+i} kernel, unnormalised.
    void run (Cpx* d, bool inverse) const { reorder (d); passes (d, inverse, 1, log2n()); }
    // The two halves of run(), so a large transform can be spread over several ticks: the bit-reversal, then butterfly
    // passes l0..l1 (pass l combines blocks of 2^l values; all passes 1..log2n in order complete the transform).
    void reorder (Cpx* d) const
    {
        for (int i = 0; i < n; ++i)
        {
            const int r = rev[(size_t) i];
            if (r > i) std::swap (d[i], d[r]);
        }
    }
    void passes (Cpx* d, bool inverse, int l0, int l1) const
    {
        for (int len = 1 << l0; len <= (1 << l1) && len <= n; len <<= 1)
        {
            const int half = len >> 1, step = n / len;
            for (int i = 0; i < n; i += len)
                for (int j = 0; j < half; ++j)
                {
                    const Cpx w = tw[(size_t) (j * step)];
                    const float wi = inverse ? -w.im : w.im;
                    Cpx& a = d[i + j];
                    Cpx& b = d[i + j + half];
                    const float vr = b.re * w.re - b.im * wi;
                    const float vi = b.re * wi + b.im * w.re;
                    b.re = a.re - vr; b.im = a.im - vi;
                    a.re += vr; a.im += vi;
                }
        }
    }
private:
    int n;
    std::vector<int> rev;
    std::vector<Cpx> tw;
};

// Real FFT of size N (power of two, >= 4) through one complex FFT of size N/2. Spectra hold N/2 + 1 bins.
class RealFft
{
public:
    explicit RealFft (int size) : N (size), h (size / 2), fft (size / 2), w ((size_t) (size / 2 + 1))
    {
        for (int k = 0; k <= h; ++k)
        {
            const double a = -6.283185307179586 * k / N;
            w[(size_t) k] = { (float) std::cos (a), (float) std::sin (a) };
        }
    }
    // x: N samples. X: h + 1 bins. z: h scratch.
    void forward (const float* x, Cpx* X, Cpx* z) const
    {
        forwardPack (x, z);
        fft.passes (z, false, 1, passCount());
        forwardPost (z, X);
    }
    void inverse (const Cpx* X, float* x, Cpx* z) const
    {
        inversePre (X, z);
        fft.passes (z, true, 1, passCount());
        inverseUnpack (z, x);
    }
    // Steps of forward() / inverse() (pack, passes 1..passCount(), post), so a stage can run them on different ticks.
    int passCount() const { return fft.log2n(); }
    const Fft& complexFft() const { return fft; }
    void forwardPack (const float* x, Cpx* z) const
    {
        for (int k = 0; k < h; ++k) z[k] = { x[2 * k], x[2 * k + 1] };
        fft.reorder (z);
    }
    void forwardPost (const Cpx* z, Cpx* X) const
    {
        for (int k = 0; k <= h; ++k)
        {
            const Cpx a = z[k % h];
            const Cpx b = { z[(h - k) % h].re, -z[(h - k) % h].im }; // conj (Z[h - k])
            const float er = 0.5f * (a.re + b.re), ei = 0.5f * (a.im + b.im);
            const float dr = a.re - b.re, di = a.im - b.im;
            const float orr = 0.5f * di, oi = -0.5f * dr;             // (a - b) / 2i
            const Cpx wk = w[(size_t) k];
            X[k] = { er + wk.re * orr - wk.im * oi, ei + wk.re * oi + wk.im * orr };
        }
    }
    // X: h + 1 bins -> x: N samples, scaled by h (the caller folds 1/h into its filter spectra).
    void inversePre (const Cpx* X, Cpx* z) const
    {
        for (int k = 0; k < h; ++k)
        {
            const Cpx a = X[k];
            const Cpx b = { X[h - k].re, -X[h - k].im };
            const float er = 0.5f * (a.re + b.re), ei = 0.5f * (a.im + b.im);
            const float dr = 0.5f * (a.re - b.re), di = 0.5f * (a.im - b.im);
            const Cpx wk = w[(size_t) k];                             // O = d * conj (W^k)
            const float orr = dr * wk.re + di * wk.im, oi = di * wk.re - dr * wk.im;
            z[k] = { er - oi, ei + orr };                             // E + i O
        }
        fft.reorder (z);
    }
    void inverseUnpack (const Cpx* z, float* x) const
    {
        for (int k = 0; k < h; ++k) { x[2 * k] = z[k].re; x[2 * k + 1] = z[k].im; }
    }
    int size() const { return N; }
private:
    int N, h;
    Fft fft;
    std::vector<Cpx> w;
};

// The convolution engine for one insert: one IR (1, 2 or 4 channels), stereo in, stereo out (wet only).
class Convolver
{
public:
    // Control thread. ir[c] points to `len` samples of IR channel c (already at the engine rate, trimmed, scaled).
    // channels 1 (mono, both sides), 2 (stereo, L->L and R->R) or 4 (true stereo L->L, L->R, R->L, R->R).
    // Returns null for no channels / no samples / longer than kMaxIrSeconds at `rate`.
    static std::unique_ptr<Convolver> build (const float* const* ir, int channels, int len, double rate)
    {
        if (ir == nullptr || (channels != 1 && channels != 2 && channels != 4) || len <= 0) return nullptr;
        if ((double) len > kMaxIrSeconds * rate + 0.5) return nullptr;
        std::unique_ptr<Convolver> c (new Convolver());
        c->irCh = channels;
        c->irLen = len;
        static const int sizes[3] = { kLat, 1024, 8192 };
        int begin = 0;
        for (int s = 0; s < 3 && begin < len; ++s)
        {
            const int P = sizes[s];
            const int end = s + 1 < 3 ? std::min (len, 2 * sizes[s + 1] - kLat) : len;
            if (end <= begin) continue;
            c->stages.emplace_back (new Stage (P, begin, (end - begin + P - 1) / P, channels));
            Stage& st = *c->stages.back();
            std::vector<float> frame ((size_t) (2 * P), 0.0f);
            const float scale = 1.0f / (float) P; // the inverse real FFT returns P x the signal
            for (int ch = 0; ch < channels; ++ch)
                for (int k = 0; k < st.parts; ++k)
                {
                    std::fill (frame.begin(), frame.end(), 0.0f);
                    for (int j = 0; j < P; ++j)
                    {
                        const int i = begin + k * P + j;
                        if (i < end) frame[(size_t) j] = ir[ch][i] * scale;
                    }
                    st.fft.forward (frame.data(), st.H[(size_t) ch].data() + (size_t) k * (size_t) (P + 1), st.z.data());
                }
            begin = end;
        }
        c->reset();
        return c;
    }

    int channels() const { return irCh; }
    int length() const { return irLen; }
    // Control thread only: which IR settings this convolver was built from (the engine compares it to skip rebuilds).
    uint64_t tag = 0;
    // Bytes held (diagnostics / memory budget).
    size_t bytes() const
    {
        size_t b = sizeof (*this) + (inRing[0].size() + inRing[1].size() + outRing[0].size() + outRing[1].size()) * sizeof (float);
        for (auto& s : stages) b += s->bytes();
        return b;
    }

    // Control or audio thread (allocation-free): silence, history forgotten, sample counter back to 0. Cheap enough for the
    // audio thread (a flush / an insert going idle): only the output ring (512 KB) and the spectra being summed are cleared;
    // input before the reset reads as silence and delay-line slots older than the reset are skipped (Stage::filled).
    void reset()
    {
        for (int ch = 0; ch < 2; ++ch) std::fill (outRing[ch].begin(), outRing[ch].end(), 0.0f);
        for (auto& s : stages) s->clear();
        pos = 0;
    }

    // Audio thread. In place on L/R (n frames): the input is replaced by the wet output, kLat frames late.
    // pre: pre-delay of the input in frames (0..kMaxPreFrames), read at every tick.
    void process (float* L, float* R, int n, int pre = 0)
    {
        pre = std::clamp (pre, 0, kMaxPreFrames);
        int i = 0;
        while (i < n)
        {
            const int toTick = kLat - (int) (pos % kLat);
            const int m = std::min (toTick, n - i);
            for (int j = 0; j < m; ++j)
            {
                const size_t w = (size_t) ((pos + j) & kRingMask);
                inRing[0][w] = L[i + j];
                inRing[1][w] = R[i + j];
                L[i + j] = outRing[0][w];
                R[i + j] = outRing[1][w];
                outRing[0][w] = 0.0f;
                outRing[1][w] = 0.0f;
            }
            pos += m;
            i += m;
            if (pos % kLat == 0) tick (pre);
        }
    }

private:
    // Rings indexed by the absolute sample count. Input: the longest frame (2 x 8192) plus the pre-delay ceiling.
    // Output: results are written at most 2 x 8192 frames ahead.
    static constexpr int kRingBits = 16;
    static constexpr int64_t kRingMask = (1 << kRingBits) - 1;

    // One step of a stage's job. Pack: the input frame into the FFT scratch (+ bit reversal); Pass: butterfly passes a..b;
    // Post: the finished spectrum into the delay line; Mac: partitions [a, b); InvPre / InvPass / Emit: the inverse for an output.
    enum class Op : uint8_t { Pack, Pass, Post, Mac, InvPre, InvPass, Emit };
    struct Item { Op op; int ch, a, b; };

    struct Stage
    {
        int P, offset, parts, irCh, units;
        RealFft fft;
        std::vector<Item> items;              // the job, in order
        std::vector<int> unitFirst;           // items of unit u: [unitFirst[u], unitFirst[u + 1])
        std::vector<Cpx> H[kMaxIrChannels];   // parts x (P + 1) spectra per IR channel (already scaled)
        std::vector<Cpx> X[2];                // frequency-domain delay line per input channel: parts slots
        std::vector<Cpx> acc[2];              // output spectra being summed
        std::vector<Cpx> z;                   // FFT scratch (P)
        std::vector<float> t;                 // time-domain frame (2P)
        int newest = 0;                       // FDL slot of the newest input spectrum
        int filled = 0;                       // FDL slots written since the last reset (older ones are stale, never read)
        int64_t jobEnd = -1;                  // absolute sample count where the block being worked on ended (-1 = idle)
        int unit = 0;                         // next work unit of that job
        int jobPre = 0;

        Stage (int p, int off, int nParts, int ch)
            : P (p), offset (off), parts (nParts), irCh (ch), units (p / kLat), fft (2 * p),
              z ((size_t) p), t ((size_t) (2 * p))
        {
            const size_t bins = (size_t) (P + 1);
            for (int c = 0; c < ch; ++c) H[c].assign ((size_t) parts * bins, Cpx { 0, 0 });
            for (int c = 0; c < 2; ++c) { X[c].assign ((size_t) parts * bins, Cpx { 0, 0 }); acc[c].assign (bins, Cpx { 0, 0 }); }
            schedule();
        }
        // Splits the job over `units` ticks. The head does everything in its one tick. Large stages (>= 32 ticks) also split
        // each transform into pack / 3 pass groups / post, so no tick carries a whole 16384-point FFT; the rest of the ticks
        // share the multiply-accumulate.
        void schedule()
        {
            std::vector<std::vector<Item>> u;
            const int n = fft.passCount();
            const bool split = units >= 32;
            auto transform = [&] (bool inv, int ch) {
                const Op first = inv ? Op::InvPre : Op::Pack, mid = inv ? Op::InvPass : Op::Pass, last = inv ? Op::Emit : Op::Post;
                if (! split) { u.push_back ({ { first, ch, 0, 0 }, { mid, ch, 1, n }, { last, ch, 0, 0 } }); return; }
                u.push_back ({ { first, ch, 0, 0 } });
                for (int g = 0; g < 3; ++g) u.push_back ({ { mid, ch, 1 + g * n / 3, (g + 1) * n / 3 } });
                u.push_back ({ { last, ch, 0, 0 } });
            };
            transform (false, 0);
            transform (false, 1);
            const int fwdUnits = (int) u.size();
            std::vector<std::vector<Item>> inv;
            std::swap (u, inv);
            transform (true, 0);
            transform (true, 1);
            std::swap (u, inv);
            if (units == 1)
            {
                std::vector<Item> all;
                for (auto& v : u) all.insert (all.end(), v.begin(), v.end());
                all.push_back ({ Op::Mac, 0, 0, parts });
                for (auto& v : inv) all.insert (all.end(), v.begin(), v.end());
                u.assign (1, all);
            }
            else
            {
                const int slices = std::max (1, units - fwdUnits - (int) inv.size());
                for (int g = 0; g < slices; ++g) u.push_back ({ { Op::Mac, 0, g * parts / slices, (g + 1) * parts / slices } });
                for (auto& v : inv) u.push_back (v);
            }
            units = (int) u.size();
            items.clear(); unitFirst.assign (1, 0);
            for (auto& v : u) { items.insert (items.end(), v.begin(), v.end()); unitFirst.push_back ((int) items.size()); }
        }
        size_t bytes() const
        {
            size_t b = sizeof (*this) + (z.size() + acc[0].size() + acc[1].size() + X[0].size() + X[1].size()) * sizeof (Cpx) + t.size() * sizeof (float);
            for (auto& h : H) b += h.size() * sizeof (Cpx);
            return b;
        }
        void clear()
        {
            for (auto& a : acc) std::fill (a.begin(), a.end(), Cpx { 0, 0 });
            newest = 0; filled = 0; jobEnd = -1; unit = 0; jobPre = 0;
        }
    };

    std::vector<std::unique_ptr<Stage>> stages;
    std::vector<float> inRing[2] { std::vector<float> ((size_t) 1 << kRingBits, 0.0f), std::vector<float> ((size_t) 1 << kRingBits, 0.0f) };
    std::vector<float> outRing[2] { std::vector<float> ((size_t) 1 << kRingBits, 0.0f), std::vector<float> ((size_t) 1 << kRingBits, 0.0f) };
    int irCh = 0, irLen = 0;
    int64_t pos = 0; // input frames taken so far

    Convolver() = default;

    // Runs one step of stage s's job for the input block ending at `end` (pre-delay `pre`).
    void step (Stage& s, const Item& it, int64_t end, int pre)
    {
        switch (it.op)
        {
            case Op::Pack:
            {
                // the 2P input frame of channel ch ending at `end` (minus the pre-delay); the first channel opens a new FDL slot
                if (it.ch == 0) { s.newest = (s.newest + 1) % s.parts; s.filled = std::min (s.filled + 1, s.parts); }
                const int64_t from = end - pre - 2 * s.P;
                const int silent = (int) std::clamp<int64_t> (-from, 0, 2 * s.P); // before the reset = silence
                for (int j = 0; j < silent; ++j) s.t[(size_t) j] = 0.0f;
                for (int j = silent; j < 2 * s.P; ++j) s.t[(size_t) j] = inRing[it.ch][(size_t) ((from + j) & kRingMask)];
                s.fft.forwardPack (s.t.data(), s.z.data());
                break;
            }
            case Op::Pass: s.fft.complexFft().passes (s.z.data(), false, it.a, it.b); break;
            case Op::Post: s.fft.forwardPost (s.z.data(), s.X[it.ch].data() + (size_t) s.newest * (size_t) (s.P + 1)); break;
            case Op::Mac: macAll (s, it.a, it.b); break;
            case Op::InvPre: s.fft.inversePre (s.acc[it.ch].data(), s.z.data()); break;
            case Op::InvPass: s.fft.complexFft().passes (s.z.data(), true, it.a, it.b); break;
            case Op::Emit:
            {
                // the last P samples are the outputs for the inputs [end - P, end), heard kLat + offset later
                s.fft.inverseUnpack (s.z.data(), s.t.data());
                const int64_t at = end - s.P + kLat + s.offset;
                float* o = outRing[it.ch].data();
                for (int j = 0; j < s.P; ++j) o[(size_t) ((at + j) & kRingMask)] += s.t[(size_t) (s.P + j)];
                std::fill (s.acc[it.ch].begin(), s.acc[it.ch].end(), Cpx { 0, 0 });
                break;
            }
        }
    }
    // acc[out] += H[ir] x X[in] for partitions [k0, k1).
    static void mac (Stage& s, int in, int ir, int out, int k0, int k1)
    {
        const int bins = s.P + 1;
        Cpx* a = s.acc[out].data();
        k1 = std::min (k1, s.filled);
        for (int k = k0; k < k1; ++k)
        {
            const int slot = (s.newest - k + s.parts) % s.parts;
            const Cpx* x = s.X[in].data() + (size_t) slot * (size_t) bins;
            const Cpx* h = s.H[ir].data() + (size_t) k * (size_t) bins;
            for (int b = 0; b < bins; ++b)
            {
                a[b].re += x[b].re * h[b].re - x[b].im * h[b].im;
                a[b].im += x[b].re * h[b].im + x[b].im * h[b].re;
            }
        }
    }
    void macAll (Stage& s, int k0, int k1)
    {
        if (irCh == 4)
        {
            mac (s, 0, 0, 0, k0, k1); mac (s, 1, 2, 0, k0, k1);
            mac (s, 0, 1, 1, k0, k1); mac (s, 1, 3, 1, k0, k1);
        }
        else
        {
            mac (s, 0, 0, 0, k0, k1);
            mac (s, 1, irCh == 2 ? 1 : 0, 1, k0, k1);
        }
    }
    // One tick (every kLat input frames, after the frame ending at `pos` was taken). A stage whose block just completed
    // starts a job (its previous job finished at its last unit, one tick earlier); each tick runs one unit of it.
    void tick (int pre)
    {
        for (auto& sp : stages)
        {
            Stage& s = *sp;
            if (pos % s.P == 0) { s.jobEnd = pos; s.unit = 0; s.jobPre = pre; }
            if (s.jobEnd < 0) continue;
            const int u = s.unit++;
            for (int i = s.unitFirst[(size_t) u]; i < s.unitFirst[(size_t) u + 1]; ++i) step (s, s.items[(size_t) i], s.jobEnd, s.jobPre);
            if (s.unit >= s.units) s.jobEnd = -1;
        }
    }
};
} // namespace mmconv
