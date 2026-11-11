# Spout2-compatible live frame sharing prototype (PROTO-live-frame-sharing-spout). Not shipped.
cmake_minimum_required(VERSION 3.20)
project(mm_spout_proto CXX)
set(CMAKE_CXX_STANDARD 17)
add_executable(mm-spout-proto spout_proto.cpp)
target_compile_definitions(mm-spout-proto PRIVATE UNICODE _UNICODE NOMINMAX WIN32_LEAN_AND_MEAN)
target_link_libraries(mm-spout-proto PRIVATE d3d11 dxgi winmm advapi32)
