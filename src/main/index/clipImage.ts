// Image pre-processing for CLIP (AI plan E1), done in the main process so the index worker only ever sees numbers.
// Same recipe as the model's preprocessor_config.json: shortest side to 224 (bicubic), centre crop, RGB, /255,
// per-channel mean/std, channel-first (the pure normalisation is in clipTensor.ts).
import sharp from 'sharp'
import { CLIP_SIZE, normaliseRgb } from './clipTensor'

export { CLIP_MEAN, CLIP_SIZE, CLIP_STD, normaliseRgb } from './clipTensor'

/** Decodes encoded image bytes (any format sharp reads) into a normalised 3x224x224 tensor. */
export async function preprocessImage(bytes: Uint8Array): Promise<Float32Array> {
  const raw = await sharp(bytes, { failOn: 'none', limitInputPixels: 0x3fffffff })
    .rotate()
    .resize(CLIP_SIZE, CLIP_SIZE, { fit: 'cover', position: 'centre', kernel: 'cubic' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer()
  return normaliseRgb(raw)
}
