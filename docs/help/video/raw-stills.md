# Camera RAW stills

Montage Mirage does **not** open camera RAW stills yet (for example `.raw`, `.cr2`, `.nef`, `.arw`, `.dng`). Import shows them as unsupported, the same way as other formats the Library cannot decode.

## What to use instead

- Convert or export from the camera / vendor app to **JPEG**, **PNG**, **TIFF**, or **HEIC/HEIF**, then import that file.
- For Apple HEIC/HEIF photos, see [HEIC and HEIF photos](heic-photos.md).

## Why it is waiting

A licence-clean decoder path (self-built replaceable LibRaw DLL with notices) is planned; no RAW decoder ships in this build. Adobe DNG SDK and GPL RAW stacks are not used. The unsupported message and extension list stay so the product does not pretend RAW works.

## Limits

- There is no RAW develop UI, half-resolution preview, or Image Studio RAW workflow in this release.
- Do not rename a RAW file to `.jpg` to force import — the bytes are still RAW and will fail or look wrong.
