// CLAP class uid shared by the scanner and the plugin host (contract: src/shared/plugins/scan.ts CLAP_UID_RE).
// uid = "CLAP-" + the first 32 upper-case hex digits of SHA-256(UTF-8 plugin id). A hash, never the plugin-chosen id
// text, so the key fits every existing uid validator ([A-Za-z0-9-]{1,64}) whatever the plugin calls itself.
// Control thread only (BCrypt allocates). Needs no CLAP SDK.
#pragma once
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <bcrypt.h>
#include <cstring>
#include <string>

#pragma comment(lib, "bcrypt.lib")

namespace mmclap {

// Empty on error (the caller then skips that plugin class).
inline std::string clapUid(const char* id) {
    if (!id || !*id) return {};
    UCHAR digest[32];
    const ULONG len = (ULONG)strnlen(id, 4096);
    if (!BCRYPT_SUCCESS(BCryptHash(BCRYPT_SHA256_ALG_HANDLE, nullptr, 0, (PUCHAR)id, len, digest, sizeof digest))) return {};
    static const char* hexd = "0123456789ABCDEF";
    std::string uid = "CLAP-";
    for (int i = 0; i < 16; ++i) { uid += hexd[digest[i] >> 4]; uid += hexd[digest[i] & 15]; }
    return uid;
}

}  // namespace mmclap
