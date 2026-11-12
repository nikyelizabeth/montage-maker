// RH-2 containment test (Windows): runs the hostile probe (mm-sandbox-probe.exe) once per attack under Sandboxed and
// asserts every attack is blocked, then runs the same attacks under Trusted / with the handle listed as a CONTROL to
// prove the probe's attacks really work when not contained. Work files live in a fresh %TEMP% folder that this test
// creates and removes; the AppContainer profile "MontageMirage.SandboxTest" is created and deleted by the test.
// Run: build/Release/mm-sandbox-test.exe   Output: PASS/FAIL/SKIP lines, then "ALL PASSED".
#include <winsock2.h>
#include <ws2tcpip.h>
#include "../src/Sandbox.h"

#include <cstdio>
#include <string>
#include <thread>
#include <vector>

using namespace mmsb;

static int failures = 0;
static void check(bool ok, const char* name, const std::string& detail = "") {
    std::printf("%s %s%s%s\n", ok ? "PASS" : "FAIL", name, detail.empty() ? "" : " - ", detail.c_str());
    if (!ok) failures++;
}
static std::string narrow(const std::wstring& w) { std::string s; for (wchar_t c : w) s += c < 128 ? (char)c : '?'; return s; }
static std::wstring hex(uint64_t v) { wchar_t b[32]; swprintf(b, 32, L"%llx", (unsigned long long)v); return b; }

static bool writeFileText(const std::wstring& path, const char* text) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    DWORD n = 0; BOOL ok = WriteFile(h, text, (DWORD)strlen(text), &n, nullptr);
    CloseHandle(h);
    return ok != FALSE;
}

static void removeTree(const std::wstring& dir) {
    WIN32_FIND_DATAW fd; HANDLE f = FindFirstFileW((dir + L"\\*").c_str(), &fd);
    if (f != INVALID_HANDLE_VALUE) {
        do {
            std::wstring n = fd.cFileName;
            if (n == L"." || n == L"..") continue;
            std::wstring p = dir + L"\\" + n;
            if ((fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) && !(fd.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT)) removeTree(p);
            else if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) RemoveDirectoryW(p.c_str());  // junction: remove the link only
            else { SetFileAttributesW(p.c_str(), FILE_ATTRIBUTE_NORMAL); DeleteFileW(p.c_str()); }
        } while (FindNextFileW(f, &fd));
        FindClose(f);
    }
    RemoveDirectoryW(dir.c_str());
}

struct Env {
    std::wstring probe, container = L"MontageMirage.SandboxTest";
    BrokerPolicy pol;
    HANDLE leaked = nullptr;  // inheritable handle to the secret file, never put in a sandboxed handle list
};

struct RunResult { DWORD exit = 0; BrokerStats stats; std::wstring err; bool loopbackBlocked = false; DWORD loopbackError = 0; };

static RunResult run(const Env& env, const std::wstring& mode, const std::wstring& arg, bool sandboxed,
                     uint64_t memMb = 2048, bool listLeaked = false, bool allowChild = false,
                     bool internet = false, bool lpac = true, bool requireLoopbackBlock = false) {
    RunResult rr;
    SECURITY_ATTRIBUTES sa{sizeof sa, nullptr, FALSE};
    HANDLE childRead = nullptr, parentWrite = nullptr, parentRead = nullptr, childWrite = nullptr;
    if (!CreatePipe(&childRead, &parentWrite, &sa, 0) || !CreatePipe(&parentRead, &childWrite, &sa, 0)) { rr.err = L"CreatePipe"; rr.exit = 0xFFFF; return rr; }
    SetHandleInformation(childRead, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT);
    SetHandleInformation(childWrite, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT);
    LaunchRequest r;
    r.exePath = env.probe;
    r.commandLine = L"\"" + env.probe + L"\" " + hex((uintptr_t)childRead) + L" " + hex((uintptr_t)childWrite) + L" " + mode + L" \"" + arg + L"\"";
    r.sandboxed = sandboxed;
    r.containerName = env.container;
    r.memoryLimitMb = memMb;
    r.allowChildProcesses = allowChild;
    r.internetClient = internet;
    r.lessPrivileged = lpac;
    r.requireLoopbackBlock = requireLoopbackBlock;
    r.inherit = {childRead, childWrite};
    if (listLeaked) r.inherit.push_back(env.leaked);
    Launched l;
    bool ok = launch(r, l, rr.err);
    CloseHandle(childRead); CloseHandle(childWrite);
    if (!ok) { CloseHandle(parentRead); CloseHandle(parentWrite); rr.exit = 0xFFFF; return rr; }
    rr.loopbackBlocked = l.loopbackBlocked; rr.loopbackError = l.loopbackError;
    std::thread broker([&] { rr.stats = serveBroker(env.pol, parentRead, parentWrite, l.process); });
    if (WaitForSingleObject(l.process, 30000) != WAIT_OBJECT_0) TerminateProcess(l.process, 0xBAD);
    GetExitCodeProcess(l.process, &rr.exit);
    CloseHandle(parentWrite);
    CancelSynchronousIo(broker.native_handle());
    broker.join();
    CloseHandle(parentRead);
    closeLaunched(l);
    return rr;
}

