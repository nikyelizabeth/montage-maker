// DAW-GAP-MT1: loudness and true-peak analysis (ITU-R BS.1770-4, EBU R128 / Tech 3341 / Tech 3342).
//
// Own implementation, no third-party code (docs/THIRD-PARTY-AUDIO.md). Pure C++17, no JUCE, no device.
//
// THREADING: everything here runs OFF the real-time thread (the service's control thread or a test). It may allocate in
// prepare(); process() and read() do not allocate. The audio thread only copies the master output into a MeterTap
// (MeterTap.h); it never runs any of this.
//
// What it measures (stereo, channel weights 1.0 as BS.1770 gives for L/R):
//   - momentary loudness  M: K-weighted mean square over the last 400 ms, updated every 100 ms
//   - short-term loudness S: the same over the last 3 s
//   - integrated loudness I: gated mean of 400 ms blocks (75 % overlap), absolute gate -70 LUFS, relative gate -10 LU
//   - loudness range    LRA: 10th..95th percentile of short-term values (10 Hz), absolute gate -70, relative gate -20 LU
//   - true peak           : 4x oversampled (2x at 96 kHz and above, 1x at 192 kHz and above) inter-sample peak, per channel
//   - sample peak         : plain per-channel maximum
// Integrated and LRA use 0.01 LU histograms with exact energy sums per bin, so memory stays bounded for sessions of any
// length; the only approximation is the one bin that contains the relative gate (at most 0.01 LU from the threshold).
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <limits>
#include <vector>

namespace mmloud
{
constexpr double kNegInf = -std::numeric_limits<double>::infinity();
constexpr double kAbsGate = -70.0;     // LUFS
constexpr double kRelGateI = -10.0;    // LU below the absolute-gated mean (integrated)
constexpr double kRelGateLra = -20.0;  // LU (loudness range)

inline double lufsOf (double meanSquare) { return meanSquare > 0.0 ? -0.691 + 10.0 * std::log10 (meanSquare) : kNegInf; }
inline double dbOf (double linear) { return linear > 0.0 ? 20.0 * std::log10 (linear) : kNegInf; }

// Direct form II transposed, double precision.
struct Biquad
{
    double b0 = 1.0, b1 = 0.0, b2 = 0.0, a1 = 0.0, a2 = 0.0;
    double z1 = 0.0, z2 = 0.0;
    double run (double x) noexcept
    {
        const double y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
    void clear() noexcept { z1 = z2 = 0.0; }
};

// BS.1770 K-weighting for any sample rate: stage 1 high shelf (+4 dB above ~1.7 kHz, the head effect), stage 2 the RLB
// high-pass (~38 Hz). Analog prototype parameters fitted to the 48 kHz coefficients printed in BS.1770, mapped with the
// bilinear transform; at 48 kHz this reproduces the published coefficients to ~1e-9.
inline void kWeighting (double fs, Biquad& shelf, Biquad& highPass)
{
    const double pi = 3.14159265358979323846;
    {
        const double f0 = 1681.974450955533, gainDb = 3.999843853973347, q = 0.7071752369554196;
        const double k = std::tan (pi * f0 / fs);
        const double vh = std::pow (10.0, gainDb / 20.0);
        const double vb = std::pow (vh, 0.4996667741545416);
        const double a0 = 1.0 + k / q + k * k;
        shelf.b0 = (vh + vb * k / q + k * k) / a0;
        shelf.b1 = 2.0 * (k * k - vh) / a0;
        shelf.b2 = (vh - vb * k / q + k * k) / a0;
        shelf.a1 = 2.0 * (k * k - 1.0) / a0;
        shelf.a2 = (1.0 - k / q + k * k) / a0;
    }
    {
        const double f0 = 38.13547087602444, q = 0.5003270373238773;
        const double k = std::tan (pi * f0 / fs);
        const double a0 = 1.0 + k / q + k * k;
        highPass.b0 = 1.0;
        highPass.b1 = -2.0;
        highPass.b2 = 1.0;
        highPass.a1 = 2.0 * (k * k - 1.0) / a0;
        highPass.a2 = (1.0 - k / q + k * k) / a0;
    }
    shelf.clear();
    highPass.clear();
}

// Inter-sample peak by polyphase oversampling. Interpolation low-pass: Kaiser-windowed sinc, cutoff at the original Nyquist,
// 48 taps per phase (192 at 4x), about 60 dB image rejection and a flat pass band to ~20 kHz at 48 kHz; every phase is
// normalised to unity DC gain. The input sample itself is also checked, so the result is never below the sample peak.
class TruePeak
{
public:
    static constexpr int kTapsPerPhase = 48;

