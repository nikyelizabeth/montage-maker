#!/usr/bin/env bash
# Build static ffmpeg + ffprobe on macOS (arm64 or x64, native build on the matching runner) from the same pinned sources
# as msys2-build.sh / linux-build.sh. Sources: artifacts/ffmpeg/src (fetched by scripts/ffmpeg/build.mjs; the same
# corresponding-source set as Windows/Linux, so the existing release source archive covers this build).
# Output: vendor/ffmpeg-mac/{ffmpeg,ffprobe} (package.json extraResources; one arch per runner). Version string contains montage-mirage. See docs/MACOS-BETA.md.
# Needs (brew install): cmake ninja nasm pkg-config autoconf automake libtool node xz. Xcode command line tools.
# Unverified until the first macOS CI run (PQ5-macos-ffmpeg-and-first-ci-run checkpoint 3).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ARCH="$(uname -m)"
case "${ARCH}" in arm64) ARCH_ID=arm64 ;; x86_64) ARCH_ID=x64 ;; *) echo "unsupported arch ${ARCH}" >&2; exit 1 ;; esac
ART="${ROOT}/artifacts/ffmpeg-mac-${ARCH_ID}"
SRCDIR="${ROOT}/artifacts/ffmpeg/src"
PREFIX="${ART}/prefix"
BUILD="${ART}/build"
OUT="${ROOT}/vendor/ffmpeg-mac"
VERS_JSON="${ROOT}/scripts/ffmpeg/versions.json"
PROFILE="${MM_FFMPEG_PROFILE:-private}"
NODE_BIN="${NODE:-node}"
JOBS="$(sysctl -n hw.ncpu 2>/dev/null || echo 4)"

mkdir -p "${PREFIX}" "${BUILD}" "${OUT}"
export PKG_CONFIG_PATH="${PREFIX}/lib/pkgconfig:${PKG_CONFIG_PATH:-}"
export PATH="${PREFIX}/bin:${PATH}"
export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-11.0}"
export CFLAGS="${CFLAGS:--O2} -fPIC -I${PREFIX}/include"
export CXXFLAGS="${CXXFLAGS:--O2} -fPIC -I${PREFIX}/include"
export LDFLAGS="${LDFLAGS:-} -L${PREFIX}/lib"

for t in clang clang++ make cmake ninja nasm pkg-config tar "${NODE_BIN}"; do
  command -v "$t" >/dev/null 2>&1 || { echo "missing tool: $t (brew install cmake ninja nasm pkg-config autoconf automake libtool node xz)" >&2; exit 1; }
done
[[ -f "${VERS_JSON}" ]] || { echo "missing versions.json" >&2; exit 1; }

archive_for() {
  "${NODE_BIN}" -e "
const v=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));
const l=v.libraries.find(x=>x.id===process.argv[2]); if(!l) process.exit(2);
let b=new URL(l.url).pathname.split('/').filter(Boolean).pop()||'';
if(b==='download'||!b) b=l.id+'-'+l.version+'.tar.gz';
console.log(b);" "${VERS_JSON}" "$1"
}

extract_lib() {
  local id="$1" name dest
  name="$(archive_for "${id}")"
  [[ -f "${SRCDIR}/${name}" ]] || { echo "missing archive for ${id}: ${SRCDIR}/${name} (run scripts/ffmpeg/build.mjs download step first)" >&2; exit 1; }
  dest="${BUILD}/${id}"
  rm -rf "${dest}"; mkdir -p "${dest}"
  tar -xf "${SRCDIR}/${name}" -C "${dest}" --strip-components=1
  printf '%s\n' "${dest}"
}

# build <id> <kind> [extra args]; kind = autotools | cmake
build() {
  local id="$1" kind="$2"; shift 2
  [[ -f "${BUILD}/${id}.done" ]] && { echo "skip ${id}"; return 0; }
  local dir; dir="$(extract_lib "${id}")"
  echo "==> build ${id}"
  (
    cd "${dir}"
    case "${kind}" in
      autotools)
        [[ -f configure ]] || ./autogen.sh
        ./configure --prefix="${PREFIX}" --disable-shared --enable-static "$@"
        make -j"${JOBS}"; make install ;;
      cmake)
        cmake -G Ninja -DCMAKE_INSTALL_PREFIX="${PREFIX}" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
          -DCMAKE_POSITION_INDEPENDENT_CODE=ON -DCMAKE_POLICY_VERSION_MINIMUM=3.5 "$@" -S . -B out
        cmake --build out --parallel "${JOBS}"; cmake --install out ;;
    esac
  )
  touch "${BUILD}/${id}.done"
}

