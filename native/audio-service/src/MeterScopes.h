// Mastering scopes for the master output: phase correlation, balance, per-channel and mid/side RMS (the K-meter base),
// VU-style average level, peak since last read, 1/3-octave spectrum and goniometer points.
//
// Own implementation, no third-party code (docs/THIRD-PARTY-AUDIO.md). Pure C++17, no JUCE, no device.
//
// THREADING: everything here runs OFF the real-time thread (the service's control thread or a test), fed from the same
// MeterTap drain as the loudness meter (MeterTap.h, Loudness.h). prepare() allocates; process(), read() and takePeaks() do
// not. The audio thread never runs any of this.
//
// Units (all levels are dBFS of the RMS a sine of that amplitude has, so a full-scale sine reads -3.01 everywhere):
//   rms*        : flat mean square over a sliding 600 ms window (60 sub-blocks of 10 ms; unfilled sub-blocks count as
//                 silence). K-12/K-14/K-20 readings are this value + 12/14/20 dB; the offset is a display choice.
//   vu*         : full-wave rectified average, single-pole, 99 % of the steady value after 300 ms (no overshoot), scaled by
//                 pi / (2 sqrt 2) so a steady sine reads its RMS.
//   mid / side  : mid = (L + R) / 2, side = (L - R) / 2, same 600 ms window.
//   correlation : sum(L R) / sqrt(sum(L^2) sum(R^2)), exponentially weighted (time constant 300 ms); -1..+1, NaN when
//                 either channel is below -90 dBFS (undefined, the caller shows "no signal").
//   balance     : (R^2 - L^2) / (R^2 + L^2), same weighting; -1 = left only, +1 = right only; NaN when silent.
//   peak*       : max |sample| since the last takePeaks() (linear).
//   bands       : 31 ISO 1/3-octave bands (centres 1000 * 2^(n/3), n = -17..13, i.e. 20 Hz .. 20 kHz), mean of the L and R
//                 band powers from a Hann-windowed FFT (8192 points up to 48 kHz, scaled with the rate so bins stay
//                 ~5.9 Hz), hop N/4, exponentially averaged (time constant 300 ms). A band narrower than one bin uses
//                 the bin nearest its centre. Bands above Nyquist read -inf.
//   gonio       : the last kGonioPoints (side, mid) pairs, one every kGonioStep frames (linear, -1..+1 at full scale).
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <cstdint>
#include <limits>
#include <vector>