    static constexpr int kMaxFactor = 4;

    // Allocation-free (fixed arrays), so the built-in true-peak limiter (Dsp.h) may call it on the audio thread on a rate change.
    void prepare (double fs)
    {
        factor = fs < 96000.0 ? 4 : (fs < 192000.0 ? 2 : 1);
        const int total = factor * kTapsPerPhase;
        coeffs.fill (0.0);
        if (factor > 1)
        {
            const double pi = 3.14159265358979323846, beta = 5.65; // Kaiser beta for ~60 dB
            // Centre on a whole tap (total/2, a multiple of `factor`): phase 0 is then the input sample itself and the other
            // phases sit exactly k/factor between samples. (An even-length symmetric filter would shift the whole grid by half an
            // oversampled step and read a fs/4 sine at 45 degrees up to 0.7 dB low at 2x.) The tap that would close the symmetric
            // window, index `total`, is sinc(taps/2) = 0 and is left out.
            const double centre = total * 0.5;
            const double i0b = besselI0 (beta);
            std::array<double, kMaxFactor * kTapsPerPhase> proto {};
            for (int k = 0; k < total; ++k)
            {
                const double t = ((double) k - centre) / (double) factor; // in input samples
                const double sinc = std::fabs (t) < 1e-12 ? 1.0 : std::sin (pi * t) / (pi * t);
                const double r = 2.0 * (double) k / (double) total - 1.0;
                proto[(size_t) k] = sinc * besselI0 (beta * std::sqrt (std::max (0.0, 1.0 - r * r))) / i0b;
            }
            // phase p uses proto[j * factor + p], j = 0..taps-1, applied to x[n - j]
            for (int p = 0; p < factor; ++p)
            {
                double sum = 0.0;
                for (int j = 0; j < kTapsPerPhase; ++j) sum += proto[(size_t) (j * factor + p)];
                for (int j = 0; j < kTapsPerPhase; ++j) coeffs[(size_t) (p * kTapsPerPhase + j)] = proto[(size_t) (j * factor + p)] / sum;
            }
        }
        clear();
    }
    void clear() { hist.fill (0.0); pos = 0; }
    int oversampling() const { return factor; }
    // Input samples between an input and the inter-sample values run() reports around it (the filter is centred on tap total/2).
    static int groupDelay (int f) { return f > 1 ? kTapsPerPhase / 2 : 0; }
    static int factorFor (double fs) { return fs < 96000.0 ? 4 : (fs < 192000.0 ? 2 : 1); }

