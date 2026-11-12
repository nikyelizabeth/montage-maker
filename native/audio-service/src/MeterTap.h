// DAW-GAP-MT1: lock-free tap of the master output for off-thread analysis (loudness, true peak; later scopes).
//
// Single producer (the audio thread, Engine::render) / single consumer (the control thread). The audio thread only copies
// the block it just produced into a ring and advances `head`: no analysis, no allocation, no lock, no wait. When the consumer
// has fallen behind and the block does not fit, the WHOLE block is dropped and counted (`drops`, `droppedFrames`), like the
// track meter rings count `meterDrops`; the analysis then simply misses that audio, the reader can report it.
// The ring is allocated by the control thread the first time the tap is switched on (never on the audio thread) and lives as
// long as the tap; off = the audio thread skips the copy (one relaxed load).
#pragma once

#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>

namespace mmrt
{
class MeterTap
{
public:
    static constexpr uint32_t kFrames = 1u << 17; // 131072 stereo frames: 2.7 s at 48 kHz, 0.68 s at 192 kHz (1 MiB)
    using MemoryHook = bool (*) (void*, size_t);

    // Control thread. On: allocates the ring once (and passes it to `hook` to be prefaulted/locked like the other real-time
    // buffers), empties it, then lets the audio thread write. Off: the audio thread stops writing; the ring stays allocated.
    void enable (bool on, MemoryHook hook = nullptr)
    {
        if (on)
        {
            if (buf == nullptr)
            {
                buf.reset (new float[2 * (size_t) kFrames]());
                if (hook != nullptr) hook (buf.get(), sizeof (float) * 2 * (size_t) kFrames);
                data.store (buf.get(), std::memory_order_release);
            }
            clear();
        }
        on_.store (on, std::memory_order_release);
    }
    bool enabled() const { return on_.load (std::memory_order_acquire); }

    // Audio thread. Copies n frames (whole block or nothing).
    void write (const float* l, const float* r, int n) noexcept
    {
        if (n <= 0 || ! on_.load (std::memory_order_relaxed)) return;
        float* d = data.load (std::memory_order_acquire);
        if (d == nullptr) return;
        const uint32_t h = head.load (std::memory_order_relaxed);
        const uint32_t t = tail.load (std::memory_order_acquire);
        if ((uint64_t) (h - t) + (uint64_t) n > kFrames)
        {
            drops.fetch_add (1, std::memory_order_relaxed);
            droppedFrames.fetch_add ((uint64_t) n, std::memory_order_relaxed);
            return;
        }
        for (int i = 0; i < n; ++i)
        {
            const size_t k = (size_t) ((h + (uint32_t) i) & (kFrames - 1)) * 2;
            d[k] = l[i];
            d[k + 1] = r[i];
        }
        head.store (h + (uint32_t) n, std::memory_order_release);
        written.fetch_add ((uint64_t) n, std::memory_order_relaxed);
    }

    // Control thread. Copies up to maxFrames interleaved stereo frames into out; returns the number of frames.
    int read (float* out, int maxFrames) noexcept
    {
        const float* d = data.load (std::memory_order_acquire);
        if (d == nullptr || maxFrames <= 0) return 0;
        const uint32_t t = tail.load (std::memory_order_relaxed);
        const uint32_t h = head.load (std::memory_order_acquire);
        const int n = (int) std::min<uint32_t> (h - t, (uint32_t) maxFrames);
        for (int i = 0; i < n; ++i)
        {
            const size_t k = (size_t) ((t + (uint32_t) i) & (kFrames - 1)) * 2;
            out[2 * i] = d[k];
            out[2 * i + 1] = d[k + 1];
        }
        tail.store (t + (uint32_t) n, std::memory_order_release);
        return n;
    }

    // Control thread (the consumer): forget everything not read yet.
    void clear() noexcept { tail.store (head.load (std::memory_order_acquire), std::memory_order_release); }

    std::atomic<uint64_t> drops { 0 }, droppedFrames { 0 }, written { 0 };

private:
    std::unique_ptr<float[]> buf;          // owned by the control thread
    std::atomic<float*> data { nullptr };  // what the audio thread sees
    std::atomic<bool> on_ { false };
    std::atomic<uint32_t> head { 0 }, tail { 0 };
};
} // namespace mmrt
