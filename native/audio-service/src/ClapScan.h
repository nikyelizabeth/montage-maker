// CLAP part of mm-plugin-scanner (R12a-G3-CLAP-native checkpoint 1). Compiled only with the CLAP SDK (MM_CLAP=1).
// Runs in the scanner child (sandboxed, Trusted or direct), on its main thread, for ONE .clap file: loads the DLL, takes
// `clap_entry`, checks the ABI version, init(path), lists the plugin factory's descriptors and, per class, creates and
// initialises one instance only to read its main audio ports (no activate, no processing), then destroys it and deinit().
// A plugin crash or hang here ends/stalls only this child (main quarantines the file, as for VST3).
// Output records follow src/shared/plugins/scan.ts (format "CLAP", uid from ClapUid.h); main re-validates everything.
#pragma once
#if MM_CLAP

#include <clap/clap.h>

#include <functional>
#include <string>
#include <vector>

#include "ClapUid.h"

namespace mmclap {

// DLL search rules for a .clap file, shared by the scanner and the host (ClapInstance.h) so a file that scans also loads:
// the plugin's own folder + the safe default directories (no current directory, no PATH).
constexpr DWORD kClapLoadFlags = LOAD_LIBRARY_SEARCH_DEFAULT_DIRS | LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR;

struct ScannedClass {
    std::string uid, name, vendor, version;
    bool instrument = false;
    int inputs = 0, outputs = 0;  // channels of the main input / output port (0 = no such port)
};

namespace detail {
// The scanner host offers no extensions and ignores every request: a scan never activates or processes anything.
inline const void* CLAP_ABI hostGetExtension(const clap_host_t*, const char*) { return nullptr; }
inline void CLAP_ABI hostRequest(const clap_host_t*) {}

inline bool hasFeature(const clap_plugin_descriptor_t* d, const char* feature) {
    if (!d->features) return false;
    for (int i = 0; i < 64 && d->features[i]; ++i)
        if (std::strcmp(d->features[i], feature) == 0) return true;
    return false;
}

// Main port channel count (port flagged main, else port 0), capped 0..64; -1 when the plugin has no audio-ports extension.
inline int mainChannels(const clap_plugin_t* p, const clap_plugin_audio_ports_t* ports, bool input) {
    const uint32_t n = ports->count(p, input);
    if (n == 0) return 0;
    uint32_t pick = 0;
    for (uint32_t i = 0; i < n && i < 64; ++i) {
        clap_audio_port_info_t info{};
        if (ports->get(p, i, input, &info) && (info.flags & CLAP_AUDIO_PORT_IS_MAIN)) { pick = i; break; }
    }
    clap_audio_port_info_t info{};
    if (!ports->get(p, pick, input, &info)) return 0;
    return info.channel_count > 64 ? 64 : (int)info.channel_count;
}
}  // namespace detail

// Lists the classes in one .clap file (at most maxClasses). `clean` turns plugin text into printable, capped UTF-8.
// Returns an empty list for anything that is not a usable CLAP (no clap_entry, incompatible ABI, init refused, no factory).
inline std::vector<ScannedClass> scanClapFile(const std::wstring& binary, const std::string& pathUtf8, int maxClasses,
                                              const std::function<std::string(const char*)>& clean) {
    std::vector<ScannedClass> out;
    HMODULE m = LoadLibraryExW(binary.c_str(), nullptr, kClapLoadFlags);
    if (!m) return out;
    auto* entry = reinterpret_cast<const clap_plugin_entry_t*>(GetProcAddress(m, "clap_entry"));
    if (!entry || !clap_version_is_compatible(entry->clap_version) || !entry->init || !entry->get_factory || !entry->deinit) { FreeLibrary(m); return out; }
    if (!entry->init(pathUtf8.c_str())) { FreeLibrary(m); return out; }
    auto* factory = static_cast<const clap_plugin_factory_t*>(entry->get_factory(CLAP_PLUGIN_FACTORY_ID));
    if (factory && factory->get_plugin_count && factory->get_plugin_descriptor && factory->create_plugin) {
        clap_host_t host{CLAP_VERSION, nullptr, "Montage Mirage plugin scanner", "Montage Mirage", "", "1",
                         detail::hostGetExtension, detail::hostRequest, detail::hostRequest, detail::hostRequest};
        const uint32_t count = factory->get_plugin_count(factory);
        for (uint32_t i = 0; i < count && (int)out.size() < maxClasses; ++i) {
            const clap_plugin_descriptor_t* d = factory->get_plugin_descriptor(factory, i);
            if (!d || !d->id || !clap_version_is_compatible(d->clap_version)) continue;
            ScannedClass c;
            c.uid = clapUid(d->id);
            if (c.uid.empty()) continue;
            c.name = clean(d->name);
            c.vendor = clean(d->vendor);
            c.version = clean(d->version);
            c.instrument = detail::hasFeature(d, CLAP_PLUGIN_FEATURE_INSTRUMENT);
            int in = -1, outCh = -1;
            if (const clap_plugin_t* p = factory->create_plugin(factory, &host, d->id)) {
                if (p->init && p->init(p)) {
                    auto* ports = p->get_extension ? static_cast<const clap_plugin_audio_ports_t*>(p->get_extension(p, CLAP_EXT_AUDIO_PORTS)) : nullptr;
                    if (ports && ports->count && ports->get) {
                        in = detail::mainChannels(p, ports, true);
                        outCh = detail::mainChannels(p, ports, false);
                    }
                }
                if (p->destroy) p->destroy(p);
            }
            if (in < 0 || outCh < 0) {  // no audio-ports extension (or no instance): stereo fallback
                in = c.instrument ? 0 : 2;
                outCh = 2;
            }
            c.inputs = in;
            c.outputs = outCh;
            out.push_back(std::move(c));
        }
    }
    entry->deinit();
    return out;
}

}  // namespace mmclap

#endif  // MM_CLAP
