// RH-2 untrusted-code containment for Windows (docs/security/plugin-threat-model.md). No JUCE, never on the audio thread.
// Consumes the launch request produced by src/shared/sandbox/policy.ts (launchPolicy):
//  - Sandboxed: AppContainer (no capabilities, or internetClient when the user allowed network), Job Object
//    (1 active process, memory cap, UI limits, kill on close, die on unhandled exception), child-process mitigation,
//    strict handle checks / no extension points / no remote images, explicit inherited-handle list.
//  - Trusted: restricted token (DISABLE_MAX_PRIVILEGE), Job Object (kill on close, memory cap), explicit handle list.
// Files are never reached by ACL changes on user folders: the broker opens granted files itself and duplicates a
// read-only handle into the child. The host exe must live in a Mirage-owned directory (grantContainerReadExecute).
#pragma once
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <aclapi.h>
#include <sddl.h>
#include <userenv.h>
#include <objbase.h>
#include <netfw.h>
#include <bcrypt.h>
#include <fwpmu.h>
#ifdef _MSC_VER
#pragma comment(lib, "bcrypt.lib")  // every includer (plugin host, supervisor, tests) links BCrypt for sha256File
#pragma comment(lib, "fwpuclnt.lib")  // WFP user-mode API for blockLoopbackFor (RH-2c)
#endif

#include <cstdint>
#include <cwctype>
#include <string>
#include <vector>

