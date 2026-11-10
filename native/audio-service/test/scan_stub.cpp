// DAW-E2 test-only "plugins" (never shipped): a DLL named *.vst3 whose GetPluginFactory crashes (MM_STUB_CRASH) or
// never returns (MM_STUB_HANG). Used by test/native/pluginScanNative.test.ts against the real mm-plugin-scanner.exe.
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
#else
    return nullptr;
#endif
}
