import assert from 'node:assert/strict'
import test from 'node:test'
import { clampExclusiveBuffers, parseDeviceList } from '../src/main/audioDevices'

const sizes = [132, 256, 512, 1024, 1152, 1280, 2048]
const raw = (backend: string, name: string): unknown => ({ backend, outputs: [{ id: name, name, bufferSizes: sizes }], inputs: [] })

test('HW-SCARLETT-2e cp2: exclusive buffers below the Focusrite measured minimum (1152) are not offered', () => {
  const l = parseDeviceList(raw('wasapi-exclusive', 'Speakers (Focusrite Usb Audio)'))
  assert.deepEqual(l?.outputs[0]?.bufferSizes, [1152, 1280, 2048])
})

test('clamp applies to exclusive only; shared and unknown devices keep the full list', () => {
  assert.deepEqual(parseDeviceList(raw('wasapi-shared', 'Speakers (Focusrite Usb Audio)'))?.outputs[0]?.bufferSizes, sizes)
  assert.deepEqual(parseDeviceList(raw('wasapi-exclusive', 'Speakers (Realtek)'))?.outputs[0]?.bufferSizes, sizes)
})

test('clamp never empties the list', () => {
  assert.deepEqual(clampExclusiveBuffers('wasapi-exclusive', 'Focusrite Usb Audio', [132, 512]), [132, 512])
})