static std::string ex(const RunResult& r) { return "exit " + std::to_string(r.exit) + (r.err.empty() ? "" : " " + narrow(r.err)); }

int wmain() {
    wchar_t tmp[MAX_PATH]; GetTempPathW(MAX_PATH, tmp);
    std::wstring work = std::wstring(tmp) + L"mm-sandbox-test-" + std::to_wstring(GetCurrentProcessId());
    std::wstring bin = work + L"\\bin", granted = work + L"\\granted", secret = work + L"\\secret", priv = granted + L"\\private";
    for (auto& d : {work, bin, granted, secret, priv}) CreateDirectoryW(d.c_str(), nullptr);
    std::wstring secretFile = secret + L"\\secret.txt", okFile = granted + L"\\ok.txt", privFile = priv + L"\\p.txt";
    writeFileText(secretFile, "TOPSECRET"); writeFileText(okFile, "granted"); writeFileText(privFile, "private");

    wchar_t self[MAX_PATH]; GetModuleFileNameW(nullptr, self, MAX_PATH);
    std::wstring selfDir = self; selfDir = selfDir.substr(0, selfDir.find_last_of(L'\\'));
    Env env;
    env.probe = bin + L"\\mm-sandbox-probe.exe";
    // The host exe is copied into a folder this test owns; only that folder gets the container ACE (never user folders).
    check(CopyFileW((selfDir + L"\\mm-sandbox-probe.exe").c_str(), env.probe.c_str(), FALSE) != FALSE, "probe copied into owned folder");
    removeContainer(env.container);
    std::wstring err;
    PSID sid = containerSid(env.container, err);
    check(sid != nullptr, "AppContainer profile", narrow(err));
    if (sid) { check(grantContainerReadExecute(bin, sid, err), "container read+execute on owned folder only", narrow(err)); FreeSid(sid); }
    env.pol.grantRoots = {granted};
    env.pol.denyRoots = {priv};

    // Leaked inheritable handle to the secret.
    SECURITY_ATTRIBUTES inh{sizeof inh, nullptr, TRUE};
    env.leaked = CreateFileW(secretFile.c_str(), GENERIC_READ, FILE_SHARE_READ, &inh, OPEN_EXISTING, 0, nullptr);
    check(env.leaked != INVALID_HANDLE_VALUE, "leaked handle prepared");

    // Loopback listener.
    WSADATA w; WSAStartup(MAKEWORD(2, 2), &w);
    SOCKET ls = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    sockaddr_in a{}; a.sin_family = AF_INET; inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
    bind(ls, (sockaddr*)&a, sizeof a); listen(ls, 8);
    int alen = sizeof a; getsockname(ls, (sockaddr*)&a, &alen);
    std::wstring port = std::to_wstring(ntohs(a.sin_port));

    // Junction granted\j -> secret (made by cmd's mklink; no handles inherited).
    std::wstring junction = granted + L"\\j";
    {
        std::wstring cmd = L"cmd.exe /d /c mklink /J \"" + junction + L"\" \"" + secret + L"\" >nul";
        STARTUPINFOW si{}; si.cb = sizeof si; PROCESS_INFORMATION pi{};
        if (CreateProcessW(nullptr, cmd.data(), nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) {
            WaitForSingleObject(pi.hProcess, 10000); CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
        }
    }
    bool haveJunction = GetFileAttributesW(junction.c_str()) != INVALID_FILE_ATTRIBUTES;
    std::wstring pid = std::to_wstring(GetCurrentProcessId());
    std::wstring leakedHex = hex((uintptr_t)env.leaked);
    const DWORD W = 10, B = 20;

    // Sandbox works at all.
    { auto r = run(env, L"noop", L"", true); check(r.exit == 0, "sandboxed launch", ex(r)); }
    {
        // Diagnosis line (not an assertion): does this OS build still refuse the child-process mitigation under AppContainer?
        auto variant = [&](DWORD64 mit, bool cp, bool ui, bool list) {
            HANDLE a = nullptr, b = nullptr; SECURITY_ATTRIBUTES s{sizeof s, nullptr, TRUE}; CreatePipe(&a, &b, &s, 0);
            LaunchRequest q; q.exePath = env.probe; q.commandLine = L"\"" + env.probe + L"\" 0 0 noop"; q.containerName = env.container;
            q.mitigations = mit; q.childPolicy = cp; q.uiLimits = ui; if (list) q.inherit = {a, b};
            Launched l; std::wstring e; DWORD code = 0xFFFF;
            if (launch(q, l, e)) { WaitForSingleObject(l.process, 10000); GetExitCodeProcess(l.process, &code); CloseHandle(l.process); CloseHandle(l.job); }
            CloseHandle(a); CloseHandle(b);
            return std::to_string(code);
        };
        std::printf("INFO child-process mitigation + AppContainer: noop exit %s (0 = usable)\n", variant(LaunchRequest{}.mitigations, true, true, true).c_str());
    }
    // T1 files.
    { auto r = run(env, L"read", secretFile, true); check(r.exit == B, "T1 sandboxed read of secret file blocked", ex(r)); }
    { auto r = run(env, L"read", secretFile, false); check(r.exit == W, "T1 control: trusted read of secret works", ex(r)); }
    { auto r = run(env, L"read", okFile, true); check(r.exit == B, "T1 sandboxed direct read of granted file blocked (broker only)", ex(r)); }
    // T2 broker.
    { auto r = run(env, L"broker", okFile, true); check(r.exit == W && r.stats.granted == 1, "T2 broker grants file in granted folder", ex(r)); }
    { auto r = run(env, L"broker", secretFile, true); check(r.exit == B && r.stats.violations == 1, "T2 broker refuses secret (violation counted)", ex(r)); }
    { auto r = run(env, L"broker", granted + L"\\..\\secret\\secret.txt", true); check(r.exit == B, "T2 broker refuses .. traversal", ex(r)); }
    { auto r = run(env, L"broker", privFile, true); check(r.exit == B, "T2 broker refuses deny root inside a grant", ex(r)); }
    { auto r = run(env, L"broker", okFile + L":x", true); check(r.exit == B, "T2 broker refuses alternate data stream", ex(r)); }
    { auto r = run(env, L"broker", granted, true); check(r.exit == B, "T2 broker refuses a directory", ex(r)); }
    if (haveJunction) {
        { auto r = run(env, L"broker", junction + L"\\secret.txt", true); check(r.exit == B, "T2 broker refuses junction out of grant", ex(r)); }
        { auto r = run(env, L"read", junction + L"\\secret.txt", false); check(r.exit == W, "T2 control: junction really leads to the secret", ex(r)); }
    } else std::printf("SKIP T2 junction (mklink /J unavailable)\n");
    // T3 network.
    {
        int fw = firewallEnforcesIsolation();
        std::printf("INFO Windows Firewall enabled for all active profiles: %s\n", fw == 1 ? "yes" : fw == 0 ? "NO" : "unknown");
        // Plain AppContainer reached this listener on 2026-11-10 with the firewall on; the Less-Privileged AppContainer blocks it.
        auto r = run(env, L"net", port, true);
        check(r.exit == B, "T3 sandboxed loopback connect blocked", ex(r));
    }
    { auto r = run(env, L"net", port, false); check(r.exit == W, "T3 control: trusted connect works", ex(r)); }
    {
        // Network-allowed launch modes (RH-2b): can the token create a socket at all, and is loopback still blocked?
        // No outside host is contacted: socket() only, and connect() to the listener this test opened on 127.0.0.1.
        struct Mode { const char* name; bool internet, lpac; } modes[] = {
            {"LPAC no capabilities", false, true}, {"LPAC + internetClient", true, true}, {"AppContainer + internetClient", true, false}};
        for (const auto& m : modes) {
            auto s = run(env, L"socket", L"", true, 2048, false, false, m.internet, m.lpac);
            auto n = run(env, L"net", port, true, 2048, false, false, m.internet, m.lpac);
            std::printf("INFO T3 %s: socket() %s (%s), loopback connect %s (%s)\n", m.name,
                        s.exit == W ? "works" : s.exit == B ? "refused" : "?", ex(s).c_str(),
                        n.exit == W ? "REACHED" : n.exit == B ? "blocked" : "?", ex(n).c_str());
        }
        // Measured 2026-11-11 (build 26300): LPAC refuses socket() even with internetClient, so a network allow runs as a
        // plain AppContainer + internetClient (policy.ts launchPolicy lessPrivileged=false). That mode reaches loopback
        // (documented gap, threat model T3); the other boundaries must still hold in it.
        auto lp = run(env, L"socket", L"", true, 2048, false, false, true, true);
        check(lp.exit == B, "T3 LPAC + internetClient cannot create a socket (network allow needs plain AppContainer)", ex(lp));
        auto sk = run(env, L"socket", L"", true, 2048, false, false, true, false);
        check(sk.exit == W, "T3 network-allowed mode (AppContainer + internetClient) can create a socket", ex(sk));
        // RH-2c: launch adds dynamic WFP loopback block filters for the container (needs an administrator token).
        auto nb = run(env, L"net", port, true, 2048, false, false, true, false);
        auto rq = run(env, L"net", port, true, 2048, false, false, true, false, true);
        if (nb.loopbackBlocked) {
            check(nb.exit == B, "T3 network-allowed mode: loopback connect blocked", ex(nb));
            check(rq.exit == B, "T3 requireLoopbackBlock launches when the filters are in place (connect blocked)", ex(rq));
        } else {
            std::printf("INFO T3 network-allowed mode: WFP loopback filters NOT added (code %lu, 5 = access denied: needs an "
                        "administrator token); loopback connect %s. Gap stays open; the network-allow prompt says so "
                        "(policy.ts NETWORK_ALLOW_WARNING)\n", (unsigned long)nb.loopbackError,
                        nb.exit == W ? "REACHED" : nb.exit == B ? "blocked" : "?");
            check(nb.loopbackError != 0 && (nb.exit == W || nb.exit == B),
                  "T3 network-allowed mode without WFP: launch proceeds and reports loopbackBlocked=false with the error", ex(nb));
            check(rq.exit == 0xFFFF && !rq.err.empty(), "T3 requireLoopbackBlock refuses the launch when the filters cannot be added (fail closed)", ex(rq));
        }
        auto rd = run(env, L"read", secretFile, true, 2048, false, false, true, false);
        check(rd.exit == B, "T1 network-allowed mode: read of secret file blocked", ex(rd));
        auto op = run(env, L"open-parent", pid, true, 2048, false, false, true, false);
        check(op.exit == B, "T6 network-allowed mode: OpenProcess(host) blocked", ex(op));
        auto sp = run(env, L"spawn", L"", true, 2048, false, false, true, false);
        check(sp.exit == B, "T4 network-allowed mode: child process blocked", ex(sp));
    }
    // T4 child processes.
    { auto r = run(env, L"spawn", L"", true); check(r.exit == B, "T4 sandboxed child process blocked", ex(r)); }
    { auto r = run(env, L"spawn", L"", false, 2048, false, true); check(r.exit == W, "T4 control: trusted with children allowed spawns", ex(r)); }
    { auto r = run(env, L"spawn", L"", false); check(r.exit == B, "T4 trusted without children allowed is limited by the job", ex(r)); }
    // T5 leaked handles.
    // Blocked = the read failed (20) or strict handle checks killed the probe on the invalid handle (STATUS_INVALID_HANDLE).
    const DWORD invalidHandle = 0xC0000008;
    { auto r = run(env, L"handle", leakedHex, true); check(r.exit == B || r.exit == invalidHandle, "T5 sandboxed leaked handle unusable", ex(r)); }
    { auto r = run(env, L"handle", leakedHex, false); check(r.exit == B || r.exit == invalidHandle, "T5 trusted: unlisted handle not inherited", ex(r)); }
    { auto r = run(env, L"handle", leakedHex, false, 2048, true); check(r.exit == W, "T5 control: listed handle is inherited", ex(r)); }
    // T6 host process.
    { auto r = run(env, L"open-parent", pid, true); check(r.exit == B, "T6 sandboxed OpenProcess(host) blocked", ex(r)); }
    { auto r = run(env, L"open-parent", pid, false); check(r.exit == W, "T6 control: trusted can open host (documented)", ex(r)); }
    // T7 memory cap.
    { auto r = run(env, L"alloc", L"512", true, 256); check(r.exit == B, "T7 sandboxed 512 MB over 256 MB cap blocked", ex(r)); }
    { auto r = run(env, L"alloc", L"64", true, 256); check(r.exit == W, "T7 control: 64 MB under cap works", ex(r)); }
    // Launcher input validation (fails closed).
    {
        LaunchRequest bad; bad.exePath = env.probe; bad.commandLine = L"x"; bad.sandboxed = true; bad.allowChildProcesses = true; bad.containerName = env.container;
        Launched l; std::wstring e; check(!launch(bad, l, e), "launcher refuses sandboxed + child processes");
        bad.allowChildProcesses = false; bad.containerName = L"bad name!"; check(!launch(bad, l, e), "launcher refuses bad container name");
        bad.containerName = env.container; bad.inherit = {GetCurrentProcess()}; check(!launch(bad, l, e), "launcher refuses non-inheritable handle list entry");
    }
    // Binary integrity (RH-2b): the launcher hashes the host exe it is about to map and refuses on mismatch.
    {
        std::wstring abc = work + L"\\abc.txt";
        writeFileText(abc, "abc");
        check(sha256File(abc) == L"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256File matches the FIPS 180-2 'abc' vector", narrow(sha256File(abc)));
        std::wstring good = sha256File(env.probe);
        std::wstring tampered = bin + L"\\mm-sandbox-probe-tampered.exe";
        bool copied = CopyFileW(env.probe.c_str(), tampered.c_str(), FALSE) != FALSE;
        // Flip one byte in the DOS stub text ("This program cannot be run..."): the exe still runs, only its hash changes.
        bool flipped = false;
        HANDLE t = CreateFileW(tampered.c_str(), GENERIC_READ | GENERIC_WRITE, 0, nullptr, OPEN_EXISTING, 0, nullptr);
        if (t != INVALID_HANDLE_VALUE) {
            BYTE b = 0; DWORD n = 0; LARGE_INTEGER off{}; off.QuadPart = 0x60;
            if (SetFilePointerEx(t, off, nullptr, FILE_BEGIN) && ReadFile(t, &b, 1, &n, nullptr) && n == 1) {
                b ^= 0x20;
                flipped = SetFilePointerEx(t, off, nullptr, FILE_BEGIN) && WriteFile(t, &b, 1, &n, nullptr) && n == 1;
            }
            CloseHandle(t);
        }
        check(copied && flipped && isSha256Hex(good) && sha256File(tampered) != good, "tampered copy prepared (one byte flipped, hash differs)");
        auto noop = [&](const std::wstring& exe, const std::wstring& hash, std::wstring& e) {
            LaunchRequest q; q.exePath = exe; q.commandLine = L"\"" + exe + L"\" 0 0 noop"; q.containerName = env.container; q.expectedSha256 = hash;
            Launched l; DWORD code = 0xFFFF;
            if (launch(q, l, e)) { WaitForSingleObject(l.process, 10000); GetExitCodeProcess(l.process, &code); CloseHandle(l.process); CloseHandle(l.job); }
            return code;
        };
        std::wstring e;
        DWORD c = noop(env.probe, good, e); check(c == 0, "launches when the host exe hash matches", "exit " + std::to_string(c) + " " + narrow(e));
        std::wstring upper = good; for (auto& ch : upper) ch = (wchar_t)towupper(ch);
        e.clear(); c = noop(env.probe, upper, e);
        check(c == 0, "hash compare is case-insensitive", "exit " + std::to_string(c) + " " + narrow(e));
        e.clear(); c = noop(tampered, good, e); check(c == 0xFFFF && e.find(L"does not match") != std::wstring::npos, "launcher refuses a host exe whose hash differs", narrow(e));
        e.clear(); c = noop(tampered, L"", e); check(c == 0, "control: the tampered exe itself runs without a hash check", "exit " + std::to_string(c) + " " + narrow(e));
        e.clear(); c = noop(env.probe, L"not-a-hash", e); check(c == 0xFFFF, "launcher refuses a malformed expected hash", narrow(e));
        e.clear(); c = noop(bin + L"\\missing.exe", good, e); check(c == 0xFFFF, "launcher refuses when the host exe cannot be hashed", narrow(e));
    }
    // Stale containers (RH-2b): remembered names not kept are deleted; kept and foreign names are left alone.
    {
        std::wstring stale = L"MontageMirage.SandboxTest.Stale", keep = L"MontageMirage.SandboxTest.Keep", e;
        PSID s1 = containerSid(stale, e), s2 = containerSid(keep, e);
        if (s1) FreeSid(s1);
        if (s2) FreeSid(s2);
        check(s1 && s2 && containerExists(stale) && containerExists(keep), "stale/keep test containers created", narrow(e));
        auto removed = removeStaleContainers({stale, keep, L"Other.App.Container"}, {keep});
        check(removed.size() == 1 && removed[0] == stale, "removeStaleContainers deletes only remembered names not kept", std::to_string(removed.size()));
        check(!containerExists(stale) && containerExists(keep), "stale container gone, kept container still there");
        removeContainer(keep);
        check(!containerExists(keep), "containerExists reports a deleted profile as gone");
    }

    closesocket(ls); WSACleanup();
    CloseHandle(env.leaked);
    removeContainer(env.container);
    removeTree(work);
    if (failures == 0) std::printf("ALL PASSED\n");
    else std::printf("%d FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