namespace mmsb {

struct LaunchRequest {
    std::wstring exePath;              // inside a Mirage-owned directory
    std::wstring commandLine;          // full command line (first token = exe)
    bool sandboxed = true;
    std::wstring containerName;        // sandboxed only
    bool internetClient = false;       // sandboxed + user allowed network
    uint64_t memoryLimitMb = 2048;
    bool allowChildProcesses = false;  // Trusted only
    // PROCESS_CREATION_CHILD_PROCESS_RESTRICTED: OFF by default. Measured 2026-11-10 (Windows 11 build 26300): combined
    // with an AppContainer token the process dies at start with STATUS_ACCESS_DENIED (mm-sandbox-test prints an INFO
    // line each run). Child processes are blocked by the Job Object's ActiveProcessLimit = 1 instead (probe T4).
    bool childPolicy = false;
    DWORD64 mitigations =              // sandboxed: process mitigation policy (0 = none)
        PROCESS_CREATION_MITIGATION_POLICY_STRICT_HANDLE_CHECKS_ALWAYS_ON |
        PROCESS_CREATION_MITIGATION_POLICY_EXTENSION_POINT_DISABLE_ALWAYS_ON |
        PROCESS_CREATION_MITIGATION_POLICY_IMAGE_LOAD_NO_REMOTE_ALWAYS_ON;
    bool uiLimits = true;              // sandboxed: job UI restrictions
    // Less-Privileged AppContainer: opts out of "ALL APPLICATION PACKAGES", so resources granted only to that group
    // (not to ALL RESTRICTED APPLICATION PACKAGES or this container's SID) are refused.
    bool lessPrivileged = true;
    // DAW-E3c: named LPAC capabilities (DeriveCapabilitySidsFromName). Empty by default; only names in
    // allowedLpacCapability are accepted (anything else refuses the launch). "registryRead" lets the loader read the
    // HKLM SideBySide keys it needs to build a DLL's activation context (threat model "Host: loading in the LPAC").
    std::vector<std::wstring> lpacCapabilities;
    std::vector<HANDLE> inherit;      // the only handles the child may inherit (must be inheritable)
    // SHA-256 of the host exe (64 hex chars, any case) as registered at approval time. Non-empty = the exe is opened
    // deny-write/deny-delete, hashed through that handle and kept locked until the process exists; any mismatch or
    // malformed value refuses the launch (closes swap-after-approval). Empty = not checked (test-only callers).
    std::wstring expectedSha256;
    // NATIVE-scanner-suppress-plugin-dialogs: non-empty = the child starts on this (caller-created, never-shown) desktop of
    // the current window station via STARTUPINFO.lpDesktop, so any window or message box it raises is not on the user's
    // screen. The caller owns the desktop (and its DACL) and closes it after the child exits. Empty = inherit (default).
    std::wstring desktopName;
    // RH-2c (threat model 5.1): a network-allowed launch (internetClient) tries to add dynamic WFP filters that block
    // loopback for the container. Adding WFP filters needs an administrator token, so unelevated it fails and the plugin
    // starts anyway with Launched.loopbackBlocked = false. true = fail closed instead (launch refused when not blocked).
    bool requireLoopbackBlock = false;
};

struct Launched {
    HANDLE process = nullptr;
    HANDLE job = nullptr;
    DWORD pid = 0;
    // Dynamic WFP session owning the loopback block filters (network-allowed launches only); closing it removes them.
    // Callers release it with closeLaunched (or FwpmEngineClose0) only after the process has exited.
    HANDLE wfpEngine = nullptr;
    bool loopbackBlocked = false;   // true only when every filter was committed in one transaction
    DWORD loopbackError = 0;        // why not (WFP/Win32 code; 0 when blocked or not attempted)
};

// Blocks loopback for one AppContainer package SID: BLOCK filters at ALE_AUTH_CONNECT_V4/V6 (the container connecting
// to any listener on this computer) and ALE_AUTH_RECV_ACCEPT_V4/V6 (other local processes connecting to a listener the
// container opened). The condition is the loopback flag, not an address range, so it also covers this PC's own LAN
// addresses (routed over loopback). Session is dynamic: the sublayer and filters exist only while the returned engine
// handle is open (and vanish if this process dies). Nothing persistent, no firewall setting is touched.
// Returns the engine handle, or nullptr with `code` set (expected FWP_E_ACCESS_DENIED / ERROR_ACCESS_DENIED unelevated).
inline HANDLE blockLoopbackFor(PSID packageSid, DWORD& code) {
    code = 0;
    FWPM_SESSION0 session{};
    session.flags = FWPM_SESSION_FLAG_DYNAMIC;
    session.displayData.name = (wchar_t*)L"Montage Mirage plugin loopback block";
    HANDLE engine = nullptr;
    DWORD e = FwpmEngineOpen0(nullptr, RPC_C_AUTHN_WINNT, nullptr, &session, &engine);
    if (e != ERROR_SUCCESS) { code = e; return nullptr; }
    e = FwpmTransactionBegin0(engine, 0);
    if (e != ERROR_SUCCESS) { code = e; FwpmEngineClose0(engine); return nullptr; }
    GUID subKey{};
    if (FAILED(CoCreateGuid(&subKey))) { code = ERROR_GEN_FAILURE; FwpmTransactionAbort0(engine); FwpmEngineClose0(engine); return nullptr; }
    FWPM_SUBLAYER0 sub{};
    sub.subLayerKey = subKey;
    sub.displayData.name = (wchar_t*)L"Montage Mirage plugin sandbox";
    sub.weight = 0xFFFF;
    e = FwpmSubLayerAdd0(engine, &sub, nullptr);
    const GUID layers[] = {FWPM_LAYER_ALE_AUTH_CONNECT_V4, FWPM_LAYER_ALE_AUTH_CONNECT_V6,
                           FWPM_LAYER_ALE_AUTH_RECV_ACCEPT_V4, FWPM_LAYER_ALE_AUTH_RECV_ACCEPT_V6};
    for (const GUID& layer : layers) {
        if (e != ERROR_SUCCESS) break;
        FWPM_FILTER_CONDITION0 cond[2]{};
        cond[0].fieldKey = FWPM_CONDITION_ALE_PACKAGE_ID;
        cond[0].matchType = FWP_MATCH_EQUAL;
        cond[0].conditionValue.type = FWP_SID;
        cond[0].conditionValue.sid = (SID*)packageSid;
        cond[1].fieldKey = FWPM_CONDITION_FLAGS;
        cond[1].matchType = FWP_MATCH_FLAGS_ALL_SET;
        cond[1].conditionValue.type = FWP_UINT32;
        cond[1].conditionValue.uint32 = FWP_CONDITION_FLAG_IS_LOOPBACK;
        FWPM_FILTER0 f{};
        f.displayData.name = (wchar_t*)L"Montage Mirage: block plugin loopback";
        f.layerKey = layer;
        f.subLayerKey = subKey;
        f.weight.type = FWP_UINT8;
        f.weight.uint8 = 15;
        f.action.type = FWP_ACTION_BLOCK;
        f.numFilterConditions = 2;
        f.filterCondition = cond;
        UINT64 id = 0;
        e = FwpmFilterAdd0(engine, &f, nullptr, &id);
    }
    if (e == ERROR_SUCCESS) e = FwpmTransactionCommit0(engine);
    else FwpmTransactionAbort0(engine);
    if (e != ERROR_SUCCESS) { code = e; FwpmEngineClose0(engine); return nullptr; }
    return engine;
}

// Releases everything a successful launch returned. Call after the process has exited (closing the job kills it).
// The job is closed first and the process waited for, so the filters never disappear while the plugin still runs.
inline void closeLaunched(Launched& l) {
    if (l.job) CloseHandle(l.job);
    if (l.process) { WaitForSingleObject(l.process, 5000); CloseHandle(l.process); }
    if (l.wfpEngine) FwpmEngineClose0(l.wfpEngine);
    l = Launched{};
}

inline std::wstring lastErr(const wchar_t* what, DWORD e = GetLastError()) { return std::wstring(what) + L" failed (" + std::to_wstring(e) + L")"; }
inline std::wstring lower(std::wstring s) { for (auto& c : s) c = (wchar_t)towlower(c); return s; }

// SHA-256 (BCrypt, lower-case hex) of everything readable from an open file handle, from offset 0. Empty on error.
inline std::wstring sha256Handle(HANDLE h) {
    LARGE_INTEGER zero{};
    if (!SetFilePointerEx(h, zero, nullptr, FILE_BEGIN)) return L"";
    BCRYPT_ALG_HANDLE alg = nullptr; BCRYPT_HASH_HANDLE hash = nullptr;
    if (!BCRYPT_SUCCESS(BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM, nullptr, 0))) return L"";
    std::wstring out;
    if (BCRYPT_SUCCESS(BCryptCreateHash(alg, &hash, nullptr, 0, nullptr, 0, 0))) {
        std::vector<BYTE> buf(1 << 16);
        bool ok = true;
        for (;;) {
            DWORD got = 0;
            if (!ReadFile(h, buf.data(), (DWORD)buf.size(), &got, nullptr)) { ok = false; break; }
            if (got == 0) break;
            if (!BCRYPT_SUCCESS(BCryptHashData(hash, buf.data(), got, 0))) { ok = false; break; }
        }
        BYTE digest[32];
        if (ok && BCRYPT_SUCCESS(BCryptFinishHash(hash, digest, sizeof digest, 0))) {
            static const wchar_t* hx = L"0123456789abcdef";
            for (BYTE b : digest) { out += hx[b >> 4]; out += hx[b & 15]; }
        }
        BCryptDestroyHash(hash);
    }
    BCryptCloseAlgorithmProvider(alg, 0);
    return out;
}

