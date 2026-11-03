// Crypto for encrypted shared Library folders (P12). Design: docs/spec/2026-11-02-profiles-plan.md 5.3 / 5.6 / 13b.
// Per profile an X25519 key pair; the private key is stored sealed under a subkey of the profile's app-lock key.
// Per item a random 256-bit folder key per generation; each generation's key is wrapped to every holder's public key.
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  scryptSync
} from 'node:crypto'
import { decryptBuffer, encryptBuffer, subKey } from './crypto'
import { decryptChunked, encryptChunked } from './chunked'

const WRAP_VERSION = Buffer.from('mm-share-wrap-v1')
const X25519_PUB_DER = Buffer.from('302a300506032b656e032100', 'hex')
const X25519_PRIV_DER = Buffer.from('302e020100300506032b656e04220420', 'hex')

export interface ShareKeyPair {
  publicKey: Buffer
  privateKey: Buffer
}

export function generateShareKeyPair(): ShareKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync('x25519')
  return {
    publicKey: Buffer.from(publicKey.export({ type: 'spki', format: 'der' })).subarray(X25519_PUB_DER.length),
    privateKey: Buffer.from(privateKey.export({ type: 'pkcs8', format: 'der' })).subarray(X25519_PRIV_DER.length)
  }
}

const pubObj = (raw: Buffer): ReturnType<typeof createPublicKey> =>
  createPublicKey({ key: Buffer.concat([X25519_PUB_DER, raw]), format: 'der', type: 'spki' })
const privObj = (raw: Buffer): ReturnType<typeof createPrivateKey> =>
  createPrivateKey({ key: Buffer.concat([X25519_PRIV_DER, raw]), format: 'der', type: 'pkcs8' })

/** The public key belonging to a private key (checks a stored key file against the registered one). */
export function publicOf(privateKey: Buffer): Buffer {
  const p = Buffer.from(createPublicKey(privObj(privateKey)).export({ type: 'spki', format: 'der' }))
  return p.subarray(X25519_PUB_DER.length)
}

// ---- private key at rest: sealed under a purpose subkey of the profile's app-lock data key ----

export const sealPrivateKey = (lockKey: Buffer, privateKey: Buffer): Buffer => {
  const k = subKey(lockKey, 'share-x25519')
  try {
    return encryptBuffer(k, privateKey)
  } finally {
    k.fill(0)
  }
}

export function openPrivateKey(lockKey: Buffer, sealed: Buffer): Buffer | null {
  const k = subKey(lockKey, 'share-x25519')
  try {
    const out = decryptBuffer(k, sealed)
    return out.length === 32 ? out : null
  } catch {
    return null
  } finally {
    k.fill(0)
  }
}

// ---- folder-key wraps ----

export interface WrapContext {
  itemId: string
  ownerId: string
  memberId: string
  gen: number
}

const aad = (c: WrapContext, ephemeral: Buffer): Buffer =>
  Buffer.concat([WRAP_VERSION, Buffer.from(`|${c.itemId}|${c.ownerId}|${c.memberId}|${c.gen}|`), ephemeral])

function wrapKeyFor(shared: Buffer, c: WrapContext): Buffer {
  return Buffer.from(
    hkdfSync('sha256', shared, Buffer.from(c.itemId), Buffer.concat([WRAP_VERSION, Buffer.from(`|${c.ownerId}|${c.memberId}|${c.gen}`)]), 32)
  )
}

/** Wraps a 32-byte folder key to a member's public key. Output: ephemeral public (32) | iv (12) | ciphertext (32) | tag (16). */
export function wrapFolderKey(folderKey: Buffer, c: WrapContext, memberPublic: Buffer): Buffer {
  if (folderKey.length !== 32 || memberPublic.length !== 32) throw new Error('Bad key size.')
  const eph = generateShareKeyPair()
  const shared = diffieHellman({ privateKey: privObj(eph.privateKey), publicKey: pubObj(memberPublic) })
  const key = wrapKeyFor(shared, c)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(aad(c, eph.publicKey))
  const body = Buffer.concat([cipher.update(folderKey), cipher.final()])
  key.fill(0)
  shared.fill(0)
  eph.privateKey.fill(0)
  return Buffer.concat([eph.publicKey, iv, body, cipher.getAuthTag()])
}

/** Null when the wrap is not for this member/item/generation or was changed. */
export function unwrapFolderKey(wrap: Buffer, c: WrapContext, memberPrivate: Buffer): Buffer | null {
  if (wrap.length !== 32 + 12 + 32 + 16) return null
  try {
    const eph = wrap.subarray(0, 32)
    const shared = diffieHellman({ privateKey: privObj(memberPrivate), publicKey: pubObj(eph) })
    const key = wrapKeyFor(shared, c)
    const d = createDecipheriv('aes-256-gcm', key, wrap.subarray(32, 44))
    d.setAAD(aad(c, eph))
    d.setAuthTag(wrap.subarray(76))
    const out = Buffer.concat([d.update(wrap.subarray(44, 76)), d.final()])
    key.fill(0)
    shared.fill(0)
    return out
  } catch {
    return null
  }
}

