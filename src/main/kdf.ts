import { argon2id } from 'hash-wasm'
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { secretBytesOf, wipeSecret, type SecretInput } from '../shared/secretBytes'

/**
 * Password-to-key derivation for the app lock. New records use Argon2id (hash-wasm, a WebAssembly build of the reference
 * implementation; Electron's Node has no crypto.argon2); records written before D10 have no `kdf` field and are scrypt (N=2^15, r=8, p=1). Parameters read from
 * a file are validated before any memory is allocated.
 */
export interface Argon2Spec {
  alg: 'argon2id'
  v: 19
  /** Memory in KiB. */
  m: number
  /** Passes. */
  t: number
  /** Lanes. */
  p: number
}

/** 64 MiB, 3 passes, 1 lane: RFC 9106's second recommended memory class; about 0.15 s here. */
export const ARGON2_DEFAULT: Argon2Spec = { alg: 'argon2id', v: 19, m: 65536, t: 3, p: 1 }

export const LEGACY_SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

const MAX_M = 262144
/** Upper bound on m*t*p so a crafted record cannot hang the main process (default is 196,608). */
const MAX_WORK = 1_048_576

export function isAcceptedArgon2(s: unknown): s is Argon2Spec {
  const k = s as Partial<Argon2Spec> | null
  if (!k || typeof k !== 'object' || k.alg !== 'argon2id' || k.v !== 19) return false
  const { m, t, p } = k
  return (
    Number.isInteger(m) && Number.isInteger(t) && Number.isInteger(p) &&
    p! >= 1 && p! <= 4 && t! >= 1 && t! <= 10 && m! >= 8 * p! && m! <= MAX_M && m! * t! * p! <= MAX_WORK
  )
}

const queue = { tail: Promise.resolve() as Promise<unknown> }

/** Argon2id derivations run one at a time: concurrent attempts never allocate several large blocks at once. */
export function deriveArgon2(secret: SecretInput, salt: Buffer, spec: Argon2Spec, context = Buffer.alloc(0)): Promise<Buffer> {
  if (!isAcceptedArgon2(spec)) return Promise.reject(new Error('Unsupported key derivation settings in this file.'))
  // Text is encoded here (NFKC + UTF-8) into an array this call owns and wipes; byte secrets stay the caller's to wipe.
  const own = typeof secret === 'string'
  const bytes = secretBytesOf(secret)
  const run = (): Promise<Buffer> =>
    argon2id({
      password: bytes,
      salt,
      secret: context.length ? context : undefined,
      parallelism: spec.p,
      iterations: spec.t,
      memorySize: spec.m,
      hashLength: 32,
      outputType: 'binary'
    }).then((k) => Buffer.from(k))
  const next = queue.tail.then(run, run).finally(() => {
    if (own) wipeSecret(bytes)
  })
  queue.tail = next.catch(() => {})
  return next
}

export function deriveScrypt(secret: SecretInput, salt: Buffer): Promise<Buffer> {
  const own = typeof secret === 'string'
  const bytes = secretBytesOf(secret)
  return new Promise<Buffer>((resolve, reject) =>
    scryptCb(bytes, salt, 32, LEGACY_SCRYPT, (err, key) => {
      if (own) wipeSecret(bytes)
      return err ? reject(err) : resolve(key)
    })
  )
}

/** A stored check value for a secret that opens nothing (decoy credentials): Argon2id hash with its own salt. */
export interface Verifier {
  kdf: Argon2Spec
  salt: string
  hash: string
}

export async function makeVerifier(secret: SecretInput, purpose: string, spec: Argon2Spec = ARGON2_DEFAULT): Promise<Verifier> {
  const salt = randomBytes(16)
  const key = await deriveArgon2(secret, salt, spec, Buffer.from(`mm:verifier:${purpose}`))
  const hash = createHmac('sha256', key).update(`mm:verifier:${purpose}`).digest()
  key.fill(0)
  return { kdf: { ...spec }, salt: salt.toString('base64'), hash: hash.toString('base64') }
}

export async function checkVerifier(secret: SecretInput, purpose: string, v: Verifier | undefined | null): Promise<boolean> {
  if (!v || !isAcceptedArgon2(v.kdf)) return false
  try {
    const key = await deriveArgon2(secret, Buffer.from(v.salt, 'base64'), v.kdf, Buffer.from(`mm:verifier:${purpose}`))
    const hash = createHmac('sha256', key).update(`mm:verifier:${purpose}`).digest()
    key.fill(0)
    const want = Buffer.from(v.hash, 'base64')
    return want.length === hash.length && timingSafeEqual(want, hash)
  } catch {
    return false
  }
}
