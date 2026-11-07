// Single control-thread consumer only. Callbacks continue to use the unchanged bounded input ring.
#pragma once
#include <array>
#include <cstdint>
#include <cstddef>
namespace mmmidi
{
template <typename T, size_t Capacity = 128> class InputLease
{
    std::array<T, Capacity> held {};
    size_t count = 0;
    uint64_t current = 0, acknowledged = 0;
public:
    static constexpr uint64_t maximumToken = uint64_t (1) << 40;
    bool pending() const noexcept { return count != 0; }
    uint64_t token() const noexcept { return count != 0 ? current : 0; }
    size_t size() const noexcept { return count; }
    const T& at (size_t i) const noexcept { return held[i]; }
    template <typename Pop> bool read (Pop pop) noexcept
    {
        if (count != 0) return true; // Retry is byte-identical; never consumes the next batch.
        if (current >= maximumToken) return false; // Never wrap a live capture identity.
        while (count < Capacity && pop (held[count])) ++count;
        if (count != 0) ++current;
        return true;
    }
    bool ack (uint64_t value) noexcept
    {
        if (value == 0) return false;
        if (value == acknowledged) return true; // Retry does not clear a newer outstanding batch.
        if (count == 0 || value != current) return false;
        acknowledged = current; count = 0;
        return true;
    }
};
}
