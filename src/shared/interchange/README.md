# shared/interchange

Neutral timeline types and licence-clean import parsers for OTIO, CMX 3600 EDL, FCP 7 XML (xmeml) and FCPXML.

## Contract
- Pure: no Electron, no network, no Node filesystem. Callers pass text and optional path checks.
- Untrusted input: XML refuses DOCTYPE with SYSTEM/PUBLIC/internal subset; size/depth/element limits; only `file:` media URLs; no entity expansion.
- Protected media never appears in interchange files (writers omit paths); importers never invent `mmlib:` paths.
- AAF/OMF stay out (licence-gated).

## Public surface
`types.ts`, `safeXml.ts`, `paths.ts`, `parseOtio.ts`, `parseEdl.ts`, `parseFcp7.ts`, `parseFcpx.ts`, `apply.ts`, `index.ts`.
