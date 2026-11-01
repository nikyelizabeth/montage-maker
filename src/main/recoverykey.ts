import { randomInt } from 'node:crypto'

const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const RECOVERY_LENGTH = 28

/** 28 Crockford base32 characters (140 bits), grouped XXXX-XXXX-... */
export function generateRecoveryKey(): string {
  const chars = Array.from({ length: RECOVERY_LENGTH }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)])
  return chars.join('').match(/.{4}/g)!.join('-')
}

/** Accepts the key with or without dashes, any case, and common look-alike characters. */
export function normalizeRecoveryKey(input: string): string | null {
  const raw = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V')
  if (raw.length !== RECOVERY_LENGTH) return null
  return raw.match(/.{4}/g)!.join('-')
}
