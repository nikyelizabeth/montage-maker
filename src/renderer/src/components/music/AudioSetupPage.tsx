import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../styles.css'
import { AudioDeviceSetup } from './AudioDeviceSetup'

/**
 * Test host for Audio Device Setup (DAW-B2). Opened only by the main process (unpackaged build + MM_TEST_HOOKS=1 + isolated data +
 * MM_TEST_GALLERY=audio). The Music Studio itself is flag-gated and has no entry point yet; this page is how the dialog is reached.
 */
export function mountAudioSetup(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <main className="mu-gallery">
        <AudioDeviceSetup testHooks />
      </main>
    </StrictMode>
  )
}
