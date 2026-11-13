// DAW-E2 test-only "plugins" (never shipped): a DLL named *.vst3 whose GetPluginFactory crashes (MM_STUB_CRASH),
// never returns (MM_STUB_HANG) or (DAW-E2b, MM_STUB_SECRET) tries to read %TEMP%\mm-scan-secret.txt (a file in the user
// profile) and ends the scanner with a code saying what happened: 0x5EC2E7 = read it, 0x5AFE = access denied,
// 0x404 = other error. Used by test/native/pluginScanNative.test.ts against the real mm-plugin-scanner.exe.
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>

extern "C" __declspec(dllexport) bool InitDll() { return true; }
extern "C" __declspec(dllexport) bool ExitDll() { return true; }

extern "C" __declspec(dllexport) void* GetPluginFactory() {
#if defined(MM_STUB_CRASH)
    volatile int* p = nullptr;
    *p = 42;  // access violation, as a broken plugin would
    return nullptr;
#elif defined(MM_STUB_HANG)
    for (;;) Sleep(1000);
#elif defined(MM_STUB_DESKTOP)
    // NATIVE-scanner-suppress-plugin-dialogs: ends the scanner with a code saying which desktop it runs on:
    // 0xDE5C = a private (non-"Default") desktop, 0xDEF0 = the user's visible default desktop, 0x404 = could not tell.
    wchar_t nm[128] = {};
    DWORD len = 0;
    HDESK d = GetThreadDesktop(GetCurrentThreadId());
    if (!d || !GetUserObjectInformationW(d, UOI_NAME, nm, sizeof nm, &len)) TerminateProcess(GetCurrentProcess(), 0x404);
    TerminateProcess(GetCurrentProcess(), lstrcmpiW(nm, L"Default") == 0 ? 0xDEF0 : 0xDE5C);
    return nullptr;
#elif defined(MM_STUB_DIALOG)
    // A plugin that raises its own message box during a scan and waits for an answer (as MeldaProduction does when its
    // kernel files are missing). On the scan's private desktop nobody can answer: the scan timeout ends it.
    MessageBoxW(nullptr, L"MM Scan Stub Dialog: plugin kernel not found", L"MM Scan Stub Dialog", MB_OK | MB_ICONERROR);
    return nullptr;
#elif defined(MM_STUB_SECRET)
    wchar_t dir[MAX_PATH] = {};
    DWORD n = GetEnvironmentVariableW(L"TEMP", dir, MAX_PATH);
    if (n == 0 || n >= MAX_PATH - 64) TerminateProcess(GetCurrentProcess(), 0x404);
    lstrcatW(dir, L"\\mm-scan-secret.txt");
    HANDLE h = CreateFileW(dir, GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
    DWORD e = GetLastError();
    // DAW-E3c2: inside an AppContainer TEMP points at the container's own AC\Temp, so the secret is "not found" there.
    // Then try the user's real Temp (USERPROFILE is not redirected): that is the read the sandbox must refuse.
    if (h == INVALID_HANDLE_VALUE && (e == ERROR_FILE_NOT_FOUND || e == ERROR_PATH_NOT_FOUND)) {
        n = GetEnvironmentVariableW(L"USERPROFILE", dir, MAX_PATH);
        if (n == 0 || n >= MAX_PATH - 64) TerminateProcess(GetCurrentProcess(), 0x404);
        lstrcatW(dir, L"\\AppData\\Local\\Temp\\mm-scan-secret.txt");
        h = CreateFileW(dir, GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
        e = GetLastError();
    }
    char buf[16];
    DWORD got = 0;
    if (h != INVALID_HANDLE_VALUE && ReadFile(h, buf, sizeof buf, &got, nullptr) && got > 0) TerminateProcess(GetCurrentProcess(), 0x5EC2E7);
    TerminateProcess(GetCurrentProcess(), e == ERROR_ACCESS_DENIED ? 0x5AFE : 0x404);
    return nullptr;
#else
    return nullptr;
#endif
}
