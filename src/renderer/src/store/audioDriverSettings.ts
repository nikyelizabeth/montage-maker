/**
 * DAW-ASIO2 (docs/spec/2026-11-09-asio-integration.md §7): opens the open ASIO driver's own settings window through main.
 * Model layer, so the Audio Device Setup view does not call IPC directly. Main refuses it while a take is open or when the
 * open device is not ASIO; the reply carries the re-read device state.
 */
export const openAsioDriverSettings = (): Promise<unknown> => window.api.audio.controlPanel()

/** DAW-ASIO2c §5: "Measure round trip…" (main refuses it during a take; the reply carries the stored measurement). */
export const measureRoundTrip = (): Promise<unknown> => window.api.audio.measureRoundTrip()