build_x265() {
  [[ -f "${BUILD}/x265.done" ]] && { echo "skip x265"; return 0; }
  local dir; dir="$(extract_lib x265)"
  echo "==> build x265 (8/10/12-bit multilib)"
  (
    cd "${dir}/source"
    local common=(-G Ninja -DCMAKE_INSTALL_PREFIX="${PREFIX}" -DCMAKE_BUILD_TYPE=Release -DENABLE_SHARED=OFF -DENABLE_CLI=OFF
      -DCMAKE_POSITION_INDEPENDENT_CODE=ON -DCMAKE_POLICY_VERSION_MINIMUM=3.5)
    cmake "${common[@]}" -DEXPORT_C_API=OFF -DHIGH_BIT_DEPTH=ON -DMAIN12=ON -S . -B build-12
    cmake --build build-12 --parallel "${JOBS}"; cp build-12/libx265.a libx265_main12.a
    cmake "${common[@]}" -DEXPORT_C_API=OFF -DHIGH_BIT_DEPTH=ON -DMAIN12=OFF -S . -B build-10
    cmake --build build-10 --parallel "${JOBS}"; cp build-10/libx265.a libx265_main10.a
    cmake "${common[@]}" -DEXPORT_C_API=ON -DEXTRA_LIB="x265_main10.a;x265_main12.a" -DEXTRA_LINK_FLAGS="-L${PWD}" \
      -DLINKED_10BIT=ON -DLINKED_12BIT=ON -S . -B build-8
    cmake --build build-8 --parallel "${JOBS}"; cmake --install build-8
  )
  touch "${BUILD}/x265.done"
}

# No nv-codec-headers on macOS (VideoToolbox/AudioToolbox come from the OS SDK). libvpx needs --as=nasm only on x64.
VPX_AS=()
[[ "${ARCH_ID}" == x64 ]] && VPX_AS=(--as=nasm)
X264_ASM=()
build x264 autotools --disable-cli --enable-pic "${X264_ASM[@]+"${X264_ASM[@]}"}"
build_x265
build libvpx autotools --disable-examples --disable-unit-tests --disable-tools --enable-vp9-highbitdepth "${VPX_AS[@]+"${VPX_AS[@]}"}"
build libaom cmake -DENABLE_DOCS=OFF -DENABLE_TESTS=OFF -DENABLE_EXAMPLES=OFF -DENABLE_TOOLS=OFF
build svt-av1 cmake -DBUILD_APPS=OFF -DBUILD_DEC=OFF -DBUILD_TESTING=OFF
build opus autotools --disable-doc --disable-extra-programs
build lame autotools --disable-frontend --disable-decoder
build libogg autotools
build libvorbis autotools --with-ogg="${PREFIX}"
build zimg autotools

FF_VER="$("${NODE_BIN}" -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).ffmpeg.version)" "${VERS_JSON}")"
FF_DIR="${ART}/src/ffmpeg-${FF_VER}"
mkdir -p "${ART}/src"
if [[ ! -d "${FF_DIR}" ]]; then
  FF_TAR="${SRCDIR}/ffmpeg-${FF_VER}.tar.xz"
  [[ -f "${FF_TAR}" ]] || { echo "missing ${FF_TAR}" >&2; exit 1; }
  tar -xf "${FF_TAR}" -C "${ART}/src"
fi

FLAGS=()
while IFS= read -r line; do FLAGS+=("${line}"); done < <("${NODE_BIN}" "${ROOT}/scripts/ffmpeg/profiles.mjs" flags "${PROFILE}" mac)
echo "==> configure FFmpeg, profile ${PROFILE}, mac-${ARCH_ID} (${#FLAGS[@]} flags)"
(
  cd "${FF_DIR}"
  ./configure --prefix="${PREFIX}" --pkg-config-flags="--static" \
    --extra-cflags="-I${PREFIX}/include" --extra-ldflags="-L${PREFIX}/lib" --extra-libs="-lpthread -lm -lc++" \
    "${FLAGS[@]}"
  make -j"${JOBS}"; make install
)

cp -f "${PREFIX}/bin/ffmpeg" "${OUT}/ffmpeg"
cp -f "${PREFIX}/bin/ffprobe" "${OUT}/ffprobe"
"${OUT}/ffmpeg" -version | tee "${OUT}/buildconf.txt"
grep -q montage-mirage "${OUT}/buildconf.txt" || { echo "built ffmpeg lacks montage-mirage marker" >&2; exit 1; }
echo "==> built ${OUT}/ffmpeg and ffprobe (profile ${PROFILE})"
