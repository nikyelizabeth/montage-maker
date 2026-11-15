# CLAP SDK wiring (R12a-G3-CLAP-native checkpoint 1; licence: planning/legal/G3-PLUGIN-FORMAT-LICENCES.md, CLAP = MIT).
# The SDK is headers only and NEVER committed: the owner downloads a CLAP 1.x release into artifacts/clap-sdk/
# (include/clap/clap.h + DOWNLOADED.txt with tag and archive sha256). No hand-written CLAP ABI headers.
#
# MM_ENABLE_CLAP stays OFF (CLAP hosting dark) until the scanner/host CLAP code lands with the SDK. When ON, configure
# fails closed with a clear message if the SDK is missing, unverified or not a supported version.
#
# Version pin: CLAP ABI 1.x, minimum 1.2.0 (stable extensions: audio-ports, state, latency, gui, params, note-ports).
# The exact downloaded tag is recorded in artifacts/clap-sdk/DOWNLOADED.txt and echoed at configure time.

option(MM_ENABLE_CLAP "Build CLAP hosting into mm-plugin-scanner / mm-plugin-host (needs the CLAP SDK download)" OFF)
get_filename_component(_mm_repo_root "${CMAKE_CURRENT_LIST_DIR}/../../.." ABSOLUTE)
set(MM_CLAP_SDK_DIR "${_mm_repo_root}/artifacts/clap-sdk/include" CACHE PATH
    "CLAP SDK include folder containing clap/clap.h (outside version control)")
set(MM_CLAP_MIN_VERSION "1.2.0")

set(MM_CLAP 0)
if(MM_ENABLE_CLAP)
    if(NOT EXISTS "${MM_CLAP_SDK_DIR}/clap/clap.h" OR NOT EXISTS "${MM_CLAP_SDK_DIR}/clap/version.h")
        message(FATAL_ERROR "MM_ENABLE_CLAP: CLAP SDK not found. Expected ${MM_CLAP_SDK_DIR}/clap/clap.h. "
            "Download a CLAP 1.x release (https://github.com/free-audio/clap/releases) into artifacts/clap-sdk/ "
            "or set MM_CLAP_SDK_DIR to its include folder.")
    endif()
    get_filename_component(_mm_clap_root "${MM_CLAP_SDK_DIR}/.." ABSOLUTE)
    if(NOT EXISTS "${_mm_clap_root}/DOWNLOADED.txt")
        message(FATAL_ERROR "MM_ENABLE_CLAP: ${_mm_clap_root}/DOWNLOADED.txt missing (record the release tag and "
            "archive sha256 of the CLAP SDK download)")
    endif()
    file(STRINGS "${MM_CLAP_SDK_DIR}/clap/version.h" _mm_clap_ver_lines REGEX "#define CLAP_VERSION_(MAJOR|MINOR|REVISION) ")
    set(_mm_clap_major "")
    set(_mm_clap_minor "")
    set(_mm_clap_rev "")
    foreach(_line IN LISTS _mm_clap_ver_lines)
        if(_line MATCHES "CLAP_VERSION_MAJOR[ \t]+([0-9]+)")
            set(_mm_clap_major "${CMAKE_MATCH_1}")
        elseif(_line MATCHES "CLAP_VERSION_MINOR[ \t]+([0-9]+)")
            set(_mm_clap_minor "${CMAKE_MATCH_1}")
        elseif(_line MATCHES "CLAP_VERSION_REVISION[ \t]+([0-9]+)")
            set(_mm_clap_rev "${CMAKE_MATCH_1}")
        endif()
    endforeach()
    set(MM_CLAP_SDK_VERSION "${_mm_clap_major}.${_mm_clap_minor}.${_mm_clap_rev}")
    if(NOT _mm_clap_major STREQUAL "1" OR MM_CLAP_SDK_VERSION VERSION_LESS MM_CLAP_MIN_VERSION)
        message(FATAL_ERROR "MM_ENABLE_CLAP: CLAP SDK ${MM_CLAP_SDK_VERSION} unsupported (need 1.x >= ${MM_CLAP_MIN_VERSION})")
    endif()
    set(MM_CLAP 1)
    message(STATUS "CLAP SDK ${MM_CLAP_SDK_VERSION} at ${MM_CLAP_SDK_DIR} (CLAP hosting enabled)")
endif()

# Adds the SDK include path (when enabled) and MM_CLAP=0|1 to a target. Source code guards CLAP paths with #if MM_CLAP.
function(mm_clap_configure target)
    target_compile_definitions(${target} PRIVATE MM_CLAP=${MM_CLAP})
    if(MM_CLAP)
        target_include_directories(${target} SYSTEM PRIVATE "${MM_CLAP_SDK_DIR}")
    endif()
endfunction()
