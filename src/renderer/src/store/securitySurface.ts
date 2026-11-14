/** Tells main whether the Security settings are showing, so the window can be hidden from screen capture (SEC-hardening-c cp2). */
export function reportSecuritySurface(open: boolean): void {
  // Optional calls: older shells and component tests stub (or remove) window.api.security.
  try {
    void (window.api as { security?: { captureSurface?: (open: boolean) => Promise<void> } }).security?.captureSurface?.(open)
  } catch {
    /* reporting is best effort */
  }
}
