// Content-free native crash record for mm-audio-service (PQ-1 cp5).
//
// On an unhandled exception this writes ONE small text file `native-crash-<pid>-<tick>.txt` into the directory given by
// `--crash-dir`. It holds only: the exception code, the faulting address as `<module basename>+<offset>`, the process and thread
// ids and the build marker. It never writes memory, a minidump, a stack, a path, a project/device name or any audio content, so it
// is safe in any profile (a minidump could hold decrypted media or keys; the owner's rule is no unencrypted protected dump).
//
// The handler runs on a crashed process: it uses only stack buffers and raw Win32 calls (no heap, no JUCE, no locks, no stdio).
// It is never installed on the audio thread's behalf and the audio callback never calls into it.
#pragma once
#ifdef _WIN32
#include <windows.h>

namespace mmcrash
{
inline wchar_t g_dir[MAX_PATH + 1] = {};
inline volatile LONG g_inHandler = 0;

inline int appendStr (char* buf, int pos, int cap, const char* s)
{
    while (*s != 0 && pos < cap - 1) buf[pos++] = *s++;
    return pos;
}

inline int appendHex (char* buf, int pos, int cap, unsigned long long v)
{
    char tmp[17];
    int n = 0;
    do { const int d = int (v & 0xF); tmp[n++] = char (d < 10 ? '0' + d : 'a' + (d - 10)); v >>= 4; } while (v != 0 && n < 16);
    while (n > 0 && pos < cap - 1) buf[pos++] = tmp[--n];
    return pos;
}

inline int appendDec (char* buf, int pos, int cap, unsigned long v)
{
    char tmp[12];
    int n = 0;
    do { tmp[n++] = char ('0' + int (v % 10)); v /= 10; } while (v != 0 && n < 11);
    while (n > 0 && pos < cap - 1) buf[pos++] = tmp[--n];
    return pos;
}

inline LONG WINAPI filter (EXCEPTION_POINTERS* ep)
{
    if (InterlockedExchange (&g_inHandler, 1) != 0 || g_dir[0] == 0) return EXCEPTION_CONTINUE_SEARCH;
    char text[512];
    int p = 0;
    const int cap = int (sizeof (text));
    p = appendStr (text, p, cap, "mm-audio-service native crash (content-free)\r\ncode=0x");
    p = appendHex (text, p, cap, ep && ep->ExceptionRecord ? (unsigned long long) ep->ExceptionRecord->ExceptionCode : 0ULL);
    p = appendStr (text, p, cap, "\r\nat=");
    const void* addr = ep && ep->ExceptionRecord ? ep->ExceptionRecord->ExceptionAddress : nullptr;
    HMODULE mod = nullptr;
    wchar_t modPath[MAX_PATH] = {};
    if (addr != nullptr && GetModuleHandleExW (GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
                                                (LPCWSTR) addr, &mod)
        && GetModuleFileNameW (mod, modPath, MAX_PATH) > 0)
    {
        const wchar_t* base = modPath;
        for (const wchar_t* c = modPath; *c != 0; ++c) if (*c == L'\\' || *c == L'/') base = c + 1;
        for (; *base != 0 && p < cap - 24; ++base) text[p++] = (*base < 0x80 && *base >= 0x20) ? char (*base) : '?';
        p = appendStr (text, p, cap, "+0x");
        p = appendHex (text, p, cap, (unsigned long long) ((const char*) addr - (const char*) mod));
    }
    else
    {
        p = appendStr (text, p, cap, "unknown");
    }
    p = appendStr (text, p, cap, "\r\npid=");
    p = appendDec (text, p, cap, GetCurrentProcessId());
    p = appendStr (text, p, cap, " tid=");
    p = appendDec (text, p, cap, GetCurrentThreadId());
    p = appendStr (text, p, cap, "\r\n");

    wchar_t file[MAX_PATH + 64];
    int w = 0;
    for (const wchar_t* c = g_dir; *c != 0 && w < MAX_PATH; ++c) file[w++] = *c;
    if (w > 0 && file[w - 1] != L'\\') file[w++] = L'\\';
    const wchar_t* pre = L"native-crash-";
    for (const wchar_t* c = pre; *c != 0; ++c) file[w++] = *c;
    unsigned long v = GetCurrentProcessId();
    wchar_t num[12];
    int n = 0;
    do { num[n++] = wchar_t (L'0' + int (v % 10)); v /= 10; } while (v != 0);
    while (n > 0) file[w++] = num[--n];
    file[w++] = L'-';
    v = GetTickCount();
    do { num[n++] = wchar_t (L'0' + int (v % 10)); v /= 10; } while (v != 0);
    while (n > 0) file[w++] = num[--n];
    for (const wchar_t* c = L".txt"; *c != 0; ++c) file[w++] = *c;
    file[w] = 0;

    const HANDLE h = CreateFileW (file, GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h != INVALID_HANDLE_VALUE)
    {
        DWORD written = 0;
        WriteFile (h, text, DWORD (p), &written, nullptr);
        FlushFileBuffers (h);
        CloseHandle (h);
    }
    return EXCEPTION_EXECUTE_HANDLER; // end the process quietly (no Windows error dialog); the host sees the exception code as exit code
}

/** Installs the handler. `dir` must be an existing directory (the app creates it). Returns false if it is not usable. */
inline bool install (const wchar_t* dir)
{
    if (dir == nullptr || dir[0] == 0) return false;
    const DWORD attrs = GetFileAttributesW (dir);
    if (attrs == INVALID_FILE_ATTRIBUTES || (attrs & FILE_ATTRIBUTE_DIRECTORY) == 0) return false;
    int i = 0;
    for (; dir[i] != 0 && i < MAX_PATH; ++i) g_dir[i] = dir[i];
    g_dir[i] = 0;
    SetUnhandledExceptionFilter (filter);
    return true;
}
} // namespace mmcrash
#endif
