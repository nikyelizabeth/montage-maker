// Compile the normal (non-test) leaf API in the real toolchain too. The unsafe-for-
// concurrent-producers convenience adapter must not be callable in normal builds.
#if defined (MM_SYNTH_TEST_ADAPTER) || defined (MM_MIDI_TEST_HOOKS)
#error Normal API check must be built without test-only class members
#endif
#include "../src/PolySynth.h"
#include "../src/PolySynthSource.h"
#include <type_traits>
template <typename T, typename = void> struct HasSerializedAdapter : std::false_type {};
template <typename T> struct HasSerializedAdapter<T, std::void_t<decltype (&T::renderTestBlock)>> : std::true_type {};
static_assert (! HasSerializedAdapter<mmsynth::PolySynth>::value, "test-only adapter leaked into normal DSP API");
struct NoopMidiConsumer { void operator() (const mmmidi::Event&, int) const noexcept {} };
struct NoopMidiHook { void operator()() const noexcept {} };
template <typename T, typename = void> struct HasDispatchTestHook : std::false_type {};
template <typename T> struct HasDispatchTestHook<T, std::void_t<decltype (std::declval<T&>().dispatchExpectedForTest (uint64_t (1), int64_t (0), 1, NoopMidiConsumer {}, NoopMidiHook {}))>> : std::true_type {};
static_assert (! HasDispatchTestHook<mmmidi::Queue>::value, "queue barrier test hook leaked into normal API");