inline std::wstring sha256File(const std::wstring& path) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, nullptr);
    if (h == INVALID_HANDLE_VALUE) return L"";
    std::wstring s = sha256Handle(h);
    CloseHandle(h);
    return s;
}

inline bool isSha256Hex(const std::wstring& s) {
    if (s.size() != 64) return false;
    for (wchar_t c : s) if (!iswxdigit(c)) return false;
    return true;
}

// AppContainer SID for a container name; creates the profile when missing. Caller frees with FreeSid.
inline PSID containerSid(const std::wstring& name, std::wstring& err) {
    if (name.empty() || name.size() > 64) { err = L"bad container name"; return nullptr; }
    for (wchar_t c : name) if (!(iswalnum(c) || c == L'.')) { err = L"bad container name"; return nullptr; }
    PSID sid = nullptr;
    HRESULT hr = CreateAppContainerProfile(name.c_str(), name.c_str(), L"Montage Mirage plugin sandbox", nullptr, 0, &sid);
    if (hr == HRESULT_FROM_WIN32(ERROR_ALREADY_EXISTS)) hr = DeriveAppContainerSidFromAppContainerName(name.c_str(), &sid);
    if (FAILED(hr) || !sid) { err = L"AppContainer profile failed (" + std::to_wstring((long)hr) + L")"; return nullptr; }
    return sid;
}

inline void removeContainer(const std::wstring& name) { DeleteAppContainerProfile(name.c_str()); }

// Windows cannot enumerate one app's AppContainer profiles, so the policy store remembers every container name it ever
// launched (policy.ts staleContainerNames). Deletes each remembered name that is not in `keep`; only names in Mirage's
// own "MontageMirage." namespace are ever touched. Returns the names it deleted (or that were already gone).
inline std::vector<std::wstring> removeStaleContainers(const std::vector<std::wstring>& remembered, const std::vector<std::wstring>& keep) {
    std::vector<std::wstring> removed;
    for (const auto& n : remembered) {
        if (n.rfind(L"MontageMirage.", 0) != 0 || n.size() > 64) continue;
        bool kept = false;
        for (const auto& k : keep) if (k == n) { kept = true; break; }
        if (kept) continue;
        HRESULT hr = DeleteAppContainerProfile(n.c_str());
        if (SUCCEEDED(hr) || hr == HRESULT_FROM_WIN32(ERROR_NOT_FOUND) || hr == HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND)) removed.push_back(n);
    }
    return removed;
}

// True when a profile with this name exists (derives the SID and checks the profile folder resolves).
inline bool containerExists(const std::wstring& name) {
    PSID sid = nullptr;
    if (FAILED(DeriveAppContainerSidFromAppContainerName(name.c_str(), &sid)) || !sid) return false;
    LPWSTR sidStr = nullptr; PWSTR folder = nullptr;
    bool ok = ConvertSidToStringSidW(sid, &sidStr) && SUCCEEDED(GetAppContainerFolderPath(sidStr, &folder));
    if (folder) CoTaskMemFree(folder);
    if (sidStr) LocalFree(sidStr);
    FreeSid(sid);
    return ok;
}

