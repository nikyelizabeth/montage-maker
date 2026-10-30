import { app } from 'electron'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { LockMode, SecurityOptions, SecurityState, UnlockResult } from '../shared/types'

interface SecurityFile extends SecurityOptions {
  mode: LockMode
  salt: string
  hash: string
}

const MAX_FREE_ATTEMPTS = 5
const BASE_LOCKOUT_MS = 30_000

const file = (): string => path.join(app.getPath('userData'), 'security.json')

let data: SecurityFile = { mode: 'off', salt: '', hash: '', lockOnMinimize: false, idleMinutes: 0 }
let locked = false
let failures = 0
let blockedUntil = 0
let lastActivity = Date.now()
let listener: ((s: SecurityState) => void) | null = null

const hashSecret = (secret: string, salt: string): string => scryptSync(secret, salt, 32).toString('hex')

function matches(secret: string): boolean {
  if (data.mode === 'off') return true
  const a = Buffer.from(hashSecret(secret, data.salt), 'hex')
  const b = Buffer.from(data.hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

async function persist(): Promise<void> {
  await writeFile(file(), JSON.stringify(data, null, 2), 'utf8')
}

function emit(): void {
  listener?.(getSecurityState())
}

export function initSecurity(onChange: (s: SecurityState) => void): void {
  listener = onChange
  try {
    data = { ...data, ...JSON.parse(readFileSync(file(), 'utf8')) }
  } catch {
    // No lock configured yet.
  }
  locked = data.mode !== 'off'
  setInterval(() => {
    if (!locked && data.mode !== 'off' && data.idleMinutes > 0 && Date.now() - lastActivity > data.idleMinutes * 60_000) {
      lock()
    }
  }, 5_000)
}

export function getSecurityState(): SecurityState {
  return { mode: data.mode, lockOnMinimize: data.lockOnMinimize, idleMinutes: data.idleMinutes, locked }
}

export const isLocked = (): boolean => locked

export function lock(): void {
  if (data.mode === 'off' || locked) return
  locked = true
  emit()
}

export function noteActivity(): void {
  lastActivity = Date.now()
}

export function unlock(secret: string): UnlockResult {
  const now = Date.now()
  if (now < blockedUntil) return { ok: false, retryIn: Math.ceil((blockedUntil - now) / 1000) }
  if (matches(secret)) {
    failures = 0
    locked = false
    lastActivity = now
    emit()
    return { ok: true }
  }
  failures++
  if (failures >= MAX_FREE_ATTEMPTS) {
    blockedUntil = now + BASE_LOCKOUT_MS * 2 ** (failures - MAX_FREE_ATTEMPTS)
    return { ok: false, retryIn: Math.ceil((blockedUntil - now) / 1000) }
  }
  return { ok: false, attemptsLeft: MAX_FREE_ATTEMPTS - failures }
}

export async function setSecret(current: string, mode: LockMode, secret: string): Promise<{ ok: boolean; error?: string }> {
  if (locked) return { ok: false, error: 'Unlock the app first.' }
  if (data.mode !== 'off' && !matches(current)) return { ok: false, error: 'Current PIN or password is wrong.' }
  if (mode === 'pin' && !/^\d{4}$/.test(secret)) return { ok: false, error: 'PIN must be exactly 4 digits.' }
  if (mode === 'password' && secret.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' }

  if (mode === 'off') {
    data = { ...data, mode: 'off', salt: '', hash: '' }
  } else {
    const salt = randomBytes(16).toString('hex')
    data = { ...data, mode, salt, hash: hashSecret(secret, salt) }
  }
  await persist()
  emit()
  return { ok: true }
}

export async function setOptions(opts: SecurityOptions): Promise<void> {
  if (locked) return
  data = { ...data, lockOnMinimize: !!opts.lockOnMinimize, idleMinutes: Math.max(0, Number(opts.idleMinutes) || 0) }
  await persist()
  emit()
}

export const lockOnMinimizeEnabled = (): boolean => data.lockOnMinimize
