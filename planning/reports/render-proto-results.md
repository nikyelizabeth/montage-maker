# Render graph prototype results (2026-11-11T14:04:04.424Z)

Synthetic loop-heavy scene: 16 panels 480x270 on 1920x1080, 20 s at 30 fps, 4 noisy 540p sources, 2 x 1 s loop segments per panel; libx264 veryfast (today's final encoder args), 16 threads, Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz (20 logical). 2 rounds, median wall shown. NOT a quiet PC run: indicative.

| Row | Wall ms (runs) | CPU s | Peak RSS MB | Out MB |
|---|---|---|---|---|
| A_today_full | 4130 (4130, 3805) | 36.84 | 1109 | 10.3 |
| B_pipe_compose_to_encoder | 5248 (5180, 5248) | 60.81 | 1225 |  |
| C_master_x264qp0 | 2325 (2325) | 18.36 | 837 | 200.7 |
| C_master_ffv1 | 3264 (3264) | 29.3 | 871 | 209.1 |
| C_deliver_from_master | 2876 (2876, 2847) | 38.42 | 734 |  |
| C_deliver_from_ffv1_master | 2784 (2784, 2691) | 44.38 | 708 |  |
| C_quality_change_today | 3749 (3501, 3749) | 31.28 | 1098 |  |
| C_quality_change_from_master | 2744 (2698, 2744) | 32.06 | 725 |  |
| D_audio_change_today | 3796 (3796, 3685) | 35.97 | 1109 |  |
| D_audio_change_remux | 54 (54, 49) | 0.02 | 35 |  |
| E_four_today_separate | 12329 (12329, 12098) | 103.11 | 1111 |  |
| E_four_one_compose_split | 9183 (9183, 8746) | 78.81 | 2206 |  |
| E_four_from_master | 9607 (9467, 9607) | 105.69 | 740 |  |
| F_panel_change_today | 3759 (3759, 3507) | 33.92 | 1110 |  |
| F_panel_patch_master | 3252 (3231, 3252) | 35.22 | 774 |  |

## Bit-exact checks (decoded frame MD5)

- B_vs_A: true
- master_x264qp0_lossless: true
- C_vs_A: true
- Cffv1_vs_A: true
- Cq_graph_vs_today: true
- D_video_vs_today: true
- D_audio_vs_today: true
- E_split_vs_separate: {"1080p":true,"720p-small":true,"vertical-9x16":true,"captioned":true}
- E_master_vs_separate: {"1080p":true,"720p-small":true,"vertical-9x16":true,"captioned":true}
- F_patch_vs_today: true