namespace mmscope
{
constexpr double kNegInf = -std::numeric_limits<double>::infinity();
constexpr double kNaN = std::numeric_limits<double>::quiet_NaN();
constexpr int kBands = 31;
constexpr int kGonioPoints = 128;
constexpr int kGonioStep = 4;
constexpr double kSilentMeanSquare = 1e-9; // -90 dBFS: below this correlation/balance are undefined

inline double dbOfMeanSquare (double ms) { return ms > 0.0 ? 10.0 * std::log10 (ms) : kNegInf; }
inline double bandCentre (int b) { return 1000.0 * std::pow (2.0, (double) (b - 17) / 3.0); }

struct Reading
{
    double rmsL = kNegInf, rmsR = kNegInf, mid = kNegInf, side = kNegInf; // dBFS (sine RMS), 600 ms window
    double vuL = kNegInf, vuR = kNegInf;                                 // dBFS (sine RMS), VU ballistics
    double correlation = kNaN, correlationMin = kNaN;                     // -1..+1; min since reset
    double balance = kNaN;                                                // -1..+1
    std::array<double, kBands> bands {};                                  // dBFS per 1/3-octave band
    uint64_t frames = 0;                                                  // analysed since reset
};

// In-place iterative radix-2 complex FFT; tables built in prepare().
class Fft
{
public:
    void prepare (int n)
    {
        size = n;
        tw.resize ((size_t) n / 2);
        for (int k = 0; k < n / 2; ++k) tw[(size_t) k] = std::polar (1.0, -2.0 * 3.14159265358979323846 * k / n);
        rev.resize ((size_t) n);
        int bits = 0;
        while ((1 << bits) < n) ++bits;
        for (int i = 0; i < n; ++i)
        {
            int r = 0;
            for (int b = 0; b < bits; ++b) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
            rev[(size_t) i] = r;
        }
    }
    void run (std::complex<double>* x) const noexcept
    {
        for (int i = 0; i < size; ++i) if (i < rev[(size_t) i]) std::swap (x[i], x[rev[(size_t) i]]);
        for (int len = 2; len <= size; len <<= 1)
        {
            const int half = len / 2, stride = size / len;
            for (int i = 0; i < size; i += len)
                for (int j = 0; j < half; ++j)
                {
                    const auto t = tw[(size_t) (j * stride)] * x[i + j + half];
                    x[i + j + half] = x[i + j] - t;
                    x[i + j] += t;
                }
        }
    }
private:
    int size = 0;
    std::vector<std::complex<double>> tw;
    std::vector<int> rev;
};

class Scopes
{
public:
    // Control thread. Allocates; resets everything.
    void prepare (double sampleRate)
    {
        fs = sampleRate;
        step = std::max (1, (int) std::lround (fs * 0.01));
        n = 8192;
        while (fs / n > 48000.0 / 8192.0 * 1.5) n <<= 1; // keep bins near 5.9 Hz at 96 / 192 kHz
        hop = n / 4;
        fft.prepare (n);
        win.resize ((size_t) n);
        double w2 = 0.0;
        for (int i = 0; i < n; ++i) { win[(size_t) i] = 0.5 - 0.5 * std::cos (2.0 * 3.14159265358979323846 * i / n); w2 += win[(size_t) i] * win[(size_t) i]; }
        powerScale = 2.0 / ((double) n * w2); // one-sided bin power -> mean square (Parseval)
        hist.assign (2 * (size_t) n, 0.0f);
        work.assign ((size_t) n, {});
        for (int b = 0; b < kBands; ++b)
        {
            const double c = bandCentre (b), lo = c * std::pow (2.0, -1.0 / 6.0), hi = c * std::pow (2.0, 1.0 / 6.0);
            const double binHz = fs / n;
            int k0 = (int) std::ceil (lo / binHz), k1 = (int) std::ceil (hi / binHz) - 1;
            k1 = std::min (k1, n / 2 - 1);
            if (lo >= fs / 2) { k0 = 1; k1 = 0; } // above Nyquist: empty
            else if (k1 < k0) k0 = k1 = std::max (1, std::min (n / 2 - 1, (int) std::lround (c / binHz)));
            bandLo[(size_t) b] = k0; bandHi[(size_t) b] = k1;
        }
        spectrumKeep = std::exp (-(double) hop / (fs * 0.3));
        corrKeep = std::exp (-1.0 / (fs * 0.3));
        vuKeep = std::exp (-1.0 / (fs * (0.3 / std::log (100.0))));
        reset();
    }
    double sampleRate() const { return fs; }

    void reset()
    {
        for (auto& ring : sub) ring.fill (0.0);
        subHead = 0; accN = 0; acc.fill (0.0);
        sLL = sRR = sLR = 0.0; vu[0] = vu[1] = 0.0;
        peak[0] = peak[1] = 0.0;
        std::fill (hist.begin(), hist.end(), 0.0f);
        histPos = 0; sinceFft = 0; spectrumFrames = 0;
        bandPow.fill (0.0);
        gonio.fill (0.0f); gonioHead = 0; gonioPhase = 0;
        r = Reading {};
        r.bands.fill (kNegInf);
    }

    // Interleaved stereo float frames.
    void process (const float* lr, int frames) noexcept
    {
        for (int i = 0; i < frames; ++i)
        {
            const float lf = lr[2 * i], rf = lr[2 * i + 1];
            const double l = lf, rr = rf, m = 0.5 * (l + rr), s = 0.5 * (l - rr);
            peak[0] = std::max (peak[0], std::fabs (l));
            peak[1] = std::max (peak[1], std::fabs (rr));
            acc[0] += l * l; acc[1] += rr * rr; acc[2] += m * m; acc[3] += s * s;
            if (++accN == step) endSubBlock();
            sLL = corrKeep * sLL + l * l;
            sRR = corrKeep * sRR + rr * rr;
            sLR = corrKeep * sLR + l * rr;
            vu[0] = vuKeep * vu[0] + (1.0 - vuKeep) * std::fabs (l);
            vu[1] = vuKeep * vu[1] + (1.0 - vuKeep) * std::fabs (rr);
            if (++gonioPhase == kGonioStep)
            {
                gonioPhase = 0;
                gonio[(size_t) (2 * gonioHead)] = (float) s;
                gonio[(size_t) (2 * gonioHead + 1)] = (float) m;
                gonioHead = (gonioHead + 1) % kGonioPoints;
            }
            hist[(size_t) (2 * histPos)] = lf;
            hist[(size_t) (2 * histPos + 1)] = rf;
            histPos = (histPos + 1) % n;
            if (++sinceFft == hop) { sinceFft = 0; spectrum(); }
        }
        r.frames += (uint64_t) std::max (0, frames);
    }

