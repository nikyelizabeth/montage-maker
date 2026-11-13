/**
 * DAW-G1 cp3: per-profile control-surface device setup (pure, no I/O; storage injected like midiControlStore).
 * A device = protocol (MCU/HUI) + one MIDI input + one MIDI output. Several devices are allowed (extenders): each extender
 * continues after the previous device's strips, so a device's bank offset is 8 x its position in the list.
 * A MIDI input used by a surface is refused while MIDI-learn bindings exist (E8b table is global to all selected inputs), and
 * MIDI-learn is refused for the user while a surface owns an input; the caller shows the returned message.
 */
import type { MidiControlMap } from '../midiControlMap'
import type { SurfaceProtocol } from './mapping'

export interface SurfaceDevice { id: string; name: string; protocol: SurfaceProtocol; inputId: string; outputId: string; extender: boolean }
export interface SurfaceDeviceConfig { devices: SurfaceDevice[] }

export const SURFACE_DEVICE_CAPS = { devices: 4, idLength: 64, nameLength: 80, deviceIdLength: 256 } as const
export const SURFACE_CONFIG_DROPPED_NOTICE = 'The saved control surface setup was damaged and has been cleared. Set up your surface again.'
const CONTROL_CHARS = /[\x00-\x1f\x7f]/
const MAX_STORED_JSON = 65_536

export const emptySurfaceConfig = (): SurfaceDeviceConfig => ({ devices: [] })

const okText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && !CONTROL_CHARS.test(v)

export function isValidSurfaceDevice(v: unknown): v is SurfaceDevice {
  if (!v || typeof v !== 'object') return false
  const d = v as SurfaceDevice
  return okText(d.id, SURFACE_DEVICE_CAPS.idLength) && okText(d.name, SURFACE_DEVICE_CAPS.nameLength)
    && (d.protocol === 'mcu' || d.protocol === 'hui') && okText(d.inputId, SURFACE_DEVICE_CAPS.deviceIdLength)
    && okText(d.outputId, SURFACE_DEVICE_CAPS.deviceIdLength) && typeof d.extender === 'boolean'
}

export type SurfaceAddResult = { status: 'added'; config: SurfaceDeviceConfig; device: SurfaceDevice } | { status: 'refused'; reason: string }

/** Adds a device. Refuses: invalid data, a full list, a duplicate id, an input or output already used by another surface, or an input that carries MIDI-learn bindings. Never mutates `config`. */
export function addSurfaceDevice(config: SurfaceDeviceConfig, device: SurfaceDevice, midiLearn: { map: MidiControlMap; inputs: readonly string[] }): SurfaceAddResult {
  if (!isValidSurfaceDevice(device)) return { status: 'refused', reason: 'That control surface setup is not valid.' }
  if (config.devices.length >= SURFACE_DEVICE_CAPS.devices) return { status: 'refused', reason: 'No more control surfaces can be added.' }
  if (config.devices.some(d => d.id === device.id)) return { status: 'refused', reason: 'That control surface already exists.' }
  if (config.devices.some(d => d.inputId === device.inputId)) return { status: 'refused', reason: 'That MIDI input is already used by another control surface.' }
  if (config.devices.some(d => d.outputId === device.outputId)) return { status: 'refused', reason: 'That MIDI output is already used by another control surface.' }
  if (!device.extender && config.devices.some(d => !d.extender)) return { status: 'refused', reason: 'There is already a main control surface. Add this one as an extender.' }
  if (midiLearn.map.bindings.length > 0 && midiLearn.inputs.includes(device.inputId)) {
    return { status: 'refused', reason: 'That MIDI input has controller mappings. Clear the mappings or choose another input first.' }
  }
  const stored: SurfaceDevice = { id: device.id, name: device.name, protocol: device.protocol, inputId: device.inputId, outputId: device.outputId, extender: device.extender }
  return { status: 'added', config: { devices: [...config.devices, stored] }, device: stored }
}

export function removeSurfaceDevice(config: SurfaceDeviceConfig, id: string): SurfaceDeviceConfig {
  return { devices: config.devices.filter(d => d.id !== id) }
}

/** Learn mode must not start on an input a surface owns (the surface would eat the learn packet and the mapper the surface's). */
export function midiLearnConflict(config: SurfaceDeviceConfig, midiInputs: readonly string[]): string | null {
  return config.devices.some(d => midiInputs.includes(d.inputId))
    ? 'A control surface is using one of the selected MIDI inputs. Remove the surface or deselect that input to map controls.'
    : null
}

/** Main device first, then extenders in order; the strip offset of device i is 8 x i. */
export function surfaceStripOffset(config: SurfaceDeviceConfig, id: string): number | null {
  const i = config.devices.findIndex(d => d.id === id)
  return i < 0 ? null : i * 8
}

/** Stored data is validated whole: any invalid or duplicate entry drops the whole config (never partially applied). */
export function validateSurfaceConfig(raw: unknown): SurfaceDeviceConfig | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as SurfaceDeviceConfig).devices)) return null
  const list = (raw as SurfaceDeviceConfig).devices
  if (list.length > SURFACE_DEVICE_CAPS.devices) return null
  let cfg = emptySurfaceConfig()
  for (const item of list) {
    const r = addSurfaceDevice(cfg, item as SurfaceDevice, { map: { bindings: [] }, inputs: [] })
    if (r.status !== 'added') return null
    cfg = r.config
  }
  return cfg
}

export interface SurfaceConfigStorage { read(): Promise<unknown | null>; write(value: SurfaceDeviceConfig): Promise<void> }

export async function loadSurfaceConfig(storage: SurfaceConfigStorage): Promise<{ config: SurfaceDeviceConfig; notice?: string }> {
  let raw: unknown
  try { raw = await storage.read() } catch { return { config: emptySurfaceConfig(), notice: SURFACE_CONFIG_DROPPED_NOTICE } }
  if (raw == null) return { config: emptySurfaceConfig() }
  let size = Infinity
  try { size = JSON.stringify(raw).length } catch { /* cyclic */ }
  const cfg = size <= MAX_STORED_JSON ? validateSurfaceConfig(raw) : null
  return cfg ? { config: cfg } : { config: emptySurfaceConfig(), notice: SURFACE_CONFIG_DROPPED_NOTICE }
}

export async function saveSurfaceConfig(storage: SurfaceConfigStorage, config: SurfaceDeviceConfig): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = validateSurfaceConfig(config)
  if (!clean) return { ok: false, error: 'The control surface setup is not valid.' }
  await storage.write(clean)
  return { ok: true }
}
