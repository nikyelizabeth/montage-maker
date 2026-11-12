# Codec audit of delivered binaries

Generated 2026-11-11T11:43:35.865Z by `npm run codec:audit`. Dist: `dist\win-unpacked` (exe mtime Montage Maker.exe 2026-11-11T08:56:01.068Z). Electron 45.2.3.

## Binaries

| Binary | Present | Version | Bytes | sha256 (12) |
|---|---|---|---|---|
| packaged resources/ffmpeg/ffmpeg.exe (used first at runtime) | yes | ffmpeg version 6.1.1-montage-mirage Copyright (c) 2000-2023 the FFmpeg developers | 66881536 | 8a740bc5034e |
| packaged resources/ffmpeg/ffprobe.exe (used first at runtime) | yes | ffprobe version 6.1.1-montage-mirage Copyright (c) 2007-2023 the FFmpeg developers | 66754048 | d30c34a60ed7 |
| packaged app.asar.unpacked ffmpeg-static (fallback, still shipped?) | yes | ffmpeg version 6.1.1-essentials_build-www.gyan.dev Copyright (c) 2000-2023 the FFmpeg developers | 82797568 | 04e130799753 |
| packaged app.asar.unpacked ffprobe-static x64 (fallback, still shipped?) | yes | ffprobe version 4.0.2 Copyright (c) 2007-2018 the FFmpeg developers | 63059968 | 4303ec858553 |
| packaged app.asar.unpacked ffprobe-static ia32 (fallback, still shipped?) | yes | ffprobe version 4.0.2 Copyright (c) 2007-2018 the FFmpeg developers | 45498880 | cc7a6d6b8681 |
| vendor/ffmpeg/ffmpeg.exe (dev tree, packaging source) | yes | ffmpeg version 6.1.1-montage-mirage Copyright (c) 2000-2023 the FFmpeg developers | 66881536 | 8a740bc5034e |
| packaged Electron ffmpeg.dll | yes | Electron 45.2.3 | 3097600 | fc2e3525f8fb |
| node_modules/electron/dist/ffmpeg.dll | yes | Electron 45.2.3 | 3097600 | fc2e3525f8fb |

## Encoder (E) / decoder (D) availability per ffmpeg binary

| Codec impl | #1 | #2 | #3 |
|---|---|---|---|
| libx264 | E- | E- | E- |
| libopenh264 | -- | -- | -- |
| h264_nvenc | E- | E- | E- |
| h264_qsv | ED | ED | ED |
| h264_amf | E- | E- | E- |
| h264_mf | -- | E- | -- |
| h264_vulkan | -- | -- | -- |
| h264 | -D | -D | -D |
| libx265 | E- | E- | E- |
| hevc_nvenc | E- | E- | E- |
| hevc_qsv | ED | ED | ED |
| hevc_amf | E- | E- | E- |
| hevc_mf | -- | E- | -- |
| hevc_vulkan | -- | -- | -- |
| hevc | -D | -D | -D |
| aac | ED | ED | ED |
| aac_mf | -- | E- | -- |
| libfdk_aac | -- | -- | -- |
| mp3_mf | -- | E- | -- |
| libmp3lame | E- | E- | E- |
| ac3 | ED | ED | ED |
| eac3 | ED | ED | ED |
| libopus | ED | ED | ED |
| opus | ED | ED | ED |
| flac | ED | ED | ED |
| alac | ED | ED | ED |
| pcm_s16le | ED | ED | ED |
| pcm_s24le | ED | ED | ED |
| pcm_f32le | ED | ED | ED |
| libaom-av1 | ED | ED | ED |
| libsvtav1 | E- | -- | E- |
| librav1e | -- | -- | -- |
| libdav1d | -- | -- | -- |
| av1_nvenc | E- | E- | E- |
| av1_qsv | ED | ED | ED |
| av1_amf | E- | E- | E- |
| av1_mf | -- | -- | -- |
| av1 | -D | -D | -D |
| libvpx | ED | ED | ED |
| libvpx-vp9 | ED | ED | ED |
| vp9_qsv | ED | ED | ED |
| vp9 | -D | -D | -D |
| prores | ED | ED | ED |
| prores_ks | E- | E- | E- |
| prores_aw | E- | E- | E- |
| dnxhd | ED | ED | ED |
| cfhd | ED | ED | ED |
| ffv1 | ED | ED | ED |
| utvideo | ED | ED | ED |
| huffyuv | ED | ED | ED |
| ffvhuff | ED | ED | ED |
| magicyuv | ED | ED | ED |
| mjpeg | ED | ED | ED |
| jpeg2000 | ED | ED | ED |
| libopenjpeg | -- | E- | -- |
| png | ED | ED | ED |
| tiff | ED | ED | ED |
| exr | ED | ED | ED |
| dpx | ED | ED | ED |
| qtrle | ED | ED | ED |
| v210 | ED | ED | ED |