// DAW-E3c: the only named capabilities a launch may add (threat model "Host: loading in the LPAC").
inline bool allowedLpacCapability(const std::wstring& name) { return name == L"registryRead"; }

// Capability SID for a capability name (DeriveCapabilitySidsFromName, KernelBase; resolved at run time).
inline bool capabilitySid(const std::wstring& name, std::vector<BYTE>& out, std::wstring& err) {
    using Fn = BOOL(WINAPI*)(LPCWSTR, PSID**, DWORD*, PSID**, DWORD*);
    HMODULE kb = GetModuleHandleW(L"kernelbase.dll");
    auto derive = kb ? (Fn)(void*)GetProcAddress(kb, "DeriveCapabilitySidsFromName") : nullptr;
    if (!derive) { err = L"DeriveCapabilitySidsFromName unavailable"; return false; }
    PSID* groups = nullptr; PSID* sids = nullptr; DWORD gc = 0, sc = 0;
    if (!derive(name.c_str(), &groups, &gc, &sids, &sc)) { err = lastErr(L"DeriveCapabilitySidsFromName"); return false; }
    bool ok = sc >= 1 && sids[0] && IsValidSid(sids[0]);
    if (ok) { const DWORD n = GetLengthSid(sids[0]); out.assign(n, 0); ok = CopySid(n, out.data(), sids[0]) != FALSE; }
    for (DWORD i = 0; i < gc; ++i) LocalFree(groups[i]);
    for (DWORD i = 0; i < sc; ++i) LocalFree(sids[i]);
    LocalFree(groups); LocalFree(sids);
    if (!ok) err = L"capability SID not derived";
    return ok;
}

