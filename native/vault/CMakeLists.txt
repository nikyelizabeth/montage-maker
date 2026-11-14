cmake_minimum_required(VERSION 3.22)
project(mm_vault VERSION 0.1.0 LANGUAGES CXX)

# mm-vault.exe: minimal key-vault process (docs: planning/design/NO-PLAINTEXT-ON-DISK.md section 7,
# approval: planning/approvals/SEC-key-vault-process-cp1-APPROVED.md). Deliberately standalone: Windows CNG only,
# no JUCE, no FFmpeg, no plugins, no web, no network, no third-party code.
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(mm_vault src/main.cpp)
set_target_properties(mm_vault PROPERTIES OUTPUT_NAME "mm-vault")
target_link_libraries(mm_vault PRIVATE bcrypt advapi32)
target_compile_definitions(mm_vault PRIVATE WIN32_LEAN_AND_MEAN NOMINMAX UNICODE _UNICODE)
if(MSVC)
    target_compile_options(mm_vault PRIVATE /W4 /GS /guard:cf /sdl)
    target_link_options(mm_vault PRIVATE /DYNAMICBASE /NXCOMPAT /HIGHENTROPYVA /guard:cf)
endif()
