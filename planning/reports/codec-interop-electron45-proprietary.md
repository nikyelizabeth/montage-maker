# codec:interop electron45-proprietary

{"generated":"2026-11-11T11:54:27.191Z","tag":"electron45-proprietary","dir":"C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-interop","ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","vlc":"C:/Program Files/VideoLAN/VLC/vlc.exe","electron":"C:\\Users\\nickh\\Projects\\montage-maker-dev\\node_modules\\electron\\dist\\electron.exe","versions":"Electron 45.2.3, Chromium 156.0.8078.80"}

Colour = first frame, 64x36 area average, mean abs RGB diff (0-255) vs FFmpeg decode with the BT.709 / BT.601 matrix; the closer matrix is named, OFF when both are > 12. VLC colour is its scene-filter snapshot (VLC's own snapshot conversion), not what VLC shows on screen. Alpha = mean alpha 0-255 (extra alpha clips are 50% = ~128; 255 = alpha dropped).

| File | Codec (ffprobe) | Tagged | VLC | VLC decoder | VLC colour | Chromium (Electron) | Chromium colour | Chromium alpha | FFmpeg alpha | decodeAudioData |
|---|---|---|---|---|---|---|---|---|---|---|
| extra/alpha-cfhd-gbrap12le.mov | cfhd gbrap12le [CFHD] | -/- | opened+decoded | avcodec | no snapshot | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 129 |  |
| extra/alpha-exr-rgba/f00001.exr | exr gbrapf32le [[0][0][0][0]] | -/- | NOT: Unidentified codec | - | no snapshot | NOT: decode failed |  |  | 129 |  |
| extra/alpha-png-rgba/f00001.png | png rgba [[0][0][0][0]] | gbr/pc | opened+decoded | png+rawvideo | OFF 709 (709 64.03 / 601 64.03) | plays | 709 (709 0.01 / 601 0.01) | 128 | 129 |  |
| extra/alpha-prores4444-current-master.mov | prores 4444 yuva444p12le [ap4h] | -/- | opened+decoded | avcodec | no snapshot | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 129 |  |
| extra/alpha-qtrle-argb.mov | qtrle argb [rle ] | -/- | opened+decoded | avcodec | OFF 709 (709 146.69 / 601 146.69) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 129 |  |
| extra/alpha-utvideo-gbrap.mkv | utvideo gbrap [ULRA] | gbr/pc | opened+decoded | avcodec | no snapshot | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 129 |  |
| extra/alpha-vp9-yuva420p.webm | vp9 Profile 0 yuv420p [[0][0][0][0]] | -/tv | opened+decoded | avcodec | 601 (709 16.98 / 601 10.3) | plays | 601 (709 13.75 / 601 6.83) | 129 | 255 |  |
| extra/audio-aac.m4a | aac 48000Hz 2ch |  | opened+decoded | faad |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-ac3.ac3 | ac3 48000Hz 2ch |  | opened+decoded | spdif |  | NOT: 4 PipelineStatus::DEMUXER_ERROR_COULD_NOT_OPEN: FFmpegDemuxer: open context failed |  |  |  | FAILED Unable to decode audio data |
| extra/audio-flac-in-mp4.mp4 | flac 48000Hz 2ch |  | opened+decoded | flac |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-flac.flac | flac 48000Hz 2ch |  | opened+decoded | flac |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-mp3-in-mp4.mp4 | mp3 48000Hz 2ch |  | opened+decoded | mpg123 |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-mp3.mp3 | mp3 48000Hz 2ch |  | opened+decoded | mpg123 |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-opus-in-mp4.mp4 | opus 48000Hz 2ch |  | opened+decoded | opus |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-opus-in-webm.webm | opus 48000Hz 2ch |  | opened+decoded | opus |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-opus.opus | opus 48000Hz 2ch |  | opened+decoded | opus |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-pcm24-in-mov.mov | pcm_s24le 48000Hz 2ch |  | opened+decoded | araw |  | plays |  |  |  | ok 2ch 48000 |
| extra/audio-pcm24.wav | pcm_s24le 48000Hz 2ch |  | opened+decoded | araw |  | plays |  |  |  | ok 2ch 48000 |
| extra/tagged-cfhd-422-bt709.mov | cfhd yuv422p10le [CFHD] | bt709/- | opened+decoded | avcodec | 601 (709 15.46 / 601 9.14) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| extra/tagged-dnxhr-hqx-bt709.mov | dnxhd DNXHR HQX yuv422p10le [AVdh] | bt709/tv | opened+decoded | avcodec | 601 (709 15.47 / 601 9.11) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| extra/tagged-ffv1-bt709.mkv | ffv1 yuv422p10le [FFV1] | bt709/tv | opened+decoded | avcodec | 601 (709 15.34 / 601 8.97) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| extra/tagged-h264-bt709.mp4 | h264 High yuv420p [avc1] | bt709/tv | opened+decoded | avcodec | 601 (709 15.56 / 601 9.02) | plays | 709 (709 6.34 / 601 13.48) | 255 | 255 |  |
| images-00-png-16-bit-rgb-sequence/f00001.png | png rgb48be [[0][0][0][0]] | gbr/pc | opened+decoded | png+rawvideo | 601 (709 0.52 / 601 0.5) | plays | 709 (709 0.51 / 601 0.52) | 255 | 255 |  |
| images-01-png-8-bit-rgba-sequence/f00001.png | png rgba [[0][0][0][0]] | gbr/pc | opened+decoded | png+rawvideo | 601 (709 0.06 / 601 0) | plays | 709 (709 0.01 / 601 0.06) | 255 | 255 |  |
| images-02-tiff-16-bit-rgb-deflate-sequence/f00001.tif | tiff rgb48le [[0][0][0][0]] | -/- | opened+decoded | avcodec | no snapshot | NOT: decode failed |  |  | 255 |  |
| images-03-openexr-half-float-zip1-sequence/f00001.exr | exr gbrpf32le [[0][0][0][0]] | -/- | NOT: Unidentified codec | - | no snapshot | NOT: decode failed |  |  | 255 |  |
| images-04-dpx-10-bit-sequence/f00001.dpx | dpx gbrp10le [[0][0][0][0]] | gbr/- | NOT: Unidentified codec | - | no snapshot | NOT: decode failed |  |  | 255 |  |
| pro1080-00-edit-master-prores-ks-hq-422-10-bit-current/out.mov | prores HQ yuv422p10le [apch] | -/- | opened+decoded | avcodec | 601 (709 15.65 / 601 9.56) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-01-dnxhr-sq-8-bit-422/out.mov | dnxhd DNXHR SQ yuv422p [AVdh] | bt709/tv | opened+decoded | avcodec | 601 (709 15.69 / 601 9.42) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-02-dnxhr-hq-8-bit-422/out.mov | dnxhd DNXHR HQ yuv422p [AVdh] | bt709/tv | opened+decoded | avcodec | 601 (709 15.77 / 601 9.45) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-03-dnxhr-hqx-10-bit-422/out.mov | dnxhd DNXHR HQX yuv422p10le [AVdh] | bt709/tv | opened+decoded | avcodec | 601 (709 15.81 / 601 9.52) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-04-dnxhr-444-10-bit/out.mov | dnxhd DNXHR 444 yuv444p10le [AVdh] | bt709/tv | opened+decoded | avcodec | 601 (709 12.07 / 601 5.01) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-05-dnxhr-hq-8-bit-422-in-mxf-op1a/out.mxf | dnxhd DNXHR HQ yuv422p [[0][0][0][0]] | bt709/tv | opened+decoded | avcodec | 601 (709 15.77 / 601 9.45) | NOT: 4 PipelineStatus::DEMUXER_ERROR_COULD_NOT_OPEN: FFmpegDemuxer: open context failed |  |  | 255 |  |
| pro1080-06-cineform-cfhd-film3-422-10-bit/out.mov | cfhd yuv422p10le [CFHD] | -/- | opened+decoded | avcodec | 601 (709 13.68 / 601 6.92) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-07-cineform-cfhd-high-422-10-bit/out.mov | cfhd yuv422p10le [CFHD] | -/- | opened+decoded | avcodec | 601 (709 13.73 / 601 6.93) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-08-cineform-cfhd-film3-rgb-12-bit-gbrp12le/out.mov | cfhd gbrp12le [CFHD] | -/- | opened+decoded | avcodec | no snapshot | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-09-cineform-cfhd-film3-rgba-12-bit-alpha-gbrap12le/out.mov | cfhd gbrap12le [CFHD] | -/- | opened+decoded | avcodec | no snapshot | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-10-ffv1-v3-422-10-bit-slices16-crc-lossless/out.mkv | ffv1 yuv422p10le [FFV1] | -/tv | opened+decoded | avcodec | 601 (709 13.75 / 601 6.95) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-11-ut-video-422-8-bit-lossless/out.mkv | utvideo yuv422p [ULY2] | bt470bg/tv | opened+decoded | avcodec | 601 (709 15.81 / 601 9.48) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-12-mjpeg-q2-proxy-candidate/out.mov | mjpeg Baseline yuvj422p [jpeg] | bt470bg/pc | opened+decoded | avcodec | 601 (709 13.77 / 601 7.68) | NOT: 4 PipelineStatus::DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams |  |  | 255 |  |
| pro1080-13-h-264-intra-libx264-crf12-422-10-bit-in-mov-muxer-tags-ai13-/out.mov | h264 High 4:2:2 Intra yuv422p10le [ai13] | bt709/pc | opened+decoded | avcodec | no snapshot | plays | OFF 709 (709 13.69 / 601 34.78) | 0 | 255 |  |
| pro1080-14-h-264-intra-libx264-crf12-422-10-bit-in-mkv/out.mkv | h264 High 4:2:2 Intra yuv422p10le [[0][0][0][0]] | -/tv | opened+decoded | avcodec | 601 (709 13.74 / 601 6.93) | plays | 709 (709 6.82 / 601 13.46) | 255 | 255 |  |
| pro1080-15-h-264-intra-libx264-crf12-420-8-bit-in-mp4-proxy-candidate/out.mp4 | h264 High yuv420p [avc1] | -/- | opened+decoded | avcodec | 601 (709 15.89 / 601 9.16) | plays | 709 (709 6.28 / 601 13.26) | 255 | 255 |  |
| video1080-00-h-264-libx264-crf18-medium-current-cpu-default-family/out.mp4 | h264 High yuv420p [avc1] | -/- | opened+decoded | avcodec | 601 (709 16.89 / 601 10.92) | plays | 709 (709 6.28 / 601 13.21) | 255 | 255 |  |
| video1080-01-h-264-h264-nvenc-p5-cq19/out.mp4 | h264 Main yuv420p [avc1] | -/- | opened+decoded | avcodec | 601 (709 15.59 / 601 8.96) | plays | 709 (709 6.28 / 601 13.21) | 255 | 255 |  |
| video1080-02-hevc-libx265-crf20-medium/out.mp4 | hevc Main yuv420p [hvc1] | -/tv | opened+decoded | avcodec | OFF 709 (709 63.9 / 601 68.72) | plays | 709 (709 6.18 / 601 13.18) | 255 | 255 |  |
| video1080-03-av1-av1-nvenc-p5-cq28/out.mp4 | av1 Main yuv420p [av01] | -/tv | opened+decoded | dav1d | 601 (709 15.59 / 601 8.84) | plays | 709 (709 6.21 / 601 13.22) | 255 | 255 |  |
| video1080-04-av1-libaom-av1-crf30-cpu-used-8-software/out.mp4 | av1 Main yuv420p [av01] | -/tv | opened+decoded | dav1d | 601 (709 15.6 / 601 8.83) | plays | 709 (709 6.28 / 601 13.21) | 255 | 255 |  |
| video1080-05-vp9-libvpx-vp9-crf31-realtime-cpu-used-8/out.webm | vp9 Profile 0 yuv420p [[0][0][0][0]] | -/tv | opened+decoded | avcodec | 601 (709 13.89 / 601 6.62) | plays | 709 (709 6.29 / 601 13.22) | 255 | 255 |  |
