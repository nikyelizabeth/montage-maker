#!/usr/bin/env bash
# Build static ffmpeg.exe + ffprobe.exe under MSYS2 MINGW64.
# Invoked by scripts/ffmpeg/build.mjs when C:\msys64 is present.
# See docs/legal/FFMPEG-COMPLIANCE.md.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ART="${ROOT}/artifacts/ffmpeg"
SRC="${ART}/src"
PREFIX="${ART}/prefix"
BUILD="${ART}/build"
VERS_JSON="${ROOT}/scripts/ffmpeg/versions.json"
# Distribution profile (scripts/ffmpeg/profiles.json): private = full build (unchanged); public-safe = allow-listed encoders only.
PROFILE="${MM_FFMPEG_PROFILE:-private}"
if [[ "${PROFILE}" == "private" ]]; then
  BIN="${ART}/bin"
  OUT="${ART}"
else
  BIN="${ART}/${PROFILE}/bin"
  OUT="${ART}/${PROFILE}"
fi
JOBS="$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)"

if [[ ! -f "${VERS_JSON}" ]]; then
  echo "missing versions.json" >&2
  exit 1
fi

mkdir -p "${SRC}" "${PREFIX}" "${BIN}" "${BUILD}" "${OUT}"
export PKG_CONFIG_PATH="${PREFIX}/lib/pkgconfig:/mingw64/lib/pkgconfig:${PKG_CONFIG_PATH:-}"
export PATH="${PREFIX}/bin:/mingw64/bin:/usr/bin:${PATH}"
export CFLAGS="${CFLAGS:--O2} -I${PREFIX}/include"
export CXXFLAGS="${CXXFLAGS:--O2} -I${PREFIX}/include"
export LDFLAGS="${LDFLAGS:-} -L${PREFIX}/lib"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "missing tool: $1 (install via MSYS2 pacman)" >&2
    exit 1
  }
}

NODE_BIN="${NODE:-node}"
need gcc
need nasm
need pkg-config
need make
need cmake
need tar
need "${NODE_BIN}"

archive_for() {
  local id="$1"
  "${NODE_BIN}" -e "
const v=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));
const lib=v.libraries.find(l=>l.id===process.argv[2]);
if(!lib){process.exit(2)}
const u=new URL(lib.url);
let base=u.pathname.split('/').filter(Boolean).pop()||(lib.id+'-'+lib.version+'.tar.gz');
if(base==='download') base=lib.id+'-'+lib.version+'.tar.gz';
console.log(base);
" "${VERS_JSON}" "${id}"
}

extract_lib() {
  local id="$1"
  local name
  name="$(archive_for "${id}")"
  local archive="${SRC}/${name}"
  if [[ ! -f "${archive}" ]]; then
    echo "missing archive for ${id}: ${archive}" >&2
    exit 1
  fi
  local marker="${BUILD}/${id}.extracted"
  local dest="${BUILD}/${id}"
  if [[ -f "${marker}" && -d "${dest}" ]]; then
    echo "already extracted ${id}" >&2
    printf '%s\n' "${dest}"
    return 0
  fi
  rm -rf "${dest}"
  mkdir -p "${dest}"
  echo "==> extract ${id} from ${name}" >&2
  tar -xf "${archive}" -C "${dest}" --strip-components=1
  touch "${marker}"
  printf '%s\n' "${dest}"
}

mark_done() {
  touch "${BUILD}/$1.done"
}

is_done() {
  [[ -f "${BUILD}/$1.done" ]]
}

build_nv_codec_headers() {
  local id=nv-codec-headers
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  make -C "${dir}" PREFIX="${PREFIX}" install
  mark_done "${id}"
}