// Read+execute for one container SID on a Mirage-owned directory (inherited by its files). Never call on user folders.
inline bool grantContainerReadExecute(const std::wstring& dir, PSID sid, std::wstring& err) {
    PACL oldDacl = nullptr; PSECURITY_DESCRIPTOR sd = nullptr;
    DWORD e = GetNamedSecurityInfoW(dir.c_str(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, nullptr, nullptr, &oldDacl, nullptr, &sd);
    if (e != ERROR_SUCCESS) { err = lastErr(L"GetNamedSecurityInfo", e); return false; }
    EXPLICIT_ACCESSW ea{};
    ea.grfAccessPermissions = FILE_GENERIC_READ | FILE_GENERIC_EXECUTE;
    ea.grfAccessMode = GRANT_ACCESS;
    ea.grfInheritance = SUB_CONTAINERS_AND_OBJECTS_INHERIT;
    ea.Trustee.TrusteeForm = TRUSTEE_IS_SID;
    ea.Trustee.TrusteeType = TRUSTEE_IS_WELL_KNOWN_GROUP;
    ea.Trustee.ptstrName = (LPWSTR)sid;
    PACL newDacl = nullptr;
    e = SetEntriesInAclW(1, &ea, oldDacl, &newDacl);
    if (e == ERROR_SUCCESS)
        e = SetNamedSecurityInfoW((LPWSTR)dir.c_str(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, nullptr, nullptr, newDacl, nullptr);
    if (newDacl) LocalFree(newDacl);
    LocalFree(sd);
    if (e != ERROR_SUCCESS) { err = lastErr(L"SetNamedSecurityInfo", e); return false; }
    return true;
}

inline HANDLE makeJob(const LaunchRequest& r, std::wstring& err) {
    HANDLE job = CreateJobObjectW(nullptr, nullptr);
    if (!job) { err = lastErr(L"CreateJobObject"); return nullptr; }
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION li{};
    li.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_DIE_ON_UNHANDLED_EXCEPTION | JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    if (r.sandboxed || !r.allowChildProcesses) {
        li.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
        li.BasicLimitInformation.ActiveProcessLimit = 1;
    }
    li.ProcessMemoryLimit = (SIZE_T)(r.memoryLimitMb * 1024ull * 1024ull);
    bool ok = SetInformationJobObject(job, JobObjectExtendedLimitInformation, &li, sizeof li) != FALSE;
    if (ok && r.sandboxed && r.uiLimits) {
        JOBOBJECT_BASIC_UI_RESTRICTIONS ui{};
        ui.UIRestrictionsClass = JOB_OBJECT_UILIMIT_HANDLES | JOB_OBJECT_UILIMIT_READCLIPBOARD | JOB_OBJECT_UILIMIT_WRITECLIPBOARD |
            JOB_OBJECT_UILIMIT_GLOBALATOMS | JOB_OBJECT_UILIMIT_SYSTEMPARAMETERS | JOB_OBJECT_UILIMIT_DESKTOP | JOB_OBJECT_UILIMIT_EXITWINDOWS;
        ok = SetInformationJobObject(job, JobObjectBasicUIRestrictions, &ui, sizeof ui) != FALSE;
    }
    if (!ok) { err = lastErr(L"SetInformationJobObject"); CloseHandle(job); return nullptr; }
    return job;
}

// Fails closed: on any error the child is terminated and nothing is returned.
inline bool launch(const LaunchRequest& r, Launched& out, std::wstring& err) {
    out = Launched{};
    if (r.memoryLimitMb < 64 || r.memoryLimitMb > 16384) { err = L"memory limit out of range"; return false; }
    if (r.sandboxed && r.allowChildProcesses) { err = L"sandboxed processes never get child processes"; return false; }
    for (HANDLE h : r.inherit) {
        DWORD f = 0;
        if (!h || !GetHandleInformation(h, &f) || !(f & HANDLE_FLAG_INHERIT)) { err = L"handle list entry is not an inheritable handle"; return false; }
    }
    // Binary integrity: the lock handle (share READ only: no writer, no rename/delete) is held until CreateProcess
    // returned, so the image that is mapped is the one that was hashed.
    struct Lock { HANDLE h = INVALID_HANDLE_VALUE; ~Lock() { if (h != INVALID_HANDLE_VALUE) CloseHandle(h); } } exeLock;
    if (!r.expectedSha256.empty()) {
        if (!isSha256Hex(r.expectedSha256)) { err = L"expected host hash is not a SHA-256 hex string"; return false; }
        exeLock.h = CreateFileW(r.exePath.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, nullptr);
        if (exeLock.h == INVALID_HANDLE_VALUE) { err = lastErr(L"open host exe for hashing"); return false; }
        std::wstring got = sha256Handle(exeLock.h);
        if (got.empty()) { err = L"hashing the host exe failed"; return false; }
        if (got != lower(r.expectedSha256)) { err = L"host exe hash does not match the approved binary"; return false; }
    }

    if (!r.lpacCapabilities.empty() && !(r.sandboxed && r.lessPrivileged)) { err = L"named capabilities are for LPAC launches only"; return false; }
    if (r.lpacCapabilities.size() > 2) { err = L"too many named capabilities"; return false; }
    for (size_t i = 0; i < r.lpacCapabilities.size(); ++i) {
        if (!allowedLpacCapability(r.lpacCapabilities[i])) { err = L"capability not allowed: " + r.lpacCapabilities[i]; return false; }
        for (size_t j = 0; j < i; ++j)
            if (r.lpacCapabilities[j] == r.lpacCapabilities[i]) { err = L"capability named twice"; return false; }
    }

    PSID sid = nullptr;
    BYTE capSid[SECURITY_MAX_SID_SIZE];
    SID_AND_ATTRIBUTES caps[3]{};
    std::vector<std::vector<BYTE>> namedCaps;
    SECURITY_CAPABILITIES sc{};
    if (r.sandboxed) {
        sid = containerSid(r.containerName, err);
        if (!sid) return false;
        sc.AppContainerSid = sid;
        DWORD count = 0;
        if (r.internetClient) {
            DWORD n = sizeof capSid;
            if (!CreateWellKnownSid(WinCapabilityInternetClientSid, nullptr, capSid, &n)) { err = lastErr(L"CreateWellKnownSid"); FreeSid(sid); return false; }
            caps[count].Sid = capSid; caps[count].Attributes = SE_GROUP_ENABLED; ++count;
        }
        for (const auto& name : r.lpacCapabilities) {
            namedCaps.emplace_back();
            if (!capabilitySid(name, namedCaps.back(), err)) { FreeSid(sid); return false; }
        }
        for (auto& c : namedCaps) { caps[count].Sid = (PSID)c.data(); caps[count].Attributes = SE_GROUP_ENABLED; ++count; }
        if (count) { sc.Capabilities = caps; sc.CapabilityCount = count; }
    }

    const bool cp = r.sandboxed && r.childPolicy, mit = r.sandboxed && r.mitigations != 0, lpac = r.sandboxed && r.lessPrivileged;
    DWORD attrCount = (r.inherit.empty() ? 0 : 1) + (r.sandboxed ? 1 : 0) + (cp ? 1 : 0) + (mit ? 1 : 0) + (lpac ? 1 : 0);
    DWORD allAppPackages = PROCESS_CREATION_ALL_APPLICATION_PACKAGES_OPT_OUT;
    SIZE_T size = 0;
    InitializeProcThreadAttributeList(nullptr, attrCount ? attrCount : 1, 0, &size);
    std::vector<BYTE> attrBuf(size);
    auto attrs = (LPPROC_THREAD_ATTRIBUTE_LIST)attrBuf.data();
    bool ok = InitializeProcThreadAttributeList(attrs, attrCount ? attrCount : 1, 0, &size) != FALSE;
    std::vector<HANDLE> list(r.inherit);
    DWORD childPolicy = PROCESS_CREATION_CHILD_PROCESS_RESTRICTED;
    DWORD64 mitigation = r.mitigations;
    if (ok && !list.empty()) ok = UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_HANDLE_LIST, list.data(), list.size() * sizeof(HANDLE), nullptr, nullptr) != FALSE;
    if (ok && r.sandboxed) ok = UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES, &sc, sizeof sc, nullptr, nullptr) != FALSE;
    if (ok && lpac) ok = UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_ALL_APPLICATION_PACKAGES_POLICY, &allAppPackages, sizeof allAppPackages, nullptr, nullptr) != FALSE;
    if (ok && cp) ok = UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_CHILD_PROCESS_POLICY, &childPolicy, sizeof childPolicy, nullptr, nullptr) != FALSE;
    if (ok && mit) ok = UpdateProcThreadAttribute(attrs, 0, PROC_THREAD_ATTRIBUTE_MITIGATION_POLICY, &mitigation, sizeof mitigation, nullptr, nullptr) != FALSE;
    if (!ok) { err = lastErr(L"process attributes"); DeleteProcThreadAttributeList(attrs); if (sid) FreeSid(sid); return false; }

    STARTUPINFOEXW si{};
    si.StartupInfo.cb = sizeof si;
    si.lpAttributeList = attrs;
    std::wstring desktopPath = r.desktopName.empty() ? std::wstring() : L"WinSta0\\" + r.desktopName;
    if (!desktopPath.empty()) si.StartupInfo.lpDesktop = desktopPath.data();
    PROCESS_INFORMATION pi{};
    std::wstring cmd = r.commandLine;
    // Working directory = the exe's own (container-readable) folder; an inherited cwd under the user profile is
    // unreadable to the container and the loader fails with STATUS_ACCESS_DENIED.
    std::wstring cwd = r.exePath.substr(0, r.exePath.find_last_of(L'\\'));
    DWORD flags = CREATE_SUSPENDED | EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW;
    BOOL inheritHandles = list.empty() ? FALSE : TRUE;
    BOOL created = FALSE;
    if (r.sandboxed) {
        created = CreateProcessW(r.exePath.c_str(), cmd.data(), nullptr, nullptr, inheritHandles, flags, nullptr, cwd.c_str(), &si.StartupInfo, &pi);
    } else {
        HANDLE own = nullptr, restricted = nullptr;
        if (OpenProcessToken(GetCurrentProcess(), TOKEN_DUPLICATE | TOKEN_QUERY | TOKEN_ASSIGN_PRIMARY, &own) &&
            CreateRestrictedToken(own, DISABLE_MAX_PRIVILEGE, 0, nullptr, 0, nullptr, 0, nullptr, &restricted))
            created = CreateProcessAsUserW(restricted, r.exePath.c_str(), cmd.data(), nullptr, nullptr, inheritHandles, flags, nullptr, cwd.c_str(), &si.StartupInfo, &pi);
        DWORD e = GetLastError();
        if (restricted) CloseHandle(restricted);
        if (own) CloseHandle(own);
        SetLastError(e);
    }
    DWORD createErr = GetLastError();
    DeleteProcThreadAttributeList(attrs);
    if (!created) { if (sid) FreeSid(sid); err = lastErr(L"CreateProcess", createErr); return false; }

    HANDLE job = makeJob(r, err);
    if (!job || !AssignProcessToJobObject(job, pi.hProcess)) {
        if (job) { err = lastErr(L"AssignProcessToJobObject"); CloseHandle(job); }
        if (sid) FreeSid(sid);
        TerminateProcess(pi.hProcess, 0xDEAD);
        CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
        return false;
    }
    // RH-2c: loopback block for network-allowed containers, added while the child is still suspended.
    HANDLE wfp = nullptr; DWORD wfpCode = 0;
    if (r.sandboxed && r.internetClient) wfp = blockLoopbackFor(sid, wfpCode);
    if (sid) FreeSid(sid);
    auto failStarted = [&](const std::wstring& why) {
        err = why;
        TerminateProcess(pi.hProcess, 0xDEAD);
        WaitForSingleObject(pi.hProcess, 5000);
        CloseHandle(pi.hThread); CloseHandle(pi.hProcess); CloseHandle(job);
        if (wfp) FwpmEngineClose0(wfp);
        return false;
    };
    if (r.sandboxed && r.internetClient && !wfp && r.requireLoopbackBlock)
        return failStarted(L"loopback block required but WFP filters could not be added (" + std::to_wstring(wfpCode) + L")");
    if (ResumeThread(pi.hThread) == (DWORD)-1) return failStarted(lastErr(L"ResumeThread"));
    CloseHandle(pi.hThread);
    out.process = pi.hProcess; out.job = job; out.pid = pi.dwProcessId;
    out.wfpEngine = wfp; out.loopbackBlocked = wfp != nullptr; out.loopbackError = wfpCode;
    return true;
}

