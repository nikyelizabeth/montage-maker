import { readFileSync } from 'node:fs'

/** Read a source/doc file as text with CRLF normalised to LF, so tests pass in a Windows checkout with autocrlf. */
export function readSource(p: string | URL): string {
  return readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
}