build_x264() {
  local id=x264
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --enable-static --disable-cli --enable-pic --disable-shared
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

patch_x265_cmake() {
  # x265 3.5 CMakeLists sets CMP0025/CMP0054 OLD and requires CMake < 3.5 — incompatible with CMake 4.x.
  "${NODE_BIN}" -e "
const fs=require('fs');
let t=fs.readFileSync('CMakeLists.txt','utf8');
t=t.replace('cmake_policy(SET CMP0025 OLD)','cmake_policy(SET CMP0025 NEW)');
t=t.replace('cmake_policy(SET CMP0054 OLD)','cmake_policy(SET CMP0054 NEW)');
t=t.replace('cmake_minimum_required (VERSION 2.8.8)','cmake_minimum_required (VERSION 3.5)');
t=t.replace('project (x265)\\ncmake_minimum_required (VERSION 3.5)','cmake_minimum_required (VERSION 3.5)\\nproject (x265)');
fs.writeFileSync('CMakeLists.txt',t);
"
}

build_x265() {
  local id=x265
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id} (8/10/12-bit multilib for HDR Main10)"
  (
    cd "${dir}/source"
    patch_x265_cmake
    rm -rf build-8 build-10 build-12
    # 12-bit
    cmake -G "Ninja" \
      -DCMAKE_INSTALL_PREFIX="${PREFIX}" \
      -DCMAKE_BUILD_TYPE=Release \
      -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DEXPORT_C_API=OFF \
      -DHIGH_BIT_DEPTH=ON -DMAIN12=ON \
      -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -S . -B build-12
    cmake --build build-12 --parallel "${JOBS}"
    cp build-12/libx265.a libx265_main12.a
    # 10-bit
    cmake -G "Ninja" \
      -DCMAKE_INSTALL_PREFIX="${PREFIX}" \
      -DCMAKE_BUILD_TYPE=Release \
      -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DEXPORT_C_API=OFF \
      -DHIGH_BIT_DEPTH=ON -DMAIN12=OFF \
      -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -S . -B build-10
    cmake --build build-10 --parallel "${JOBS}"
    cp build-10/libx265.a libx265_main10.a
    # 8-bit multilib linking 10/12
    cmake -G "Ninja" \
      -DCMAKE_INSTALL_PREFIX="${PREFIX}" \
      -DCMAKE_BUILD_TYPE=Release \
      -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DEXPORT_C_API=ON \
      -DEXTRA_LIB="x265_main10.a;x265_main12.a" -DEXTRA_LINK_FLAGS="-L${dir}/source" \
      -DLINKED_10BIT=ON -DLINKED_12BIT=ON \
      -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -S . -B build-8
    cmake --build build-8 --parallel "${JOBS}"
    # Merge into one static archive for pkg-config consumers
    cp build-8/libx265.a libx265_main.a
    printf 'create libx265.a\naddlib libx265_main.a\naddlib libx265_main10.a\naddlib libx265_main12.a\nsave\nend\n' | gcc-ar -M
    cp -f x265.h x265_config.h "${PREFIX}/include/" 2>/dev/null || {
      mkdir -p "${PREFIX}/include"
      cp -f x265.h "${PREFIX}/include/"
      cp -f build-8/x265_config.h "${PREFIX}/include/" 2>/dev/null || cp -f x265_config.h "${PREFIX}/include/"
    }
    mkdir -p "${PREFIX}/lib/pkgconfig"
    cp -f libx265.a "${PREFIX}/lib/libx265.a"
    cat > "${PREFIX}/lib/pkgconfig/x265.pc" <<EOF
prefix=${PREFIX}
exec_prefix=\${prefix}
libdir=\${prefix}/lib
includedir=\${prefix}/include
Name: x265
Description: H.265/HEVC encoder (8/10/12-bit multilib)
Version: 3.5
Libs: -L\${libdir} -lx265 -lstdc++ -lpthread -lwinpthread
Libs.private: -lstdc++ -lpthread
Cflags: -I\${includedir}
EOF
  )
  mark_done "${id}"
}