export const newFolderKey = (): Buffer => randomBytes(32)

// ---- shared files: name and bytes together, chunked AES-GCM; the header's domain carries item id and generation ----

const domainOf = (itemId: string, gen: number): Buffer => {
  const d = Buffer.alloc(16)
  Buffer.from(itemId, 'hex').copy(d, 0)
  d.writeUInt32BE(gen, 8)
  return d
}

export function sealSharedFile(folderKey: Buffer, itemId: string, gen: number, name: string, data: Buffer): Buffer {
  const nm = Buffer.from(name, 'utf8')
  const head = Buffer.alloc(4)
  head.writeUInt32BE(nm.length, 0)
  return encryptChunked(folderKey, domainOf(itemId, gen), Buffer.concat([head, nm, data]))
}

/** The generation a sealed file claims (from the authenticated header); null when it is not a shared file of this item. */
export function sharedFileGen(buf: Buffer, itemId: string): number | null {
  if (buf.length < 48 || buf.subarray(0, 6).toString() !== 'MMENC2') return null
  const d = buf.subarray(8, 24)
  if (!d.subarray(0, 8).equals(Buffer.from(itemId, 'hex')) || !d.subarray(12).equals(Buffer.alloc(4))) return null
  return d.readUInt32BE(8)
}

export function openSharedFile(folderKey: Buffer, sealed: Buffer): { name: string; data: Buffer } {
  const plain = decryptChunked(folderKey, sealed)
  const n = plain.length >= 4 ? plain.readUInt32BE(0) : -1
  if (n < 0 || n > 1024 || 4 + n > plain.length) throw new Error('The shared file is damaged.')
  return { name: plain.subarray(4, 4 + n).toString('utf8'), data: plain.subarray(4 + n) }
}

// ---- export bundle: the explicit way to move files between profiles (never reads another profile's folder) ----

const BUNDLE_MAGIC = Buffer.from('MMSB1')
export const BUNDLE_MIN_PASSPHRASE = 8

export interface BundleFile {
  name: string
  data: Buffer
}

export function makeBundle(files: BundleFile[], passphrase: string): Buffer {
  if (passphrase.length < BUNDLE_MIN_PASSPHRASE) throw new Error(`Use a passphrase of at least ${BUNDLE_MIN_PASSPHRASE} characters.`)
  const salt = randomBytes(16)
  const key = scryptSync(passphrase, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 })
  const names = files.map((f) => Buffer.from(f.name, 'utf8'))
  const parts: Buffer[] = []
  files.forEach((f, i) => {
    const h = Buffer.alloc(8)
    h.writeUInt32BE(names[i].length, 0)
    h.writeUInt32BE(f.data.length, 4)
    parts.push(h, names[i], f.data)
  })
  const count = Buffer.alloc(4)
  count.writeUInt32BE(files.length, 0)
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, iv)
  c.setAAD(BUNDLE_MAGIC)
  const body = Buffer.concat([c.update(Buffer.concat([count, ...parts])), c.final()])
  key.fill(0)
  return Buffer.concat([BUNDLE_MAGIC, salt, iv, c.getAuthTag(), body])
}

export function openBundle(buf: Buffer, passphrase: string): BundleFile[] | null {
  if (buf.length < BUNDLE_MAGIC.length + 44 || !buf.subarray(0, 5).equals(BUNDLE_MAGIC)) return null
  try {
    const key = scryptSync(passphrase, buf.subarray(5, 21), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 })
    const d = createDecipheriv('aes-256-gcm', key, buf.subarray(21, 33))
    d.setAAD(BUNDLE_MAGIC)
    d.setAuthTag(buf.subarray(33, 49))
    const plain = Buffer.concat([d.update(buf.subarray(49)), d.final()])
    key.fill(0)
    const count = plain.readUInt32BE(0)
    if (count > 1000) return null
    const out: BundleFile[] = []
    let at = 4
    for (let i = 0; i < count; i++) {
      const nl = plain.readUInt32BE(at)
      const dl = plain.readUInt32BE(at + 4)
      at += 8
      if (nl > 1024 || at + nl + dl > plain.length) return null
      out.push({ name: plain.subarray(at, at + nl).toString('utf8'), data: plain.subarray(at + nl, at + nl + dl) })
      at += nl + dl
    }
    return out
  } catch {
    return null
  }
}