// AppContainer network isolation is enforced by the Windows Firewall's WFP filters; measured 2026-11-10, a plain
// AppContainer still reached a 127.0.0.1 listener with the firewall ON, the Less-Privileged AppContainer did not.
// Diagnostic: 1 = firewall enabled for every active profile, 0 = off for one, -1 = unreadable.
inline int firewallEnforcesIsolation() {
    HRESULT init = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    int result = -1;
    INetFwPolicy2* fw = nullptr;
    if (SUCCEEDED(CoCreateInstance(__uuidof(NetFwPolicy2), nullptr, CLSCTX_INPROC_SERVER, __uuidof(INetFwPolicy2), (void**)&fw)) && fw) {
        long profiles = 0;
        if (SUCCEEDED(fw->get_CurrentProfileTypes(&profiles))) {
            result = 1;
            for (NET_FW_PROFILE_TYPE2 p : {NET_FW_PROFILE2_DOMAIN, NET_FW_PROFILE2_PRIVATE, NET_FW_PROFILE2_PUBLIC}) {
                if (!(profiles & p)) continue;
                VARIANT_BOOL on = VARIANT_FALSE;
                if (FAILED(fw->get_FirewallEnabled(p, &on))) { result = -1; break; }
                if (on != VARIANT_TRUE) { result = 0; break; }
            }
        }
        fw->Release();
    }
    if (SUCCEEDED(init)) CoUninitialize();
    return result;
}