build_libvpx() {
  local id=libvpx
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --disable-examples --disable-unit-tests --disable-tools \
      --enable-static --disable-shared --enable-vp9-highbitdepth --as=nasm
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

build_libaom() {
  local id=libaom
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    # Do NOT use -B build: libaom ships cmake modules under ./build/cmake/.
    rm -rf out
    # NASM 3.x dropped multipass; libaom 3.8.2's assembler probe fails. Generic C
    # path keeps libaom-av1 encode (parity) without that nasm feature.
    cmake -G "Ninja" \
      -DCMAKE_INSTALL_PREFIX="${PREFIX}" \
      -DCMAKE_BUILD_TYPE=Release \
      -DBUILD_SHARED_LIBS=OFF \
      -DENABLE_DOCS=OFF \
      -DENABLE_TESTS=OFF \
      -DENABLE_EXAMPLES=OFF \
      -DENABLE_TOOLS=OFF \
      -DAOM_TARGET_CPU=generic \
      -S . -B out
    cmake --build out --parallel "${JOBS}"
    cmake --install out
  )
  mark_done "${id}"
}

build_svt_av1() {
  local id=svt-av1
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    rm -rf out
    # Encoder library only (no apps, no decoder, no tests); static, like the other libraries.
    cmake -G "Ninja" \
      -DCMAKE_INSTALL_PREFIX="${PREFIX}" \
      -DCMAKE_BUILD_TYPE=Release \
      -DBUILD_SHARED_LIBS=OFF \
      -DBUILD_APPS=OFF \
      -DBUILD_DEC=OFF \
      -DBUILD_TESTING=OFF \
      -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
      -S . -B out
    cmake --build out --parallel "${JOBS}"
    cmake --install out
  )
  mark_done "${id}"
}

