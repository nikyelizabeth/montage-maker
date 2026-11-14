/**
 * TEST-windows-background-and-desktop2: moves this process's own test windows to another Windows virtual desktop with the
 * documented IVirtualDesktopManager::MoveWindowToDesktop (works only for windows of the calling process, so it runs here in
 * the main process). Desktop ids come from HKCU\...\Explorer\VirtualDesktops\VirtualDesktopIDs; desktops are never created.
 *
 * Test-only: called solely when `testDesktopPlacement` is true (unpackaged app + MM_TEST_HOOKS=1 + isolated data). koffi is a
 * devDependency loaded lazily, so packaged builds never contain or load it. Every failure returns null (caller stays background).
 */
import { createRequire } from 'node:module'
import { splitDesktopIds } from '../shared/testHooks'

const VD_KEY = 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VirtualDesktops'
// HKEY_CURRENT_USER is ((HKEY)(LONG)0x80000001): sign-extended on 64-bit.
const HKCU = 0xffffffff80000001n
const RRF_RT_REG_BINARY = 0x8
const CLSCTX_ALL = 0x17
const CLSID_VirtualDesktopManager = 'aa509086-5ca9-4c25-8f95-589d3c07b48a'
const IID_IVirtualDesktopManager = 'a5cd92ff-29be-454c-8d04-d82879fb3f1b'

/** GUID string -> 16 bytes in memory (registry) layout: Data1/2/3 little-endian, Data4 as written. */
export function guidBytes(guid: string): Buffer {
  const h = guid.replace(/[{}-]/g, '')
  const b = Buffer.alloc(16)
  b.writeUInt32LE(parseInt(h.slice(0, 8), 16), 0)
  b.writeUInt16LE(parseInt(h.slice(8, 12), 16), 4)
  b.writeUInt16LE(parseInt(h.slice(12, 16), 16), 6)
  Buffer.from(h.slice(16), 'hex').copy(b, 8)
  return b
}

type Api = {
  desktops: () => Buffer[]
  current: () => Buffer | null
  move: (hwnd: bigint, desktop: Buffer) => number
}

let api: Api | null | undefined

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): Api | null {
  if (api !== undefined) return api
  api = null
  if (process.platform !== 'win32') return null
  try {
    const name = 'koffi'
    const koffi: any = createRequire(__filename)(name)
    const advapi = koffi.load('advapi32.dll')
    const ole = koffi.load('ole32.dll')
    const user = koffi.load('user32.dll')
    const RegGetValueW = advapi.func('__stdcall', 'RegGetValueW', 'int32', ['uintptr_t', 'str16', 'str16', 'uint32', 'void *', 'void *', koffi.inout(koffi.pointer('uint32'))])
    const CoInitializeEx = ole.func('__stdcall', 'CoInitializeEx', 'int32', ['void *', 'uint32'])
    const CoCreateInstance = ole.func('__stdcall', 'CoCreateInstance', 'int32', ['void *', 'void *', 'uint32', 'void *', koffi.out(koffi.pointer('void *'))])
    const GetForegroundWindow = user.func('__stdcall', 'GetForegroundWindow', 'uintptr_t', [])
    const GetWindowDesktopId = koffi.proto('__stdcall', 'MmGetWindowDesktopId', 'int32', ['void *', 'uintptr_t', 'void *'])
    const MoveWindowToDesktop = koffi.proto('__stdcall', 'MmMoveWindowToDesktop', 'int32', ['void *', 'uintptr_t', 'void *'])

    const regBinary = (value: string): Buffer | null => {
      const size = [0]
      if (RegGetValueW(HKCU, VD_KEY, value, RRF_RT_REG_BINARY, null, null, size) !== 0 || !size[0]) return null
      const buf = Buffer.alloc(size[0])
      return RegGetValueW(HKCU, VD_KEY, value, RRF_RT_REG_BINARY, null, buf, size) === 0 ? buf.subarray(0, size[0]) : null
    }
    // Chromium already initialised COM on this thread; S_FALSE / RPC_E_CHANGED_MODE are both fine here.
    CoInitializeEx(null, 2)
    const out: any[] = [null]
    const hr = CoCreateInstance(guidBytes(CLSID_VirtualDesktopManager), null, CLSCTX_ALL, guidBytes(IID_IVirtualDesktopManager), out)
    if (hr !== 0 || !out[0]) return null
    const self = out[0]
    const vtbl = koffi.decode(self, 'void *')
    const method = (slot: number): any => koffi.decode(vtbl, slot * koffi.sizeof('void *'), 'void *')
    api = {
      desktops: () => {
        const raw = regBinary('VirtualDesktopIDs')
        return raw ? splitDesktopIds(raw).map((hex) => Buffer.from(hex, 'hex')) : []
      },
      current: () => {
        // The desktop the owner is looking at: the foreground window's desktop, else the registry's CurrentVirtualDesktop.
        const fg = BigInt(GetForegroundWindow())
        if (fg) {
          const id = Buffer.alloc(16)
          if (koffi.call(method(4), GetWindowDesktopId, self, fg, id) === 0 && id.some((b) => b !== 0)) return id
        }
        return regBinary('CurrentVirtualDesktop')
      },
      move: (hwnd, desktop) => koffi.call(method(5), MoveWindowToDesktop, self, hwnd, desktop) as number
    }
  } catch {
    api = null
  }
  return api
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Desktop count + the owner's current desktop index (null if unknown), or null when the API is unavailable. */
export function desktopState(): { ids: Buffer[]; current: number | null } | null {
  const a = load()
  if (!a) return null
  const ids = a.desktops()
  const cur = a.current()
  const current = cur ? ids.findIndex((d) => d.equals(cur)) : -1
  return { ids, current: current >= 0 ? current : null }
}

/** Moves one own-process window (HWND buffer from getNativeWindowHandle) to desktop `id`. Returns the HRESULT (0 = moved). */
export function moveToDesktop(hwndBuf: Buffer, id: Buffer): number {
  const a = load()
  if (!a) return -1
  const hwnd = hwndBuf.length >= 8 ? hwndBuf.readBigUInt64LE(0) : BigInt(hwndBuf.readUInt32LE(0))
  try {
    return a.move(hwnd, id)
  } catch {
    return -1
  }
}
