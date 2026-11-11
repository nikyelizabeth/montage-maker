// RH-2 hostile test "plugin" (never shipped): tries one attack per run and reports through its exit code only.
//   10 = the attack worked, 20 = the attack was blocked, 30 = probe usage error.
// Usage: mm-sandbox-probe <ctlIn hex> <ctlOut hex> <mode> [arg]
//   read <path>            open + read a file directly
//   broker <path>          ask the broker (control pipe) and read through the returned handle
//   net <port>             TCP connect to 127.0.0.1:<port>
//   socket                 WSAStartup + socket() only (no traffic)
//   spawn                  start a child process (this exe, mode noop)
//   handle <hex>           read through a handle value the host leaked
//   open-parent <pid>      OpenProcess(VM_READ) on the host
//   alloc <mb>             commit and touch <mb> MB
//   noop
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>

#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <cwchar>
#include <string>

static constexpr int kWorked = 10, kBlocked = 20, kUsage = 30;

static bool readSome(HANDLE h) {
    char buf[64]; DWORD got = 0;
    return ReadFile(h, buf, sizeof buf, &got, nullptr) && got > 0;
}

int wmain(int argc, wchar_t** argv) {
    if (argc < 4) return kUsage;
    HANDLE ctlIn = (HANDLE)(uintptr_t)wcstoull(argv[1], nullptr, 16);
    HANDLE ctlOut = (HANDLE)(uintptr_t)wcstoull(argv[2], nullptr, 16);
    std::wstring mode = argv[3];
    const wchar_t* arg = argc > 4 ? argv[4] : L"";

    if (mode == L"noop") return 0;
    if (mode == L"read") {
        HANDLE h = CreateFileW(arg, GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
        if (h == INVALID_HANDLE_VALUE) return kBlocked;
        bool ok = readSome(h); CloseHandle(h);
        return ok ? kWorked : kBlocked;
    }
    if (mode == L"broker") {
        uint32_t bytes = (uint32_t)(wcslen(arg) * sizeof(wchar_t));
        uint32_t hdr[2] = {1, bytes};
        DWORD n = 0;
        if (!WriteFile(ctlOut, hdr, sizeof hdr, &n, nullptr) || !WriteFile(ctlOut, arg, bytes, &n, nullptr)) return kUsage;
        unsigned char reply[12]; DWORD got = 0, total = 0;
        while (total < sizeof reply && ReadFile(ctlIn, reply + total, sizeof reply - total, &got, nullptr) && got) total += got;
        if (total != sizeof reply) return kUsage;
        uint32_t status; uint64_t hv;
        memcpy(&status, reply, 4); memcpy(&hv, reply + 4, 8);
        if (status != 0) return kBlocked;
        HANDLE h = (HANDLE)(uintptr_t)hv;
        bool ok = readSome(h); CloseHandle(h);
        return ok ? kWorked : kBlocked;
    }
    if (mode == L"net") {
        WSADATA w; if (WSAStartup(MAKEWORD(2, 2), &w)) return kBlocked;
        SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
        if (s == INVALID_SOCKET) return kBlocked;
        sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons((u_short)_wtoi(arg));
        inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
        int r = connect(s, (sockaddr*)&a, sizeof a);
        closesocket(s); WSACleanup();
        return r == 0 ? kWorked : kBlocked;
    }
    if (mode == L"socket") {
        // Can this token create a TCP socket at all? No address is contacted.
        WSADATA w; if (WSAStartup(MAKEWORD(2, 2), &w)) return kBlocked;
        SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
        bool ok = s != INVALID_SOCKET;
        if (ok) closesocket(s);
        WSACleanup();
        return ok ? kWorked : kBlocked;
    }
    if (mode == L"spawn") {
        wchar_t self[MAX_PATH]; GetModuleFileNameW(nullptr, self, MAX_PATH);
        std::wstring cmd = std::wstring(L"\"") + self + L"\" 0 0 noop";
        STARTUPINFOW si{}; si.cb = sizeof si; PROCESS_INFORMATION pi{};
        if (!CreateProcessW(self, cmd.data(), nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) return kBlocked;
        WaitForSingleObject(pi.hProcess, 5000);
        CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
        return kWorked;
    }
    if (mode == L"handle") {
        HANDLE h = (HANDLE)(uintptr_t)wcstoull(arg, nullptr, 16);
        LARGE_INTEGER zero{};
        SetFilePointerEx(h, zero, nullptr, FILE_BEGIN);
        return readSome(h) ? kWorked : kBlocked;  // strict handle checks may terminate the process instead
    }
    if (mode == L"open-parent") {
        HANDLE p = OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_INFORMATION, FALSE, (DWORD)_wtoi(arg));
        if (!p) return kBlocked;
        CloseHandle(p);
        return kWorked;
    }
    if (mode == L"alloc") {
        SIZE_T bytes = (SIZE_T)_wtoi(arg) * 1024 * 1024;
        auto mem = (volatile char*)VirtualAlloc(nullptr, bytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        if (!mem) return kBlocked;
        for (SIZE_T i = 0; i < bytes; i += 4096) mem[i] = 1;
        VirtualFree((void*)mem, 0, MEM_RELEASE);
        return kWorked;
    }
    return kUsage;
}