build_opus() {
  local id=opus
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --disable-shared --enable-static --disable-doc --disable-extra-programs
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

build_lame() {
  local id=lame
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --disable-shared --enable-static --disable-frontend --disable-decoder
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

build_libogg() {
  local id=libogg
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --disable-shared --enable-static
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

build_libvorbis() {
  local id=libvorbis
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    ./configure --prefix="${PREFIX}" --disable-shared --enable-static --with-ogg="${PREFIX}"
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

build_zimg() {
  local id=zimg
  if is_done "${id}"; then echo "skip ${id}"; return 0; fi
  local dir
  dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    if [[ ! -f configure ]]; then
      need autoreconf
      ./autogen.sh
    fi
    ./configure --prefix="${PREFIX}" --disable-shared --enable-static
    make -j"${JOBS}"
    make install
  )
  mark_done "${id}"
}

# Montage Mirage local patches (LGPL-2.1+, listed in docs/CODEC-LICENSING.md and shipped in the
# corresponding-source archive from scripts/ffmpeg/patches). Idempotent: safe on a re-used source tree.
apply_local_patches() {
  local dir="$1"
  local patches="${ROOT}/scripts/ffmpeg/patches"
  cp -f "${patches}/mmencproto.c" "${dir}/libavformat/mmencproto.c"
  if ! grep -q ff_mmenc_protocol "${dir}/libavformat/protocols.c"; then
    sed -i 's/^extern const URLProtocol ff_md5_protocol;/&\nextern const URLProtocol ff_mmenc_protocol;/' "${dir}/libavformat/protocols.c"
  fi
  if ! grep -q CONFIG_MMENC_PROTOCOL "${dir}/libavformat/Makefile"; then
    sed -i 's/^OBJS-\$(CONFIG_SUBFILE_PROTOCOL) .*/&\nOBJS-$(CONFIG_MMENC_PROTOCOL)             += mmencproto.o/' "${dir}/libavformat/Makefile"
  fi
  grep -q ff_mmenc_protocol "${dir}/libavformat/protocols.c" || { echo "mmenc patch: protocols.c not patched" >&2; exit 1; }
  grep -q CONFIG_MMENC_PROTOCOL "${dir}/libavformat/Makefile" || { echo "mmenc patch: Makefile not patched" >&2; exit 1; }
}

build_ffmpeg() {
  local FF_VER
  FF_VER="$("${NODE_BIN}" -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).ffmpeg.version)" "${VERS_JSON}")"
  local FF_DIR="${SRC}/ffmpeg-${FF_VER}"
  if [[ ! -d "${FF_DIR}" ]]; then
    echo "FFmpeg sources not extracted at ${FF_DIR}. Run download/extract first." >&2
    exit 1
  fi

  # Host AMF / libvpl from MSYS2 packages (headers + import libs); product probes drivers at runtime.
  local HOST_CFLAGS=""
  local HOST_LDFLAGS=""
  if [[ -d /mingw64/include/AMF ]]; then
    HOST_CFLAGS+=" -I/mingw64/include"
  fi
  if pkg-config --exists vpl 2>/dev/null || pkg-config --exists libvpl 2>/dev/null; then
    HOST_CFLAGS+=" $(pkg-config --cflags vpl 2>/dev/null || pkg-config --cflags libvpl)"
    HOST_LDFLAGS+=" $(pkg-config --libs vpl 2>/dev/null || pkg-config --libs libvpl)"
  elif [[ -d /mingw64/include/vpl ]]; then
    HOST_CFLAGS+=" -I/mingw64/include"
    HOST_LDFLAGS+=" -L/mingw64/lib -lvpl"
  fi

  local FLAGS=()
  while IFS= read -r line; do
    FLAGS+=("${line}")
  done < <("${NODE_BIN}" "${ROOT}/scripts/ffmpeg/profiles.mjs" flags "${PROFILE}" win)

  apply_local_patches "${FF_DIR}"

  echo "==> configure FFmpeg, profile ${PROFILE} (${#FLAGS[@]} flags)"
  (
    cd "${FF_DIR}"
    # Fresh configure each full build so flag changes take effect.
    # GCC 14+/mingw-w64: FFmpeg 6.1.1 hwcontext_qsv uses pointer types that are
    # hard errors without this (IDirect3DDevice9 vs Device9Ex).
    ./configure \
      --prefix="${PREFIX}" \
      --pkg-config-flags="--static" \
      --extra-cflags="-I${PREFIX}/include ${HOST_CFLAGS} -Wno-incompatible-pointer-types" \
      --extra-ldflags="-L${PREFIX}/lib ${HOST_LDFLAGS} -static-libgcc -static-libstdc++" \
      --extra-libs="-lpthread -lm -lbcrypt" \
      "${FLAGS[@]}"
    echo "==> make FFmpeg"
    make -j"${JOBS}"
    make install
  )

  cp -f "${PREFIX}/bin/ffmpeg.exe" "${BIN}/ffmpeg.exe"
  cp -f "${PREFIX}/bin/ffprobe.exe" "${BIN}/ffprobe.exe"

  # Runtime DLLs still required when not fully static (notably Intel libvpl).
  # Placing them next to the .exe makes Windows load them without MSYS2 on PATH.
  local dll
  for dll in libgcc_s_seh-1.dll libwinpthread-1.dll libstdc++-6.dll libvpl-2.dll libz-1.dll; do
    if [[ -f "/mingw64/bin/${dll}" ]]; then
      cp -f "/mingw64/bin/${dll}" "${BIN}/${dll}"
      echo "bundled ${dll}"
    fi
  done

  (
    cd "${BIN}"
    ./ffmpeg.exe -version | tee "${OUT}/buildconf.txt"
    ./ffmpeg.exe -hide_banner -encoders > "${OUT}/encoders.txt" || true
    ./ffmpeg.exe -hide_banner -buildconf > "${OUT}/buildconf-flags.txt" || true
  )

  echo "==> built ${BIN}/ffmpeg.exe and ffprobe.exe (profile ${PROFILE})"
}

echo "==> building dependency prefix into ${PREFIX}"
build_nv_codec_headers
build_x264
build_x265
build_libvpx
build_libaom
build_svt_av1
build_opus
build_lame
build_libogg
build_libvorbis
build_zimg
build_ffmpeg
