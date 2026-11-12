/**
 * FIX-DAW-ASIO2c row 1: the round-trip texts name the output that is actually open. The impulse plays on the open stereo pair,
 * so WASAPI and the first ASIO pair (start 0) say "output 1"; an ASIO pair starting at channel index N-1 says "output N".
 */
export function measureOutputLabel(outputChannelStart: number | undefined): string {
  const start = Number.isInteger(outputChannelStart) && (outputChannelStart ?? 0) > 0 ? (outputChannelStart as number) : 0
  return `output ${start + 1}`
}

/** InfoTip text next to "Measure round trip…". */
export function measureTipText(outputChannelStart: number | undefined): string {
  return `Connect ${measureOutputLabel(outputChannelStart)} to input 1 with a cable, turn monitoring off, then measure.`
}

/** The confirm shown before anything plays. */
export function measureConfirmText(outputChannelStart: number | undefined): string {
  const o = measureOutputLabel(outputChannelStart)
  return `Connect ${o} to input 1 with a cable and turn monitoring off. A short click plays on ${o}.`
}

/** The engine's no-loopback notice says "output 1"; name the open output instead. Other messages pass through unchanged. */
export function roundTripErrorText(message: string, outputChannelStart: number | undefined): string {
  return message.replace(/\bConnect output 1 to input 1\b/, `Connect ${measureOutputLabel(outputChannelStart)} to input 1`)
}