// ---- Broker ----

struct BrokerPolicy {
    std::vector<std::wstring> grantRoots;  // absolute "X:\..." folders
    std::vector<std::wstring> denyRoots;   // checked first
};

// "X:\a\b" form of the final path of an open handle, lower-cased; empty if not a local drive path.
inline std::wstring finalPathOf(HANDLE h) {
    std::vector<wchar_t> buf(1024);
    DWORD n = GetFinalPathNameByHandleW(h, buf.data(), (DWORD)buf.size(), FILE_NAME_NORMALIZED | VOLUME_NAME_DOS);
    if (n >= buf.size()) { buf.resize(n + 1); n = GetFinalPathNameByHandleW(h, buf.data(), (DWORD)buf.size(), FILE_NAME_NORMALIZED | VOLUME_NAME_DOS); }
    if (n == 0 || n >= buf.size()) return L"";
    std::wstring p(buf.data(), n);
    if (p.rfind(L"\\\\?\\", 0) == 0) p = p.substr(4);
    if (p.size() < 3 || !iswalpha(p[0]) || p[1] != L':' || p[2] != L'\\') return L"";  // UNC and device paths refused
    while (p.size() > 3 && p.back() == L'\\') p.pop_back();
    return lower(p);
}

// Canonical form of a root folder: resolved through the filesystem (junctions included). Empty when it does not exist.
inline std::wstring canonicalRoot(const std::wstring& root) {
    HANDLE h = CreateFileW(root.c_str(), FILE_READ_ATTRIBUTES, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS, nullptr);
    if (h == INVALID_HANDLE_VALUE) return L"";
    std::wstring p = finalPathOf(h);
    CloseHandle(h);
    return p;
}

inline bool inside(const std::wstring& root, const std::wstring& path) {
    if (root.empty() || path.empty()) return false;
    if (path == root) return true;
    std::wstring r = root.back() == L'\\' ? root : root + L'\\';
    return path.compare(0, r.size(), r) == 0;
}

enum class BrokerResult { Ok, Denied, BadRequest };

