/**
 * Live setup connection-test orchestration (LV-1 / BC-setup-wizard). Main process; Electron-free.
 *
 * Contacts ONLY the user-typed rtmp(s) destination (or a CI loopback the harness typed). Never fills a
 * platform URL. Does NOT call Go Live / LiveNetworkSink — a successful test never puts the studio on air.
 * Upload capacity may be clearly labelled `simulated` (CI / unit) or measured via a short TCP probe RTT
 * plus optional simulated upload fixtures. Real platform streaming evidence still needs OWNER-PRESENT.
 */
import { connect as netConnect, type Socket } from 'node:net'
import { connect as tlsConnect, type TLSSocket } from 'node:tls'
import { validateIngestUrl } from '../shared/live/broadcastProfile'
import {
  SIMULATED_CAPACITY,
  capacityTierFromHardware,
  combineCapacityTiers,
  recommendSetup,
  uploadTierFromKbps,
  type CapacitySample,
  type CapacitySource,
  type CapacityTier,
  type SetupRecommendation
} from '../shared/live/setupRecommend'
import type { HardwareInfo } from '../shared/perf'

export interface SetupTestRequest {
  /** User-typed rtmp(s) URL — required unless mode is simulate-only capacity. */
  serverUrl?: string
  /** When true, skip the network probe and use labelled simulated upload fixtures. */
  simulate?: boolean
  /** Which simulated fixture to use when simulate is true (default mid). */
  simulateTier?: CapacityTier
  /** Optional hardware snapshot from hardware.ts; omitted → mid software defaults. */
  hardware?: Pick<HardwareInfo, 'logicalCores' | 'totalRamBytes' | 'tests'> | null
  /** Injected clock / connect for tests. */
  connectMs?: (host: string, port: number, tls: boolean, timeoutMs: number) => Promise<{ ok: boolean; rttMs: number; error?: string }>
}

export interface SetupTestResult {
  ok: boolean
  error?: string
  /** True only when a TCP/TLS probe to the typed host ran. */
  reached: boolean
  rttMs: number | null
  sample: CapacitySample
  recommendation: SetupRecommendation
  /** Always false: this path never starts Go Live. */
  wentLive: false
}

const DEFAULT_RTMP_PORT = 1935
const DEFAULT_RTMPS_PORT = 443

/** Parse host/port/tls from a validated ingest URL. */
export function ingestEndpoint(serverUrl: string): { host: string; port: number; tls: boolean } | { error: string } {
  const bad = validateIngestUrl(serverUrl)
  if (bad) return { error: bad }
  let u: URL
  try { u = new URL(serverUrl.trim()) } catch { return { error: 'That is not a valid server address.' } }
  const tls = u.protocol === 'rtmps:'
  const port = u.port ? Number(u.port) : (tls ? DEFAULT_RTMPS_PORT : DEFAULT_RTMP_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: 'The server address has an invalid port.' }
  return { host: u.hostname, port, tls }
}

function defaultConnect(host: string, port: number, tls: boolean, timeoutMs: number): Promise<{ ok: boolean; rttMs: number; error?: string }> {
  const t0 = Date.now()
  return new Promise((resolve) => {
    let settled = false
    const done = (ok: boolean, error?: string): void => {
      if (settled) return
      settled = true
      try { sock.destroy() } catch { /* ignore */ }
      resolve({ ok, rttMs: Date.now() - t0, error })
    }
    const onErr = (err: Error): void => done(false, err.message || 'Could not reach the server.')
    const sock: Socket | TLSSocket = tls
      ? tlsConnect({ host, port, servername: host, rejectUnauthorized: true }, () => done(true))
      : netConnect({ host, port }, () => done(true))
    sock.setTimeout(timeoutMs, () => done(false, 'Timed out reaching the server.'))
    sock.on('error', onErr)
  })
}

/**
 * Run a user-initiated connection / capacity test. Never starts a broadcast.
 * `userInitiated` must be true (enforced by the IPC layer).
 */
export async function runLiveSetupTest(req: SetupTestRequest): Promise<SetupTestResult> {
  const hwTier = req.hardware
    ? capacityTierFromHardware(req.hardware)
    : 'mid'
  const hwHint: CapacitySample['encoderHint'] = req.hardware?.tests?.some((t) => t.role === 'encode' && t.ok)
    ? 'hardware'
    : 'software'

  if (req.simulate === true) {
    const tier = req.simulateTier && SIMULATED_CAPACITY[req.simulateTier] ? req.simulateTier : 'mid'
    const base = SIMULATED_CAPACITY[tier]
    const sample: CapacitySample = {
      ...base,
      tier: combineCapacityTiers(base.tier, hwTier),
      source: 'simulated',
      encoderHint: hwHint
    }
    // Re-tier if hardware is weaker than the fixture upload tier.
    sample.tier = combineCapacityTiers(uploadTierFromKbps(sample.uploadKbps), hwTier)
    return {
      ok: true,
      reached: false,
      rttMs: null,
      sample,
      recommendation: recommendSetup(sample),
      wentLive: false
    }
  }

  const url = typeof req.serverUrl === 'string' ? req.serverUrl.trim() : ''
  if (!url) {
    return {
      ok: false,
      error: 'Type the server address to test (rtmp:// or rtmps://).',
      reached: false,
      rttMs: null,
      sample: { tier: hwTier, uploadKbps: null, source: 'measured', encoderHint: hwHint },
      recommendation: recommendSetup({ tier: hwTier, uploadKbps: null, source: 'measured', encoderHint: hwHint }),
      wentLive: false
    }
  }
  const ep = ingestEndpoint(url)
  if ('error' in ep) {
    return {
      ok: false,
      error: ep.error,
      reached: false,
      rttMs: null,
      sample: { tier: hwTier, uploadKbps: null, source: 'measured', encoderHint: hwHint },
      recommendation: recommendSetup({ tier: hwTier, uploadKbps: null, source: 'measured', encoderHint: hwHint }),
      wentLive: false
    }
  }

  const connect = req.connectMs ?? defaultConnect
  const probe = await connect(ep.host, ep.port, ep.tls, 5_000)
  // Without a full RTMP publish (that would look like Go Live), upload stays unknown on a reachability-only probe.
  // Callers that need labelled numbers in CI use simulate:true. Measured path reports reachability + hardware tier.
  const source: CapacitySource = 'measured'
  const sample: CapacitySample = {
    tier: hwTier,
    uploadKbps: null,
    source,
    logicalCores: req.hardware?.logicalCores,
    encoderHint: hwHint
  }
  return {
    ok: probe.ok,
    error: probe.ok ? undefined : (probe.error ?? 'Could not reach the server.'),
    reached: probe.ok,
    rttMs: probe.ok ? probe.rttMs : null,
    sample,
    recommendation: recommendSetup(sample),
    wentLive: false
  }
}