    // Returns the largest absolute value among the input sample and its interpolated neighbours.
    double run (double x) noexcept
    {
        double peak = std::fabs (x);
        if (factor == 1) return peak;
        pos = (pos == 0 ? kTapsPerPhase : pos) - 1;
        hist[(size_t) pos] = hist[(size_t) (pos + kTapsPerPhase)] = x; // doubled ring: hist[pos..pos+taps) is x[n], x[n-1], ...
        const double* h = hist.data() + pos;
        for (int p = 0; p < factor; ++p)
        {
            const double* c = coeffs.data() + (size_t) p * kTapsPerPhase;
            double y = 0.0;
            for (int j = 0; j < kTapsPerPhase; ++j) y += c[j] * h[j];
            peak = std::max (peak, std::fabs (y));
        }
        return peak;
    }

private:
    static double besselI0 (double x)
    {
        double sum = 1.0, term = 1.0;
        for (int k = 1; k < 64; ++k)
        {
            term *= (x / (2.0 * k)) * (x / (2.0 * k));
            sum += term;
            if (term < sum * 1e-17) break;
        }
        return sum;
    }
    int factor = 4;
    std::array<double, kMaxFactor * kTapsPerPhase> coeffs {};
    std::array<double, 2 * kTapsPerPhase> hist {};
    int pos = 0;
};

// Loudness histogram: 0.01 LU bins from -70 LUFS up, exact energy sum per bin.
class GateHistogram
{
public:
    static constexpr int kBins = 9000; // -70 .. +20 LUFS; louder blocks land in the last bin with their exact energy
    void clear() { std::fill (count.begin(), count.end(), 0u); std::fill (energy.begin(), energy.end(), 0.0); total = 0; }
    void add (double meanSquare)
    {
        const double l = lufsOf (meanSquare);
        if (! (l > kAbsGate)) return; // absolute gate
        const int b = std::min (kBins - 1, (int) ((l - kAbsGate) * 100.0));
        ++count[(size_t) b];
        energy[(size_t) b] += meanSquare;
        ++total;
    }
    uint64_t blocks() const { return total; }

    // Gated mean loudness: relative gate `relGate` LU below the absolute-gated mean. -inf when no block passed.
    double gatedMean (double relGate) const
    {
        const int start = relativeStart (relGate);
        if (start < 0) return kNegInf;
        double e = 0.0; uint64_t n = 0;
        for (int b = start; b < kBins; ++b) { e += energy[(size_t) b]; n += count[(size_t) b]; }
        return n > 0 ? lufsOf (e / (double) n) : kNegInf;
    }

    // Loudness range (EBU Tech 3342): P95 - P10 of the blocks above the relative gate. 0 when nothing passed.
    double range (double relGate) const
    {
        const int start = relativeStart (relGate);
        if (start < 0) return 0.0;
        uint64_t n = 0;
        for (int b = start; b < kBins; ++b) n += count[(size_t) b];
        if (n == 0) return 0.0;
        const auto at = [&] (double q) {
            const uint64_t want = (uint64_t) std::floor (q * (double) (n - 1)); // nearest-rank on the sorted gated values
            uint64_t seen = 0;
            for (int b = start; b < kBins; ++b)
            {
                seen += count[(size_t) b];
                if (seen > want) return binLoudness (b);
            }
            return binLoudness (kBins - 1);
        };
        return std::max (0.0, at (0.95) - at (0.10));
    }

private:
    // Bin where the relative gate starts, -1 when no block passed the absolute gate. A bin straddling the threshold is kept
    // when its own mean loudness is above it.
    int relativeStart (double relGate) const
    {
        if (total == 0) return -1;
        double e = 0.0;
        for (int b = 0; b < kBins; ++b) e += energy[(size_t) b];
        const double threshold = lufsOf (e / (double) total) + relGate;
        int b = std::max (0, std::min (kBins - 1, (int) std::floor ((threshold - kAbsGate) * 100.0)));
        if (count[(size_t) b] > 0 && lufsOf (energy[(size_t) b] / (double) count[(size_t) b]) <= threshold) ++b;
        return b;
    }
    double binLoudness (int b) const
    {
        return count[(size_t) b] > 0 ? lufsOf (energy[(size_t) b] / (double) count[(size_t) b]) : kAbsGate + (b + 0.5) / 100.0;
    }
    std::vector<uint32_t> count = std::vector<uint32_t> ((size_t) kBins, 0u);
    std::vector<double> energy = std::vector<double> ((size_t) kBins, 0.0);
    uint64_t total = 0;
};

struct Reading
{
    double momentary = kNegInf, shortTerm = kNegInf, integrated = kNegInf; // LUFS
    double lra = 0.0;                                                      // LU
    double momentaryMax = kNegInf, shortTermMax = kNegInf;                 // LUFS since reset
    double truePeak[2] = { 0.0, 0.0 };   // linear, max since reset
    double samplePeak[2] = { 0.0, 0.0 }; // linear, max since reset
    uint64_t frames = 0;                 // analysed since reset
};

class Meter
{
public:
    // Control thread. Allocates; resets everything.
    void prepare (double sampleRate)
    {
        fs = sampleRate;
        step = std::max (1, (int) std::lround (fs * 0.1));
        for (int c = 0; c < 2; ++c) { kWeighting (fs, shelf[(size_t) c], hp[(size_t) c]); tp[(size_t) c].prepare (fs); }
        reset();
    }
    double sampleRate() const { return fs; }
    int oversampling() const { return tp[0].oversampling(); }

