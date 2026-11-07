#pragma once
#include "MidiPortOutput.h"
#include <map>
#include <set>
#include <vector>
namespace mmmidi
{
class OutputManager
{
    // Opaque routing registry budget, not a marketed physical-device limit. Temporary callback memory has its own16MiB budget.
    static constexpr uint32_t kTargets = 4096;
    std::array<std::atomic<PortOutput*>, kTargets> routes;
    std::atomic<uint32_t> callbacks { 0 };
    Handoff& source;
    int64_t (*hostClock)() noexcept;
    std::map<juce::String, std::unique_ptr<PortOutput>> ports;
    std::set<juce::String> selected;
    void detach (uint32_t handle)
    {
        if (handle < kTargets) routes[handle].store (nullptr);
        while (callbacks.load() != 0) std::this_thread::sleep_for (std::chrono::milliseconds (1)); // control only
    }
public:
    OutputManager (Handoff& handoff, int64_t (*clock)() noexcept) : source (handoff), hostClock (clock)
    {
        static_assert (std::atomic<PortOutput*>::is_always_lock_free);
        for (auto& route : routes) route.store (nullptr, std::memory_order_relaxed);
    }
    ~OutputManager()
    {
        source.cancel();
        for (auto& route : routes) route.store (nullptr);
        while (callbacks.load() != 0) std::this_thread::sleep_for (std::chrono::milliseconds (1));
        ports.clear(); // workers silence then join before their hardware handles disappear
    }
    // RT callback: fixed record copy only. Registry ownership cannot be destroyed until this activity exits.
    void enqueue (const Event& event, int64_t offset, int64_t blockNs, double rate) noexcept
    {
        callbacks.fetch_add (1);
        if (event.generation == source.generation() && event.track < kTargets)
            if (auto* target = routes[event.track].load()) target->enqueue (event, blockNs + int64_t (double (offset) * 1000000000.0 / rate));
        callbacks.fetch_sub (1);
    }
    bool accepts (uint32_t target) const noexcept
    {
        if (target == 0 || target >= kTargets) return false;
        const auto* port = routes[target].load (std::memory_order_acquire);
        return port != nullptr && ! port->isFailed(); // control thread; port lifetime remains owned here
    }
    bool hasConsumer() const noexcept { for (const auto& pair : ports) if (pair.second->isOpen()) return true; return false; }
    std::string select (const std::vector<juce::String>& ids, bool testHooks)
    {
        const auto available = juce::MidiOutput::getAvailableDevices();
        std::set<juce::String> wanted (ids.begin(), ids.end());
        std::map<juce::String, std::unique_ptr<PortOutput>> additions;
        std::set<uint32_t> used;
        size_t stateBudget = 512;
        for (const auto& pair : ports) { used.insert (pair.second->handle); stateBudget += size_t (pair.first.getNumBytesAsUTF8() + pair.second->name.getNumBytesAsUTF8()) * 6 + 384; }
        for (const auto& id : ids)
        {
            const auto existing = ports.find (id);
            if (existing != ports.end() && existing->second->isOpen()) continue;
            const bool virtualTest = testHooks && id == "mm-test-midi-output";
            juce::String name;
            for (const auto& device : available) if (device.identifier == id) name = device.name;
            if (virtualTest) name = "Test MIDI output (deterministic)";
            if (name.isEmpty()) return "Selected MIDI output is missing; no substitute was opened";
            if ((ports.size() + additions.size() + 1) * sizeof (PortOutput) > 16 * 1024 * 1024) return "MIDI outputs exceed the 16 MiB worker-memory budget";
            stateBudget += size_t (id.getNumBytesAsUTF8() + name.getNumBytesAsUTF8()) * 6 + 384;
            if (stateBudget > 60000) return "MIDI output state exceeds protocol frame budget; existing outputs kept";
            uint32_t handle = 1; while (handle < kTargets && used.count (handle)) ++handle;
            if (handle == kTargets) return "MIDI output routing registry is full";
            used.insert (handle);
            auto port = std::make_unique<PortOutput> (source, hostClock, id, name); port->handle = handle;
            if (! port->open (virtualTest) || ! port->start()) return "Selected MIDI output could not be opened; existing outputs kept";
            additions.emplace (id, std::move (port));
        }
        if (wanted == selected && additions.empty()) return {};
        source.cancel();
        for (auto it = ports.begin(); it != ports.end();)
        {
            if (wanted.count (it->first) == 0 || additions.count (it->first)) { detach (it->second->handle); it = ports.erase (it); }
            else ++it;
        }
        for (auto& pair : additions)
        {
            auto* port = pair.second.get();
            ports[pair.first] = std::move (pair.second);
            routes[port->handle].store (port);
            port->activate();
        }
        selected = std::move (wanted);
        return {};
    }
    void disconnected (const juce::String& id)
    {
        const auto found = ports.find (id); if (found == ports.end()) return;
        source.cancel(); detach (found->second->handle); found->second->markDisconnected(); found->second->close();
    }
    void poll (bool testHooks)
    {
        if (ports.empty()) return;
        const auto available = juce::MidiOutput::getAvailableDevices();
        for (auto& pair : ports)
        {
            bool present = testHooks && pair.first == "mm-test-midi-output";
            for (const auto& device : available) if (device.identifier == pair.first) present = true;
            if (pair.second->isOpen() && ! present) disconnected (pair.first);
        }
    }
    const std::map<juce::String, std::unique_ptr<PortOutput>>& all() const noexcept { return ports; }
    bool isSelected (const juce::String& id) const { return selected.count (id) != 0; }
};
}
