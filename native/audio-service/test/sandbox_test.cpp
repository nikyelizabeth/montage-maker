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

struct RunResult { DWORD exit = 0; BrokerStats stats; std::wstring err; };

static RunResult run(const Env& env, const std::wstring& mode, const std::wstring& arg, bool sandboxed,
                     uint64_t memMb = 2048, bool listLeaked = false, bool allowChild = false) {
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
    r.inherit = {childRead, childWrite};
    if (listLeaked) r.inherit.push_back(env.leaked);
    Launched l;
    bool ok = launch(r, l, rr.err);
    CloseHandle(childRead); CloseHandle(childWrite);
    if (!ok) { CloseHandle(parentRead); CloseHandle(parentWrite); rr.exit = 0xFFFF; return rr; }
    std::thread broker([&] { rr.stats = serveBroker(env.pol, parentRead, parentWrite, l.process); });
    if (WaitForSingleObject(l.process, 30000) != WAIT_OBJECT_0) TerminateProcess(l.process, 0xBAD);
    GetExitCodeProcess(l.process, &rr.exit);
    CloseHandle(parentWrite);
    CancelSynchronousIo(broker.native_handle());
    broker.join();
    CloseHandle(parentRead);
    CloseHandle(l.process); CloseHandle(l.job);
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

    closesocket(ls); WSACleanup();
    CloseHandle(env.leaked);
    removeContainer(env.container);
    removeTree(work);
    if (failures == 0) std::printf("ALL PASSED\n");
    else std::printf("%d FAILED\n", failures);
    return failures == 0 ? 0 : 1;
}