    // Start a new measurement (integrated, LRA, maxima); the filters are flushed too.
    void reset()
    {
        for (int c = 0; c < 2; ++c) { shelf[(size_t) c].clear(); hp[(size_t) c].clear(); tp[(size_t) c].clear(); }
        acc = 0.0; accN = 0;
        sub.fill (0.0); subHead = 0; subCount = 0;
        hI.clear(); hS.clear();
        r = Reading {};
    }

    // Interleaved stereo float frames.
    void process (const float* lr, int frames) noexcept
    {
        for (int i = 0; i < frames; ++i)
        {
            const double l = lr[2 * i], rr = lr[2 * i + 1];
            r.samplePeak[0] = std::max (r.samplePeak[0], std::fabs (l));
            r.samplePeak[1] = std::max (r.samplePeak[1], std::fabs (rr));
            r.truePeak[0] = std::max (r.truePeak[0], tp[0].run (l));
            r.truePeak[1] = std::max (r.truePeak[1], tp[1].run (rr));
            const double kl = hp[0].run (shelf[0].run (l)), kr = hp[1].run (shelf[1].run (rr));
            acc += kl * kl + kr * kr;
            if (++accN == step) endSubBlock();
        }
        r.frames += (uint64_t) std::max (0, frames);
    }

    Reading read() const
    {
        Reading o = r;
        o.integrated = hI.gatedMean (kRelGateI);
        o.lra = hS.range (kRelGateLra);
        return o;
    }

private:
    void endSubBlock() noexcept
    {
        sub[(size_t) subHead] = acc;
        subHead = (subHead + 1) % (int) sub.size();
        ++subCount;
        acc = 0.0; accN = 0;
        const auto windowMeanSquare = [&] (int blocks) {
            double s = 0.0;
            for (int k = 1; k <= blocks; ++k) s += sub[(size_t) ((subHead - k + (int) sub.size()) % (int) sub.size())];
            return s / ((double) blocks * (double) step); // not-yet-filled sub-blocks count as silence
        };
        const double m = windowMeanSquare (4), s = windowMeanSquare (30);
        r.momentary = lufsOf (m);
        r.shortTerm = lufsOf (s);
        if (subCount >= 4) { hI.add (m); r.momentaryMax = std::max (r.momentaryMax, r.momentary); }
        if (subCount >= 30) { hS.add (s); r.shortTermMax = std::max (r.shortTermMax, r.shortTerm); }
    }

    double fs = 48000.0;
    int step = 4800;
    std::array<Biquad, 2> shelf {}, hp {};
    std::array<TruePeak, 2> tp {};
    double acc = 0.0;
    int accN = 0;
    std::array<double, 30> sub {}; // K-weighted sum of squares (both channels) of the last 30 sub-blocks of 100 ms
    int subHead = 0;
    uint64_t subCount = 0;
    GateHistogram hI, hS;
    Reading r;
};
} // namespace mmloud
