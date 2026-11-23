cmake_minimum_required(VERSION 3.22)
project(mm_audio_service VERSION 0.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# JUCE 9.0.5 is vendored (native/third_party/JUCE); Starter tier, see docs/THIRD-PARTY-AUDIO.md.
add_subdirectory(../third_party/JUCE JUCE EXCLUDE_FROM_ALL)

juce_add_console_app(mm_audio_service
    PRODUCT_NAME "mm-audio-service")

target_sources(mm_audio_service PRIVATE src/Main.cpp)

target_compile_definitions(mm_audio_service PRIVATE
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JUCE_WASAPI=1
    JUCE_DIRECTSOUND=0
    JUCE_USE_MP3AUDIOFORMAT=0)

# ASIO (DAW-ASIO1, docs/spec/2026-11-09-asio-integration.md): OFF by default and in every release/public build.
# Internal opt-in only: MM_ENABLE_ASIO=ON (scripts/build-native.mjs sets it when env MM_ENABLE_ASIO=1) AND
# MM_ASIO_SDK_DIR = the owner's licensed Steinberg SDK `common` folder (never in the repo; .gitignore guards it).
# JUCE's own bundled asio/ headers are never used: JUCE_ASIO_USE_EXTERNAL_SDK=1 takes iasiodrv.h from MM_ASIO_SDK_DIR.
# Never publish or share an ASIO-enabled build until planning/legal/ASIO-EXECUTED exists. Keep the literal
# "JUCE_ASIO" + "=1" text out of this file: release-auto.ps1 refuses a release when it finds it (the value comes from
# MM_JUCE_ASIO below, which is 0 unless the opt-in checks pass).
option(MM_ENABLE_ASIO "Internal opt-in ASIO build (needs MM_ASIO_SDK_DIR; never for release builds)" OFF)
set(MM_ASIO_SDK_DIR "" CACHE PATH "Steinberg ASIO SDK 'common' folder (outside version control)")
set(MM_JUCE_ASIO 0)
if(MM_ENABLE_ASIO)
    if(NOT WIN32)
        message(FATAL_ERROR "MM_ENABLE_ASIO: ASIO is Windows only")
    endif()
    if(NOT MM_ASIO_SDK_DIR OR NOT EXISTS "${MM_ASIO_SDK_DIR}/iasiodrv.h" OR NOT EXISTS "${MM_ASIO_SDK_DIR}/asio.h")
        message(FATAL_ERROR "MM_ENABLE_ASIO: MM_ASIO_SDK_DIR must point to the ASIO SDK 'common' folder (asio.h, iasiodrv.h)")
    endif()
    set(MM_JUCE_ASIO 1)
    message(STATUS "mm_audio_service: ASIO ENABLED (internal build - do not publish)")
    target_compile_definitions(mm_audio_service PRIVATE JUCE_ASIO_USE_EXTERNAL_SDK=1 MM_ASIO_BUILD=1)
    target_include_directories(mm_audio_service PRIVATE "${MM_ASIO_SDK_DIR}")
endif()
target_compile_definitions(mm_audio_service PRIVATE JUCE_ASIO=${MM_JUCE_ASIO})

target_link_libraries(mm_audio_service PRIVATE
    juce::juce_core
    juce::juce_events
    juce::juce_audio_basics
    juce::juce_audio_devices
    juce::juce_recommended_config_flags)

# Pipe security descriptor / ACL queries (ARCH-1)
if(WIN32)
    target_link_libraries(mm_audio_service PRIVATE advapi32)
    # RtThread.h: MMCSS (avrt) and 1 ms timer resolution (winmm) for the audio thread
    target_link_libraries(mm_audio_service PRIVATE avrt winmm)
    # DAW-E3a2: hosted plugin slots launch mm-plugin-host.exe through the RH-2 launcher (src/Sandbox.h)
    target_link_libraries(mm_audio_service PRIVATE userenv ole32 oleaut32)
endif()

# Linux (PQ-5): ALSA + JACK back ends. PipeWire is reached through its ALSA (pipewire-alsa) and JACK (pipewire-jack)
# compatibility layers; there is no native PipeWire back end. JACK is loaded at run time, so it is not a hard dependency.
# Build deps: libasound2-dev (+ libjack-jackd2-dev optional). Windows-only WASAPI/ASIO flags above are ignored on Linux.
if(UNIX AND NOT APPLE)
    target_compile_definitions(mm_audio_service PRIVATE JUCE_ALSA=1 JUCE_JACK=1)
    find_package(Threads REQUIRED)
    target_link_libraries(mm_audio_service PRIVATE Threads::Threads ${CMAKE_DL_LIBS})
endif()

# macOS (PQ-5): JUCE's CoreAudio/CoreMIDI back ends are on by default; link the system frameworks they need.
# Not yet built or run on a Mac from this repo (CI job `macos` in release-platforms.yml is the first run).
if(APPLE)
    target_compile_definitions(mm_audio_service PRIVATE JUCE_COREAUDIO=1 JUCE_COREMIDI=1)
    find_package(Threads REQUIRED)
    target_link_libraries(mm_audio_service PRIVATE Threads::Threads ${CMAKE_DL_LIBS})
endif()

# Real-time core tests: plain C++17, no JUCE, no device (fixed clock). Run: build/Release/mm-rt-test.exe [soak <seconds>]
add_executable(mm_rt_test test/rt_test.cpp)
target_include_directories(mm_rt_test PRIVATE src)
if(WIN32)
    target_link_libraries(mm_rt_test PRIVATE avrt winmm)
endif()
set_target_properties(mm_rt_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-rt-test")

# DAW-MC1 multicore graph prototype (src/ParallelGraph.h, disabled in the service): determinism test + paced benchmark.
# Run: build/Release/mm-mc-bench.exe test | bench [seconds]
add_executable(mm_mc_bench test/mc_bench.cpp)
target_include_directories(mm_mc_bench PRIVATE src)
find_package(Threads REQUIRED)
target_link_libraries(mm_mc_bench PRIVATE Threads::Threads)
if(WIN32)
    target_link_libraries(mm_mc_bench PRIVATE avrt winmm)
endif()
set_target_properties(mm_mc_bench PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-mc-bench")

# Built-in processor tests (DAW-C8): plain C++17, deterministic fixtures. Run: build/Release/mm-dsp-test.exe
add_executable(mm_dsp_test test/dsp_test.cpp)
target_include_directories(mm_dsp_test PRIVATE src)
# shared fixtures written by the TypeScript tests (e.g. the stereo width vectors the utility insert must reproduce)
target_compile_definitions(mm_dsp_test PRIVATE MM_FIXTURES_DIR="${CMAKE_CURRENT_SOURCE_DIR}/../../test/fixtures")
set_target_properties(mm_dsp_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-dsp-test")

# Loudness / true-peak analysis + master tap (DAW-GAP-MT1): plain C++17, synthesised EBU Tech 3341/3342 cases.
# Run: build/Release/mm-loudness-test.exe
add_executable(mm_loudness_test test/loudness_test.cpp)
target_include_directories(mm_loudness_test PRIVATE src)
find_package(Threads REQUIRED)
target_link_libraries(mm_loudness_test PRIVATE Threads::Threads)
set_target_properties(mm_loudness_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-loudness-test")

# Mastering scopes (correlation, balance, RMS/K base, VU, 1/3-octave spectrum, goniometer): plain C++17, synthesised sines.
# Run: build/Release/mm-meter-scopes-test.exe
add_executable(mm_meter_scopes_test test/meter_scopes_test.cpp)
target_include_directories(mm_meter_scopes_test PRIVATE src)
set_target_properties(mm_meter_scopes_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-meter-scopes-test")

# Surround panner kernel (R12b): parity with the TS reference fixture, ramp, sanitising. Plain C++17.
# Run: build/Release/mm-surround-test.exe
add_executable(mm_surround_test test/surround_test.cpp)
target_include_directories(mm_surround_test PRIVATE src)
target_compile_definitions(mm_surround_test PRIVATE MM_FIXTURES_DIR="${CMAKE_CURRENT_SOURCE_DIR}/../../test/fixtures")
set_target_properties(mm_surround_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-surround-test")

# Recording core tests (DAW-C2): plain C++17, simulated input. Run: build/Release/mm-rec-test.exe
add_executable(mm_rec_test test/rec_test.cpp)
target_include_directories(mm_rec_test PRIVATE src)
set_target_properties(mm_rec_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-rec-test")

# Input monitoring, cue mixes and talkback (MX-2): plain C++17. Run: build/Release/mm-monitor-mix-test.exe
add_executable(mm_monitor_mix_test test/monitor_mix_test.cpp)
target_include_directories(mm_monitor_mix_test PRIVATE src)
target_link_libraries(mm_monitor_mix_test PRIVATE Threads::Threads) # MX-2i cp1c: the solo tap test drives RtEngine.h (+ GraphWorkers)
set_target_properties(mm_monitor_mix_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-monitor-mix-test")

# Sampler voice vs golden vectors from the TS oracle (DAW-D10). Plain C++17. Run: build/Release/mm-sampler-test.exe
add_executable(mm_sampler_test test/sampler_test.cpp)
target_include_directories(mm_sampler_test PRIVATE src)
set_target_properties(mm_sampler_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-sampler-test")

# Disk-streaming sample core (src/SampleStream.h): plain C++17, no JUCE. Run via test/sampleStreamNative.test.ts.
add_executable(mm_sample_stream_test test/sample_stream_test.cpp)
target_include_directories(mm_sample_stream_test PRIVATE src)
find_package(Threads REQUIRED)
target_link_libraries(mm_sample_stream_test PRIVATE Threads::Threads)
set_target_properties(mm_sample_stream_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-sample-stream-test")

# DAW-E3 service <-> plugin-host block exchange (src/PluginHandoff.h): plain C++17, simulated host, no JUCE, no device.
# Run: build/Release/mm-plugin-handoff-test.exe
add_executable(mm_plugin_handoff_test test/plugin_handoff_test.cpp)
target_include_directories(mm_plugin_handoff_test PRIVATE src)
find_package(Threads REQUIRED)
target_link_libraries(mm_plugin_handoff_test PRIVATE Threads::Threads)
set_target_properties(mm_plugin_handoff_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-plugin-handoff-test")

# DAW-E6 plugin delay compensation (src/Pdc.h + RtEngine PDC): plain C++17, built-in limiter as the latency source.
# Run: build/Release/mm-pdc-test.exe
add_executable(mm_pdc_test test/pdc_test.cpp)
target_include_directories(mm_pdc_test PRIVATE src)
target_link_libraries(mm_pdc_test PRIVATE Threads::Threads)
set_target_properties(mm_pdc_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-pdc-test")

# AE-2 adaptive scheduling PROTOTYPE (src/AdaptiveSched.h): OFF by default, never part of the shipping engine or a release build.
# Run: build/Release/mm-adaptive-sched-test.exe [--bench [tracks] [seconds]]
option(MM_ADAPTIVE_SCHED "Build the AE-2 adaptive scheduling prototype test/bench (internal)" OFF)
if(MM_ADAPTIVE_SCHED)
    add_executable(mm_adaptive_sched_test test/adaptive_sched_test.cpp)
    target_include_directories(mm_adaptive_sched_test PRIVATE src)
    target_link_libraries(mm_adaptive_sched_test PRIVATE Threads::Threads)
    set_target_properties(mm_adaptive_sched_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-adaptive-sched-test")
endif()

# ST6b LTC timecode encoder/decoder (src/Ltc.h): plain C++17, deterministic fixtures. Run: build/Release/mm-ltc-test.exe
add_executable(mm_ltc_test test/ltc_test.cpp)
target_include_directories(mm_ltc_test PRIVATE src)
set_target_properties(mm_ltc_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-ltc-test")

# HW-SCARLETT-2f WASAPI shared dropout filter (src/XrunFilter.h): plain C++17. Run: build/Release/mm-xrun-test.exe
add_executable(mm_xrun_test test/xrun_test.cpp)
target_include_directories(mm_xrun_test PRIVATE src)
set_target_properties(mm_xrun_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-xrun-test")

# MX-racksb: rack zone routing + voice cap (header only, same results as src/shared/music/rack.ts).
add_executable(mm_rack_route_test test/rack_route_test.cpp)
target_include_directories(mm_rack_route_test PRIVATE src)
set_target_properties(mm_rack_route_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-rack-route-test")

# Output: native/audio-service/build/Release/mm-audio-service.exe (single-config layout for packaging).
add_executable(mm_midi_test test/midi_test.cpp)
find_package(Threads REQUIRED)
target_link_libraries(mm_midi_test PRIVATE Threads::Threads)
target_compile_definitions(mm_midi_test PRIVATE MM_MIDI_TEST_HOOKS=1)
target_include_directories(mm_midi_test PRIVATE src)
set_target_properties(mm_midi_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-midi-test")

# RH-2 plugin containment (docs/security/plugin-threat-model.md): Win32 only, no JUCE. mm-sandbox-probe is a hostile
# test fixture (never shipped); mm-sandbox-test launches it per attack under the sandbox. Static CRT so the probe loads
# no runtime DLL from its (container-readable) folder.
if(WIN32)
    add_executable(mm_sandbox_probe test/sandbox_probe.cpp)
    target_compile_definitions(mm_sandbox_probe PRIVATE UNICODE _UNICODE)
    target_link_libraries(mm_sandbox_probe PRIVATE ws2_32)
    add_executable(mm_sandbox_test test/sandbox_test.cpp)
    target_compile_definitions(mm_sandbox_test PRIVATE UNICODE _UNICODE)
    target_include_directories(mm_sandbox_test PRIVATE src)
    target_link_libraries(mm_sandbox_test PRIVATE userenv advapi32 ws2_32 ole32 oleaut32 bcrypt)
    add_dependencies(mm_sandbox_test mm_sandbox_probe)
    foreach(t mm_sandbox_probe mm_sandbox_test)
        string(REPLACE "_" "-" out ${t})
        set_target_properties(${t} PROPERTIES
            MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
            RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
            RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
            OUTPUT_NAME ${out})
    endforeach()
endif()

set_target_properties(mm_audio_service PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-audio-service")

# DAW-E2 plugin scanner: short-lived child of Electron main, one plugin file per run (docs/spec/2026-11-05-plugin-host-design.md
# section 6). Separate program so a plugin crash never touches the audio service. Shipped beside mm-audio-service.exe.
if(WIN32)
    juce_add_console_app(mm_plugin_scanner PRODUCT_NAME "mm-plugin-scanner")
    target_sources(mm_plugin_scanner PRIVATE src/PluginScanner.cpp)
    target_compile_definitions(mm_plugin_scanner PRIVATE
        UNICODE _UNICODE
        JUCE_WEB_BROWSER=0
        JUCE_USE_CURL=0
        JUCE_PLUGINHOST_VST3=1
        JUCE_PLUGINHOST_VST=0
        JUCE_PLUGINHOST_LADSPA=0
        JUCE_PLUGINHOST_LV2=0
        JUCE_PLUGINHOST_AU=0)
    target_link_libraries(mm_plugin_scanner PRIVATE
        juce::juce_core
        juce::juce_events
        juce::juce_audio_basics
        juce::juce_audio_processors_headless
        juce::juce_recommended_config_flags
        shell32 userenv advapi32 ole32 oleaut32)  # DAW-E2b: --sandbox launcher uses src/Sandbox.h
    set_target_properties(mm_plugin_scanner PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-scanner")
    # R12a-G3-CLAP-native: CLAP SDK include + MM_CLAP define (cmake/clap-sdk.cmake: AUTO = built when the SDK is present).
    include(${CMAKE_CURRENT_LIST_DIR}/cmake/clap-sdk.cmake)
    mm_clap_configure(mm_plugin_scanner)
    # The service accepts a .clap slot path only when it was built with CLAP (Main.cpp validPluginPath).
    mm_clap_configure(mm_audio_service)

    # DAW-E3 plugin host: child of the audio service (src/PluginHostSupervisor.h), one plugin per process, launched through
    # the RH-2 launcher (src/Sandbox.h). Shipped beside mm-audio-service.exe.
    juce_add_console_app(mm_plugin_host PRODUCT_NAME "mm-plugin-host")
    target_sources(mm_plugin_host PRIVATE src/PluginHost.cpp)
    target_compile_definitions(mm_plugin_host PRIVATE
        UNICODE _UNICODE
        JUCE_WEB_BROWSER=0
        JUCE_USE_CURL=0
        JUCE_PLUGINHOST_VST3=1
        JUCE_PLUGINHOST_VST=0
        JUCE_PLUGINHOST_LADSPA=0
        JUCE_PLUGINHOST_LV2=0
        JUCE_PLUGINHOST_AU=0)
    # DAW-E5a: GUI modules for the plugin's editor window (design section 15); the scanner stays headless.
    target_link_libraries(mm_plugin_host PRIVATE
        juce::juce_core
        juce::juce_events
        juce::juce_audio_basics
        juce::juce_audio_processors
        juce::juce_gui_basics
        juce::juce_recommended_config_flags
        shell32 user32)
    set_target_properties(mm_plugin_host PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-host")
    mm_clap_configure(mm_plugin_host)

    # Host integration test (Win32, no JUCE): real mm-plugin-host.exe + the test-only stub gain VST3 below.
    add_executable(mm_plugin_host_test test/plugin_host_test.cpp)
    target_compile_definitions(mm_plugin_host_test PRIVATE UNICODE _UNICODE)
    target_include_directories(mm_plugin_host_test PRIVATE src)
    target_link_libraries(mm_plugin_host_test PRIVATE userenv advapi32 ws2_32 ole32 oleaut32 winmm)
    add_dependencies(mm_plugin_host_test mm_plugin_host)
    set_target_properties(mm_plugin_host_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-host-test")

    # DAW-E6b: hosting modes (group host processes: shared / grouped / individual, crash isolation and blame).
    add_executable(mm_plugin_group_test test/plugin_group_test.cpp)
    target_compile_definitions(mm_plugin_group_test PRIVATE UNICODE _UNICODE)
    target_include_directories(mm_plugin_group_test PRIVATE src)
    target_link_libraries(mm_plugin_group_test PRIVATE userenv advapi32 ws2_32 ole32 oleaut32 winmm)
    add_dependencies(mm_plugin_group_test mm_plugin_host)
    set_target_properties(mm_plugin_group_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-group-test")

    # DAW-E3a2: hosted plugin insert in the real-time engine (stub gain through the real host, paced render, crash).
    add_executable(mm_plugin_engine_test test/plugin_engine_test.cpp)
    target_compile_definitions(mm_plugin_engine_test PRIVATE UNICODE _UNICODE)
    target_include_directories(mm_plugin_engine_test PRIVATE src)
    target_link_libraries(mm_plugin_engine_test PRIVATE userenv advapi32 ws2_32 ole32 oleaut32 winmm avrt)
    add_dependencies(mm_plugin_engine_test mm_plugin_host)
    set_target_properties(mm_plugin_engine_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-engine-test")

    # DAW-E3b: hosted plugin instrument as an instrument track source (stub instrument through the real host, SourceHost
    # routing, engine render, crash). JUCE console app because SourceHost.h pulls the built-in synth (juce_audio_basics).
    juce_add_console_app(mm_plugin_instrument_test PRODUCT_NAME "mm-plugin-instrument-test")
    target_sources(mm_plugin_instrument_test PRIVATE test/plugin_instrument_test.cpp)
    target_include_directories(mm_plugin_instrument_test PRIVATE src)
    target_compile_definitions(mm_plugin_instrument_test PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 UNICODE _UNICODE)
    target_link_libraries(mm_plugin_instrument_test PRIVATE juce::juce_core juce::juce_audio_basics juce::juce_recommended_config_flags
        userenv advapi32 ws2_32 ole32 oleaut32 winmm avrt)
    add_dependencies(mm_plugin_instrument_test mm_plugin_host)
    set_target_properties(mm_plugin_instrument_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-instrument-test")

    # MX-racksc: instrument rack (key split + macro gain + voice cap) over two real hosted stub instruments.
    juce_add_console_app(mm_rack_instrument_test PRODUCT_NAME "mm-rack-instrument-test")
    target_sources(mm_rack_instrument_test PRIVATE test/rack_instrument_test.cpp)
    target_include_directories(mm_rack_instrument_test PRIVATE src)
    target_compile_definitions(mm_rack_instrument_test PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 UNICODE _UNICODE)
    target_link_libraries(mm_rack_instrument_test PRIVATE juce::juce_core juce::juce_audio_basics juce::juce_recommended_config_flags
        userenv advapi32 ws2_32 ole32 oleaut32 winmm avrt)
    add_dependencies(mm_rack_instrument_test mm_plugin_host)
    set_target_properties(mm_rack_instrument_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-rack-instrument-test")

    # Test-only VST3 effect (never shipped): gain 0.5, mono/stereo. Bundle under build/mm_host_stub_gain_artefacts/.
    juce_add_plugin(mm_host_stub_gain
        PRODUCT_NAME "MirageStubGain"
        COMPANY_NAME "Montage Mirage Test"
        BUNDLE_ID "com.montagemirage.test.stubgain"
        PLUGIN_MANUFACTURER_CODE Mmts
        PLUGIN_CODE Mgsg
        FORMATS VST3
        IS_SYNTH FALSE
        NEEDS_MIDI_INPUT FALSE
        VST3_AUTO_MANIFEST FALSE
        COPY_PLUGIN_AFTER_BUILD FALSE)
    target_sources(mm_host_stub_gain PRIVATE test/host_stub_gain.cpp)
    target_compile_definitions(mm_host_stub_gain PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
    target_link_libraries(mm_host_stub_gain PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    # DAW-E7c2 test-only VST3 effect (never shipped): one automatable "gain" parameter (legacy ParamID 0) applied per block.
    # Bundle under build/mm_host_stub_param_artefacts/.
    juce_add_plugin(mm_host_stub_param
        PRODUCT_NAME "MirageStubParam"
        COMPANY_NAME "Montage Mirage Test"
        BUNDLE_ID "com.montagemirage.test.stubparam"
        PLUGIN_MANUFACTURER_CODE Mmts
        PLUGIN_CODE Mgsp
        FORMATS VST3
        IS_SYNTH FALSE
        NEEDS_MIDI_INPUT FALSE
        VST3_AUTO_MANIFEST FALSE
        COPY_PLUGIN_AFTER_BUILD FALSE)
    target_sources(mm_host_stub_param PRIVATE test/host_stub_param.cpp)
    target_compile_definitions(mm_host_stub_param PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0
        JUCE_FORCE_USE_LEGACY_PARAM_IDS=1)
    target_link_libraries(mm_host_stub_param PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    # MX5d test-only VST3 effect (never shipped): pass-through reporting -6 dB through a read-only "Gain Reduction" meter
    # parameter. Bundle under build/mm_host_stub_gr_artefacts/.
    juce_add_plugin(mm_host_stub_gr
        PRODUCT_NAME "MirageStubGr"
        COMPANY_NAME "Montage Mirage Test"
        BUNDLE_ID "com.montagemirage.test.stubgr"
        PLUGIN_MANUFACTURER_CODE Mmts
        PLUGIN_CODE Mgsr
        FORMATS VST3
        IS_SYNTH FALSE
        NEEDS_MIDI_INPUT FALSE
        VST3_AUTO_MANIFEST FALSE
        COPY_PLUGIN_AFTER_BUILD FALSE)
    target_sources(mm_host_stub_gr PRIVATE test/host_stub_gr.cpp)
    target_compile_definitions(mm_host_stub_gr PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
    target_link_libraries(mm_host_stub_gr PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    add_dependencies(mm_plugin_host_test mm_host_stub_gr)
    # DAW-E3b test-only VST3 instrument (never shipped): 0.25 on every channel while a note is held, sample-exact at the
    # MIDI offsets, no input bus. Bundle under build/mm_host_stub_inst_artefacts/.
    juce_add_plugin(mm_host_stub_inst
        PRODUCT_NAME "MirageStubInstrument"
        COMPANY_NAME "Montage Mirage Test"
        BUNDLE_ID "com.montagemirage.test.stubinst"
        PLUGIN_MANUFACTURER_CODE Mmts
        PLUGIN_CODE Mgsi
        FORMATS VST3
        IS_SYNTH TRUE
        NEEDS_MIDI_INPUT TRUE
        VST3_AUTO_MANIFEST FALSE
        COPY_PLUGIN_AFTER_BUILD FALSE)
    target_sources(mm_host_stub_inst PRIVATE test/host_stub_inst.cpp)
    target_compile_definitions(mm_host_stub_inst PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
    target_link_libraries(mm_host_stub_inst PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    # DAW-G2 test-only VST3 instrument (never shipped): stereo output buses Main/Kick/Snare (aux off by default) playing
    # 0.125 / 0.25 / 0.5 while a note is held. Bundle under build/mm_host_stub_multi_artefacts/.
    juce_add_plugin(mm_host_stub_multi
        PRODUCT_NAME "MirageStubMultiOut"
        COMPANY_NAME "Montage Mirage Test"
        BUNDLE_ID "com.montagemirage.test.stubmulti"
        PLUGIN_MANUFACTURER_CODE Mmts
        PLUGIN_CODE Mgsm
        FORMATS VST3
        IS_SYNTH TRUE
        NEEDS_MIDI_INPUT TRUE
        VST3_AUTO_MANIFEST FALSE
        COPY_PLUGIN_AFTER_BUILD FALSE)
    target_sources(mm_host_stub_multi PRIVATE test/host_stub_multi.cpp)
    target_compile_definitions(mm_host_stub_multi PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
    target_link_libraries(mm_host_stub_multi PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    # DAW-G2: multi-output instrument -> one track per output bus (stub through the real host, engine render, workers, lockstep).
    juce_add_console_app(mm_plugin_multiout_test PRODUCT_NAME "mm-plugin-multiout-test")
    target_sources(mm_plugin_multiout_test PRIVATE test/plugin_multiout_test.cpp)
    target_include_directories(mm_plugin_multiout_test PRIVATE src)
    target_compile_definitions(mm_plugin_multiout_test PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 UNICODE _UNICODE)
    target_link_libraries(mm_plugin_multiout_test PRIVATE juce::juce_core juce::juce_audio_basics juce::juce_recommended_config_flags
        userenv advapi32 ws2_32 ole32 oleaut32 winmm avrt)
    add_dependencies(mm_plugin_multiout_test mm_plugin_host mm_host_stub_multi mm_host_stub_inst mm_host_stub_latency)
    set_target_properties(mm_plugin_multiout_test PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
        RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
        OUTPUT_NAME "mm-plugin-multiout-test")
    # DAW-E6-2 test-only VST3 effects (never shipped): a pure delay reporting exactly its delay as latency (PDC proofs), one
    # source, compile-time variants: fixed 512; 512 switching to 256 after 1 s of audio; no delay + a 1000 us busy-wait per
    # block (per-plugin CPU). Bundles under build/mm_host_stub_<name>_artefacts/.
    function(mm_stub_latency target product code lat at to busy)
        set(crash 0)
        if(ARGC GREATER 7)
            set(crash ${ARGV7})
        endif()
        juce_add_plugin(${target}
            PRODUCT_NAME "${product}"
            COMPANY_NAME "Montage Mirage Test"
            BUNDLE_ID "com.montagemirage.test.${code}"
            PLUGIN_MANUFACTURER_CODE Mmts
            PLUGIN_CODE ${code}
            FORMATS VST3
            IS_SYNTH FALSE
            NEEDS_MIDI_INPUT FALSE
            VST3_AUTO_MANIFEST FALSE
            COPY_PLUGIN_AFTER_BUILD FALSE)
        target_sources(${target} PRIVATE test/host_stub_latency.cpp)
        target_compile_definitions(${target} PUBLIC JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0
            MM_STUB_LATENCY=${lat} MM_STUB_SWITCH_AT=${at} MM_STUB_SWITCH_TO=${to} MM_STUB_BUSY_US=${busy} MM_STUB_CRASH_AT=${crash})
        target_link_libraries(${target} PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
    endfunction()
    mm_stub_latency(mm_host_stub_latency "MirageStubLatency" Mgsl 512 0 0 0)
    mm_stub_latency(mm_host_stub_latency_switch "MirageStubLatencySwitch" Mgss 512 48000 256 0)
    mm_stub_latency(mm_host_stub_busy "MirageStubBusy" Mgsb 0 0 0 1000)
    # DAW-E6b: pass-through that crashes (null write in processBlock) after 0.5 s of audio at 48 kHz (crash isolation).
    mm_stub_latency(mm_host_stub_crash "MirageStubCrash" Mgsc 0 0 0 0 24000)
    # Test-only stub "plugins" (never shipped): GetPluginFactory crashes / hangs / tries to read a secret file in the user
    # profile (DAW-E2b sandbox proof). Output: build/Release/scan-stubs/*.vst3
    foreach(mode CRASH HANG SECRET DESKTOP DIALOG)
        string(TOLOWER ${mode} lower)
        add_library(mm_scan_stub_${lower} SHARED test/scan_stub.cpp)
        target_compile_definitions(mm_scan_stub_${lower} PRIVATE MM_STUB_${mode}=1)
        set_target_properties(mm_scan_stub_${lower} PROPERTIES
            MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
            RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release/scan-stubs"
            RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug/scan-stubs"
            OUTPUT_NAME "Stub${mode}"
            SUFFIX ".vst3")
    endforeach()
    # R12a-G3-CLAP-native test-only CLAP fixtures (never shipped; only with the CLAP SDK): gain/synth/notes/midi classes,
    # entry-init crash / hang variants and a variant crashing in process after 0.5 s (PCRASH).
    # Output: build/Release/clap-stubs/*.clap
    if(MM_CLAP)
        foreach(mode GAIN CRASH HANG PCRASH)
            string(TOLOWER ${mode} lower)
            add_library(mm_clap_stub_${lower} SHARED test/clap_stub.cpp)
            mm_clap_configure(mm_clap_stub_${lower})
            if(NOT mode STREQUAL "GAIN")
                target_compile_definitions(mm_clap_stub_${lower} PRIVATE MM_CLAP_STUB_${mode}=1)
            endif()
            set_target_properties(mm_clap_stub_${lower} PROPERTIES
                MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
                RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release/clap-stubs"
                RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug/clap-stubs"
                OUTPUT_NAME "MirageStubClap${mode}"
                SUFFIX ".clap")
        endforeach()
        # CLAP unit through the real mm-plugin-host (Win32, no JUCE): gain, latency, state, crash/restart, LPAC, group
        # modes next to the VST3 stub gain, paced real time, parameter/note/MIDI events, editor.
        add_executable(mm_clap_host_test test/clap_host_test.cpp)
        target_compile_definitions(mm_clap_host_test PRIVATE UNICODE _UNICODE)
        target_include_directories(mm_clap_host_test PRIVATE src)
        target_link_libraries(mm_clap_host_test PRIVATE userenv advapi32 ws2_32 ole32 oleaut32 winmm bcrypt user32)
        add_dependencies(mm_clap_host_test mm_plugin_host mm_clap_stub_gain mm_clap_stub_pcrash mm_host_stub_gain)
        set_target_properties(mm_clap_host_test PROPERTIES
            RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
            RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
            OUTPUT_NAME "mm-clap-host-test")
    endif()
endif()

# D8 unexposed JUCE instrument DSP leaf; no production service/graph consumer is enabled.
juce_add_console_app(mm_synth_test PRODUCT_NAME "mm-synth-test")
target_sources(mm_synth_test PRIVATE test/synth_test.cpp)
target_include_directories(mm_synth_test PRIVATE src)
target_compile_definitions(mm_synth_test PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 MM_SYNTH_TEST_ADAPTER=1)
target_link_libraries(mm_synth_test PRIVATE juce::juce_core juce::juce_audio_basics juce::juce_recommended_config_flags)
set_target_properties(mm_synth_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-synth-test")

# Manager ruling 2026-11-06: mm_audio_service includes SourceHost.h macro-OFF. MM_SYNTH_TEST_ADAPTER only adds the
# inline member PolySynth::renderTestBlock (no members/layout change) and is defined solely for mm_synth_test, a
# separate program, so no program ever contains both definitions.
# Normal API assertions are a separate, unlinked compile-only target. Linking
# macro-on and macro-off PolySynth/Queue definitions into one program violates ODR.
add_library(mm_synth_api_check OBJECT test/synth_api_test.cpp)
target_include_directories(mm_synth_api_check PRIVATE src ../third_party/JUCE/modules)
target_compile_definitions(mm_synth_api_check PRIVATE JUCE_GLOBAL_MODULE_SETTINGS_INCLUDED=1 JUCE_STANDALONE_APPLICATION=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0)

# DAW-ASIO2: device-session rules (src/DeviceSession.h) against a fake ASIO-like device. No driver, no SDK, ASIO off.
juce_add_console_app(mm_device_test PRODUCT_NAME "mm-device-test")
target_sources(mm_device_test PRIVATE test/device_test.cpp)
target_include_directories(mm_device_test PRIVATE src)
target_compile_definitions(mm_device_test PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_ASIO=${MM_JUCE_ASIO} JUCE_DIRECTSOUND=0)
if(MM_ENABLE_ASIO)
    # Internal opt-in only: adds the read-only `asio-probe` mode (lists drivers, never opens one). Never published.
    target_compile_definitions(mm_device_test PRIVATE JUCE_ASIO_USE_EXTERNAL_SDK=1 MM_ASIO_BUILD=1)
    target_include_directories(mm_device_test PRIVATE "${MM_ASIO_SDK_DIR}")
endif()
target_link_libraries(mm_device_test PRIVATE juce::juce_core juce::juce_events juce::juce_audio_basics juce::juce_audio_devices juce::juce_recommended_config_flags)
set_target_properties(mm_device_test PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-device-test")

# HW-SCARLETT-1: read-only WASAPI IsFormatSupported / mix / period probe (no JUCE, no RtEngine).
add_executable(mm_wasapi_format_probe test/wasapi_format_probe.cpp)
if(WIN32)
    target_link_libraries(mm_wasapi_format_probe PRIVATE ole32 uuid)
endif()
set_target_properties(mm_wasapi_format_probe PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_BINARY_DIR}/Release"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_BINARY_DIR}/Debug"
    OUTPUT_NAME "mm-wasapi-format-probe")