    Reading read() const
    {
        Reading o = r;
        o.vuL = dbOfMeanSquare (vuToRms (vu[0]));
        o.vuR = dbOfMeanSquare (vuToRms (vu[1]));
        const bool lOn = sLL * (1.0 - corrKeep) > kSilentMeanSquare, rOn = sRR * (1.0 - corrKeep) > kSilentMeanSquare;
        if (lOn && rOn) o.correlation = std::clamp (sLR / std::sqrt (sLL * sRR), -1.0, 1.0);
        if (lOn || rOn) o.balance = (sRR - sLL) / (sRR + sLL);
        return o;
    }

    // Peak since the previous call (linear), then starts a new peak interval.
    std::array<double, 2> takePeaks() noexcept
    {
        std::array<double, 2> p { peak[0], peak[1] };
        peak[0] = peak[1] = 0.0;
        return p;
    }

    // Oldest first; (side, mid) pairs.
    template <typename Fn> void forEachGonioPoint (Fn&& fn) const
    {
        for (int k = 0; k < kGonioPoints; ++k)
        {
            const int i = (gonioHead + k) % kGonioPoints;
            fn (gonio[(size_t) (2 * i)], gonio[(size_t) (2 * i + 1)]);
        }
    }

private:
    static constexpr int kSub = 60; // 60 x 10 ms = 600 ms
    static double vuToRms (double rectifiedMean) { const double v = rectifiedMean * 1.1107207345395915; return v * v; }

    void endSubBlock() noexcept
    {
        for (int c = 0; c < 4; ++c) { sub[(size_t) c][(size_t) subHead] = acc[(size_t) c]; acc[(size_t) c] = 0.0; }
        subHead = (subHead + 1) % kSub;
        accN = 0;
        double out[4];
        for (int c = 0; c < 4; ++c)
        {
            double t = 0.0;
            for (double v : sub[(size_t) c]) t += v;
            out[c] = dbOfMeanSquare (t / ((double) kSub * step));
        }
        r.rmsL = out[0]; r.rmsR = out[1]; r.mid = out[2]; r.side = out[3];
        const auto now = read();
        if (std::isfinite (now.correlation))
            r.correlationMin = std::isnan (r.correlationMin) ? now.correlation : std::min (r.correlationMin, now.correlation);
        r.correlation = now.correlation;
        r.balance = now.balance;
    }

    void spectrum() noexcept
    {
        // L in the real part, R in the imaginary part: one FFT gives both spectra.
        for (int i = 0; i < n; ++i)
        {
            const int h = (histPos + i) % n; // oldest first
            const double w = win[(size_t) i];
            work[(size_t) i] = { hist[(size_t) (2 * h)] * w, hist[(size_t) (2 * h + 1)] * w };
        }
        fft.run (work.data());
        const bool first = spectrumFrames == 0;
        ++spectrumFrames;
        for (int b = 0; b < kBands; ++b)
        {
            double p = 0.0;
            for (int k = bandLo[(size_t) b]; k <= bandHi[(size_t) b]; ++k)
            {
                const auto z = work[(size_t) k], zc = std::conj (work[(size_t) (n - k)]);
                const auto xl = 0.5 * (z + zc), xr = std::complex<double> (0.0, -0.5) * (z - zc);
                p += 0.5 * (std::norm (xl) + std::norm (xr));
            }
            p *= powerScale;
            bandPow[(size_t) b] = first ? p : spectrumKeep * bandPow[(size_t) b] + (1.0 - spectrumKeep) * p;
            r.bands[(size_t) b] = bandHi[(size_t) b] < bandLo[(size_t) b] ? kNegInf : dbOfMeanSquare (bandPow[(size_t) b]);
        }
    }

    double fs = 48000.0;
    int step = 480, n = 8192, hop = 2048;
    std::array<std::array<double, kSub>, 4> sub {}; // L, R, M, S sums of squares per 10 ms sub-block
    std::array<double, 4> acc {};
    int subHead = 0, accN = 0;
    double corrKeep = 0.0, vuKeep = 0.0, spectrumKeep = 0.0;
    double sLL = 0.0, sRR = 0.0, sLR = 0.0;
    double vu[2] = { 0.0, 0.0 };
    double peak[2] = { 0.0, 0.0 };
    Fft fft;
    std::vector<double> win;
    double powerScale = 0.0;
    std::vector<float> hist; // last n stereo frames (ring)
    int histPos = 0, sinceFft = 0;
    uint64_t spectrumFrames = 0;
    std::vector<std::complex<double>> work;
    std::array<int, kBands> bandLo {}, bandHi {};
    std::array<double, kBands> bandPow {};
    std::array<float, 2 * kGonioPoints> gonio {};
    int gonioHead = 0, gonioPhase = 0;
    Reading r;
};
} // namespace mmscope