#1 = packaged resources/ffmpeg/ffmpeg.exe (used first at runtime)  
#2 = packaged app.asar.unpacked ffmpeg-static (fallback, still shipped?)  
#3 = vendor/ffmpeg/ffmpeg.exe (dev tree, packaging source)

## Muxers

| Muxer | #1 | #2 | #3 |
|---|---|---|---|
| mp4 | yes | yes | yes |
| mov | yes | yes | yes |
| matroska | yes | yes | yes |
| webm | yes | yes | yes |
| mxf | yes | yes | yes |
| mxf_opatom | yes | yes | yes |
| avi | yes | yes | yes |
| image2 | yes | yes | yes |
| wav | yes | yes | yes |
| flac | yes | yes | yes |
| ogg | yes | yes | yes |
| opus | yes | yes | yes |

## Configure flags

- **packaged resources/ffmpeg/ffmpeg.exe (used first at runtime)**: `--prefix=/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix --pkg-config-flags=--static --extra-cflags='-I/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/include -I/mingw64/include -IC:/msys64/mingw64/include/vpl -Wno-incompatible-pointer-types' --extra-ldflags='-L/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/lib -lvpl -lole32 -lgdi32 -luuid -static-libgcc -static-libstdc++' --extra-libs='-lpthread -lm' --enable-gpl --enable-version3 --enable-static --disable-shared --disable-autodetect --disable-doc --disable-ffplay --enable-ffprobe --enable-zlib --enable-libx264 --enable-libx265 --enable-libvpx --enable-libaom --enable-libsvtav1 --enable-libopus --enable-libmp3lame --enable-libvorbis --enable-libzimg --enable-ffnvcodec --enable-nvenc --enable-nvdec --enable-cuvid --enable-amf --enable-libvpl --enable-dxva2 --enable-d3d11va --extra-version=montage-mirage`
- **packaged resources/ffmpeg/ffprobe.exe (used first at runtime)**: `--prefix=/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix --pkg-config-flags=--static --extra-cflags='-I/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/include -I/mingw64/include -IC:/msys64/mingw64/include/vpl -Wno-incompatible-pointer-types' --extra-ldflags='-L/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/lib -lvpl -lole32 -lgdi32 -luuid -static-libgcc -static-libstdc++' --extra-libs='-lpthread -lm' --enable-gpl --enable-version3 --enable-static --disable-shared --disable-autodetect --disable-doc --disable-ffplay --enable-ffprobe --enable-zlib --enable-libx264 --enable-libx265 --enable-libvpx --enable-libaom --enable-libsvtav1 --enable-libopus --enable-libmp3lame --enable-libvorbis --enable-libzimg --enable-ffnvcodec --enable-nvenc --enable-nvdec --enable-cuvid --enable-amf --enable-libvpl --enable-dxva2 --enable-d3d11va --extra-version=montage-mirage`
- **packaged app.asar.unpacked ffmpeg-static (fallback, still shipped?)**: `--enable-gpl --enable-version3 --enable-static --pkg-config=pkgconf --disable-w32threads --disable-autodetect --enable-fontconfig --enable-iconv --enable-gnutls --enable-libxml2 --enable-gmp --enable-bzlib --enable-lzma --enable-zlib --enable-libsrt --enable-libssh --enable-libzmq --enable-avisynth --enable-sdl2 --enable-libwebp --enable-libx264 --enable-libx265 --enable-libxvid --enable-libaom --enable-libopenjpeg --enable-libvpx --enable-mediafoundation --enable-libass --enable-libfreetype --enable-libfribidi --enable-libharfbuzz --enable-libvidstab --enable-libvmaf --enable-libzimg --enable-amf --enable-cuda-llvm --enable-cuvid --enable-ffnvcodec --enable-nvdec --enable-nvenc --enable-dxva2 --enable-d3d11va --enable-libvpl --enable-libgme --enable-libopenmpt --enable-libopencore-amrwb --enable-libmp3lame --enable-libtheora --enable-libvo-amrwbenc --enable-libgsm --enable-libopencore-amrnb --enable-libopus --enable-libspeex --enable-libvorbis --enable-librubberband`
- **packaged app.asar.unpacked ffprobe-static x64 (fallback, still shipped?)**: `--enable-gpl --enable-version3 --enable-sdl2 --enable-bzlib --enable-fontconfig --enable-gnutls --enable-iconv --enable-libass --enable-libbluray --enable-libfreetype --enable-libmp3lame --enable-libopencore-amrnb --enable-libopencore-amrwb --enable-libopenjpeg --enable-libopus --enable-libshine --enable-libsnappy --enable-libsoxr --enable-libtheora --enable-libtwolame --enable-libvpx --enable-libwavpack --enable-libwebp --enable-libx264 --enable-libx265 --enable-libxml2 --enable-libzimg --enable-lzma --enable-zlib --enable-gmp --enable-libvidstab --enable-libvorbis --enable-libvo-amrwbenc --enable-libmysofa --enable-libspeex --enable-libxvid --enable-libaom --enable-libmfx --enable-amf --enable-ffnvcodec --enable-cuvid --enable-d3d11va --enable-nvenc --enable-nvdec --enable-dxva2 --enable-avisynth`
- **packaged app.asar.unpacked ffprobe-static ia32 (fallback, still shipped?)**: `--enable-gpl --enable-version3 --enable-sdl2 --enable-bzlib --enable-fontconfig --enable-gnutls --enable-iconv --enable-libass --enable-libbluray --enable-libfreetype --enable-libmp3lame --enable-libopencore-amrnb --enable-libopencore-amrwb --enable-libopenjpeg --enable-libopus --enable-libshine --enable-libsnappy --enable-libsoxr --enable-libtheora --enable-libtwolame --enable-libvpx --enable-libwavpack --enable-libwebp --enable-libx264 --enable-libx265 --enable-libxml2 --enable-libzimg --enable-lzma --enable-zlib --enable-gmp --enable-libvidstab --enable-libvorbis --enable-libvo-amrwbenc --enable-libmysofa --enable-libspeex --enable-libxvid --enable-libaom --enable-libmfx --enable-amf --enable-ffnvcodec --enable-cuvid --enable-d3d11va --enable-nvenc --enable-nvdec --enable-dxva2 --enable-avisynth`
- **vendor/ffmpeg/ffmpeg.exe (dev tree, packaging source)**: `--prefix=/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix --pkg-config-flags=--static --extra-cflags='-I/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/include -I/mingw64/include -IC:/msys64/mingw64/include/vpl -Wno-incompatible-pointer-types' --extra-ldflags='-L/c/Users/nickh/Projects/montage-maker-dev/artifacts/ffmpeg/prefix/lib -lvpl -lole32 -lgdi32 -luuid -static-libgcc -static-libstdc++' --extra-libs='-lpthread -lm' --enable-gpl --enable-version3 --enable-static --disable-shared --disable-autodetect --disable-doc --disable-ffplay --enable-ffprobe --enable-zlib --enable-libx264 --enable-libx265 --enable-libvpx --enable-libaom --enable-libsvtav1 --enable-libopus --enable-libmp3lame --enable-libvorbis --enable-libzimg --enable-ffnvcodec --enable-nvenc --enable-nvdec --enable-cuvid --enable-amf --enable-libvpl --enable-dxva2 --enable-d3d11va --extra-version=montage-mirage`

## Chromium ffmpeg.dll codec-name string hits (heuristic, NOT a decoder list)

- **packaged Electron ffmpeg.dll**: h264=1, hevc=1, aac=1, mp3=1, vp8=1, vp9=1, av1=1, opus=1, vorbis=1, flac=1, theora=1, mpeg4=1, pcm_s16le=1, mov,mp4,m4a,3gp,3g2,mj2=1, matroska,webm=0, ogg=1, wav=0
- **node_modules/electron/dist/ffmpeg.dll**: h264=1, hevc=1, aac=1, mp3=1, vp8=1, vp9=1, av1=1, opus=1, vorbis=1, flac=1, theora=1, mpeg4=1, pcm_s16le=1, mov,mp4,m4a,3gp,3g2,mj2=1, matroska,webm=0, ogg=1, wav=0