// Opens `requested` read-only on behalf of `child` and duplicates a read-only handle into it.
// Order: syntactic checks -> open (leaf reparse points not followed) -> disk file, not a directory or reparse point ->
// final path of the HELD handle vs deny roots (first) and grant roots (both re-resolved per request) -> duplicate.
inline BrokerResult brokerOpen(const BrokerPolicy& pol, const std::wstring& requested, HANDLE child, uint64_t& childHandle, std::wstring& why) {
    childHandle = 0;
    if (requested.empty() || requested.size() > 32767 || requested.find(L'\0') != std::wstring::npos) { why = L"bad path"; return BrokerResult::BadRequest; }
    std::wstring p = requested;
    if (p.rfind(L"\\\\?\\", 0) == 0) p = p.substr(4);
    if (p.size() < 3 || !iswalpha(p[0]) || p[1] != L':' || (p[2] != L'\\' && p[2] != L'/')) { why = L"not a local absolute path"; return BrokerResult::Denied; }
    if (p.find(L':', 2) != std::wstring::npos) { why = L"alternate data streams refused"; return BrokerResult::Denied; }
    HANDLE h = CreateFileW(p.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
    if (h == INVALID_HANDLE_VALUE) { why = lastErr(L"open"); return BrokerResult::Denied; }
    auto deny = [&](const wchar_t* w) { CloseHandle(h); why = w; return BrokerResult::Denied; };
    if (GetFileType(h) != FILE_TYPE_DISK) return deny(L"not a disk file");
    BY_HANDLE_FILE_INFORMATION info{};
    if (!GetFileInformationByHandle(h, &info)) return deny(L"no file information");
    if (info.dwFileAttributes & (FILE_ATTRIBUTE_REPARSE_POINT | FILE_ATTRIBUTE_DIRECTORY)) return deny(L"reparse point or directory refused");
    std::wstring fin = finalPathOf(h);
    if (fin.empty()) return deny(L"final path not a local drive path");
    for (const auto& d : pol.denyRoots) {
        std::wstring c = canonicalRoot(d);
        if (inside(c.empty() ? lower(d) : c, fin)) return deny(L"inside a denied folder");
    }
    bool granted = false;
    for (const auto& g : pol.grantRoots) {
        std::wstring c = canonicalRoot(g);
        if (c.size() > 3 && inside(c, fin)) { granted = true; break; }  // a drive root is never a grant
    }
    if (!granted) return deny(L"outside the granted folders");
    HANDLE dup = nullptr;
    BOOL ok = DuplicateHandle(GetCurrentProcess(), h, child, &dup, FILE_GENERIC_READ, FALSE, 0);
    CloseHandle(h);
    if (!ok) { why = lastErr(L"DuplicateHandle"); return BrokerResult::Denied; }
    childHandle = (uint64_t)(uintptr_t)dup;
    return BrokerResult::Ok;
}

// ---- Control channel framing (dedicated pipes, never stdio). Hostile input: bounded, length-prefixed. ----
// Request: u32 type, u32 byteLength, payload. Type 1 = OPEN (UTF-16LE path). Reply: u32 status (0 ok, 1 denied, 2 bad), u64 handle.
constexpr uint32_t kMsgOpen = 1;
constexpr uint32_t kMaxPayload = 65536;

inline bool readExact(HANDLE pipe, void* dst, DWORD n) {
    auto p = (BYTE*)dst;
    while (n) { DWORD got = 0; if (!ReadFile(pipe, p, n, &got, nullptr) || got == 0) return false; p += got; n -= got; }
    return true;
}
inline bool writeExact(HANDLE pipe, const void* src, DWORD n) {
    auto p = (const BYTE*)src;
    while (n) { DWORD put = 0; if (!WriteFile(pipe, p, n, &put, nullptr) || put == 0) return false; p += put; n -= put; }
    return true;
}

struct BrokerStats { uint32_t granted = 0; uint32_t violations = 0; uint32_t malformed = 0; };

// Serves one child until its end of the pipe closes or a malformed frame arrives (then the caller should quarantine).
inline BrokerStats serveBroker(const BrokerPolicy& pol, HANDLE fromChild, HANDLE toChild, HANDLE child) {
    BrokerStats st;
    for (;;) {
        uint32_t hdr[2];
        if (!readExact(fromChild, hdr, sizeof hdr)) break;
        if (hdr[0] != kMsgOpen || hdr[1] == 0 || hdr[1] > kMaxPayload || (hdr[1] & 1)) { st.malformed++; break; }
        std::wstring path(hdr[1] / 2, L'\0');
        if (!readExact(fromChild, path.data(), hdr[1])) { st.malformed++; break; }
        uint64_t hv = 0; std::wstring why;
        BrokerResult res = brokerOpen(pol, path, child, hv, why);
        uint32_t status = res == BrokerResult::Ok ? 0 : res == BrokerResult::Denied ? 1 : 2;
        if (res == BrokerResult::Ok) st.granted++; else st.violations++;
        BYTE reply[12];
        memcpy(reply, &status, 4); memcpy(reply + 4, &hv, 8);
        if (!writeExact(toChild, reply, sizeof reply)) break;
    }
    return st;
}

}  // namespace mmsb
