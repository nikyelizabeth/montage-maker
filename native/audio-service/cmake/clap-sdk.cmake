# CLAP SDK wiring (R12a-G3-CLAP-native; licence: planning/legal/G3-PLUGIN-FORMAT-LICENCES.md, CLAP = MIT).
# The SDK is headers only and NEVER committed: the owner downloads a CLAP 1.x release into artifacts/clap-sdk/
# (include/clap/clap.h + DOWNLOADED.txt with tag and archive sha256). No hand-written CLAP ABI headers.
#
# MM_CLAP_HOSTING = AUTO (default) | ON | OFF.
#   AUTO: CLAP reading is built when a verified SDK is present (clap.h, version.h, DOWNLOADED.txt, supported version),
#         otherwise it is left out with a status line (e.g. a clean checkout without the download).
#   ON:   configure fails closed with a clear message when the SDK is missing, unverified or unsupported.
#   OFF:  never built.
# The app keeps CLAP dark on its side until hosting is complete (src/main/pluginScanner.ts discovers .vst3 only).
#
# Version pin: CLAP ABI 1.x, minimum 1.2.0 (stable extensions: audio-ports, state, latency, gui, params, note-ports).
# The exact downloaded tag is recorded in artifacts/clap-sdk/DOWNLOADED.txt and echoed at configure time.

get_filename_component(_mm_repo_root "${CMAKE_CURRENT_LIST_DIR}/../../.." ABSOLUTE)
set(MM_CLAP_HOSTING "AUTO" CACHE STRING "Build CLAP reading into mm-plugin-scanner / mm-plugin-host: AUTO, ON or OFF")
set_property(CACHE MM_CLAP_HOSTING PROPERTY STRINGS AUTO ON OFF)
set(MM_CLAP_SDK_DIR "${_mm_repo_root}/artifacts/clap-sdk/include" CACHE PATH
    "CLAP SDK include folder containing clap/clap.h (outside version control)")
set(MM_CLAP_MIN_VERSION "1.2.0")

# Sets _mm_clap_problem to "" when the SDK at MM_CLAP_SDK_DIR is usable, else to the reason.
function(_mm_clap_check)
    set(_mm_clap_problem "" PARENT_SCOPE)
    if(NOT EXISTS "${MM_CLAP_SDK_DIR}/clap/clap.h" OR NOT EXISTS "${MM_CLAP_SDK_DIR}/clap/version.h")
        set(_mm_clap_problem "CLAP SDK not found. Expected ${MM_CLAP_SDK_DIR}/clap/clap.h. Download a CLAP 1.x release (https://github.com/free-audio/clap/releases) into artifacts/clap-sdk/ or set MM_CLAP_SDK_DIR to its include folder." PARENT_SCOPE)
        return()
    endif()
    get_filename_component(_root "${MM_CLAP_SDK_DIR}/.." ABSOLUTE)
    if(NOT EXISTS "${_root}/DOWNLOADED.txt")
        set(_mm_clap_problem "${_root}/DOWNLOADED.txt missing (record the release tag and archive sha256 of the CLAP SDK download)" PARENT_SCOPE)
        return()
    endif()
    file(STRINGS "${MM_CLAP_SDK_DIR}/clap/version.h" _lines REGEX "#define CLAP_VERSION_(MAJOR|MINOR|REVISION) ")
    set(_major "")
    set(_minor "")
    set(_rev "")
    foreach(_line IN LISTS _lines)
        if(_line MATCHES "CLAP_VERSION_MAJOR[ \t]+([0-9]+)")
            set(_major "${CMAKE_MATCH_1}")
        elseif(_line MATCHES "CLAP_VERSION_MINOR[ \t]+([0-9]+)")
            set(_minor "${CMAKE_MATCH_1}")
        elseif(_line MATCHES "CLAP_VERSION_REVISION[ \t]+([0-9]+)")
            set(_rev "${CMAKE_MATCH_1}")
        endif()
    endforeach()
    set(MM_CLAP_SDK_VERSION "${_major}.${_minor}.${_rev}" PARENT_SCOPE)
    if(NOT _major STREQUAL "1" OR "${_major}.${_minor}.${_rev}" VERSION_LESS MM_CLAP_MIN_VERSION)
        set(_mm_clap_problem "CLAP SDK ${_major}.${_minor}.${_rev} unsupported (need 1.x >= ${MM_CLAP_MIN_VERSION})" PARENT_SCOPE)
    endif()
endfunction()

set(MM_CLAP 0)
if(NOT MM_CLAP_HOSTING STREQUAL "OFF")
    _mm_clap_check()
    if(_mm_clap_problem STREQUAL "")
        set(MM_CLAP 1)
        message(STATUS "CLAP SDK ${MM_CLAP_SDK_VERSION} at ${MM_CLAP_SDK_DIR} (CLAP reading built in)")
    elseif(MM_CLAP_HOSTING STREQUAL "ON")
        message(FATAL_ERROR "MM_CLAP_HOSTING=ON: ${_mm_clap_problem}")
    else()
        message(STATUS "CLAP reading not built (MM_CLAP_HOSTING=AUTO): ${_mm_clap_problem}")
    endif()
endif()

# Adds the SDK include path (when enabled) and MM_CLAP=0|1 to a target. Source code guards CLAP paths with #if MM_CLAP.
function(mm_clap_configure target)
    target_compile_definitions(${target} PRIVATE MM_CLAP=${MM_CLAP})
    if(MM_CLAP)
        target_include_directories(${target} SYSTEM PRIVATE "${MM_CLAP_SDK_DIR}")
    endif()
endfunction()
