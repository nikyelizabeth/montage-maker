// Compile the normal (non-test) leaf API in the real toolchain too. The unsafe-for-
// concurrent-producers convenience adapter must not be callable in normal builds.
#undef MM_SYNTH_TEST_ADAPTER
#include "../src/PolySynth.h"
#include <type_traits>
template <typename T, typename = void> struct HasSerializedAdapter : std::false_type {};
template <typename T> struct HasSerializedAdapter<T, std::void_t<decltype (&T::renderTestBlock)>> : std::true_type {};
static_assert (! HasSerializedAdapter<mmsynth::PolySynth>::value, "test-only adapter leaked into normal DSP API");
