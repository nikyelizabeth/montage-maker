// HW-SCARLETT-1: read-only WASAPI format / period probe (no device settings changed).
// Build: cmake target mm-wasapi-format-probe, or:
//   cl /EHsc /O2 /DUNICODE /D_UNICODE test\wasapi_format_probe.cpp /Fe:build\Release\mm-wasapi-format-probe.exe ole32.lib uuid.lib
// Run: mm-wasapi-format-probe.exe [name-substring]   default substring: Focusrite
// Prints JSON on stdout.

#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <mmreg.h>
#include <functiondiscoverykeys_devpkey.h>

#include <cstdio>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "uuid.lib")

#ifndef WAVE_FORMAT_EXTENSIBLE
#define WAVE_FORMAT_EXTENSIBLE 0xFFFE
#endif
#ifndef SPEAKER_FRONT_LEFT
#define SPEAKER_FRONT_LEFT 0x1u
#define SPEAKER_FRONT_RIGHT 0x2u
#endif

// Avoid ksmedia.h; GUIDs match KSDATAFORMAT_SUBTYPE_PCM / IEEE_FLOAT.
static const GUID kSubtypePcm = { 0x00000001, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
static const GUID kSubtypeFloat = { 0x00000003, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };

namespace {

constexpr REFERENCE_TIME kRefPerMs = 10000; // 100-ns units

struct RateBits { int rate; int bits; };

const RateBits kMatrix[] = {
  {44100, 16}, {44100, 24}, {44100, 32},
  {48000, 16}, {48000, 24}, {48000, 32},
  {88200, 16}, {88200, 24}, {88200, 32},
  {96000, 16}, {96000, 24}, {96000, 32},
  {176400, 16}, {176400, 24}, {176400, 32},
  {192000, 16}, {192000, 24}, {192000, 32},
};

std::string narrow (const wchar_t* w)
{
  if (w == nullptr) return {};
  const int n = WideCharToMultiByte (CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr);
  if (n <= 1) return {};
  std::string s ((size_t) (n - 1), '\0');
  WideCharToMultiByte (CP_UTF8, 0, w, -1, s.data(), n, nullptr, nullptr);
  return s;
}

std::wstring widen (const char* a)
{
  if (a == nullptr || !*a) return {};
  const int n = MultiByteToWideChar (CP_UTF8, 0, a, -1, nullptr, 0);
  if (n <= 1) return {};
  std::wstring s ((size_t) (n - 1), L'\0');
  MultiByteToWideChar (CP_UTF8, 0, a, -1, s.data(), n);
  return s;
}

void jsonEscape (const std::string& in, std::string& out)
{
  out.push_back ('"');
  for (unsigned char c : in)
  {
    if (c == '"' || c == '\\') { out.push_back ('\\'); out.push_back ((char) c); }
    else if (c < 0x20) { char buf[8]; std::snprintf (buf, sizeof buf, "\\u%04x", c); out += buf; }
    else out.push_back ((char) c);
  }
  out.push_back ('"');
}

const char* shareLabel (AUDCLNT_SHAREMODE m)
{
  return m == AUDCLNT_SHAREMODE_SHARED ? "shared" : "exclusive";
}

const char* hresultLabel (HRESULT hr)
{
  if (hr == S_OK) return "supported";
  if (hr == S_FALSE) return "supported_with_closest";
  if (hr == AUDCLNT_E_UNSUPPORTED_FORMAT) return "unsupported";
  if (hr == AUDCLNT_E_EXCLUSIVE_MODE_NOT_ALLOWED) return "exclusive_not_allowed";
  if (hr == AUDCLNT_E_DEVICE_IN_USE) return "device_in_use";
  if (hr == AUDCLNT_E_DEVICE_INVALIDATED) return "device_invalidated";
  return "error";
}

void appendFormatFields (std::string& out, const WAVEFORMATEX* wfx)
{
  out += "{\"tag\":";
  out += std::to_string ((unsigned) wfx->wFormatTag);
  out += ",\"channels\":";
  out += std::to_string (wfx->nChannels);
  out += ",\"sampleRate\":";
  out += std::to_string (wfx->nSamplesPerSec);
  out += ",\"bitsPerSample\":";
  out += std::to_string (wfx->wBitsPerSample);
  out += ",\"blockAlign\":";
  out += std::to_string (wfx->nBlockAlign);
  out += ",\"avgBytesPerSec\":";
  out += std::to_string (wfx->nAvgBytesPerSec);
  if (wfx->wFormatTag == WAVE_FORMAT_EXTENSIBLE && wfx->cbSize >= 22)
  {
    const auto* ext = reinterpret_cast<const WAVEFORMATEXTENSIBLE*> (wfx);
    out += ",\"validBitsPerSample\":";
    out += std::to_string (ext->Samples.wValidBitsPerSample);
    out += ",\"channelMask\":";
    out += std::to_string ((unsigned) ext->dwChannelMask);
    out += ",\"subFormat\":\"";
    if (ext->SubFormat == kSubtypePcm) out += "PCM";
    else if (ext->SubFormat == kSubtypeFloat) out += "IEEE_FLOAT";
    else out += "OTHER";
    out += "\"";
  }
  out += "}";
}

bool makePcm (WAVEFORMATEXTENSIBLE& fmt, int rate, int bits, int channels, bool ieeeFloat)
{
  std::memset (&fmt, 0, sizeof fmt);
  fmt.Format.wFormatTag = WAVE_FORMAT_EXTENSIBLE;
  fmt.Format.nChannels = (WORD) channels;
  fmt.Format.nSamplesPerSec = (DWORD) rate;
  fmt.Format.wBitsPerSample = (WORD) (ieeeFloat ? 32 : (bits == 24 ? 32 : bits));
  fmt.Format.nBlockAlign = (WORD) (fmt.Format.nChannels * (fmt.Format.wBitsPerSample / 8));
  fmt.Format.nAvgBytesPerSec = fmt.Format.nSamplesPerSec * fmt.Format.nBlockAlign;
  fmt.Format.cbSize = 22;
  fmt.Samples.wValidBitsPerSample = (WORD) (ieeeFloat ? 32 : bits);
  fmt.dwChannelMask = (channels >= 2) ? (SPEAKER_FRONT_LEFT | SPEAKER_FRONT_RIGHT) : SPEAKER_FRONT_LEFT;
  fmt.SubFormat = ieeeFloat ? kSubtypeFloat : kSubtypePcm;
  return true;
}

HRESULT probeOne (IAudioClient* client, AUDCLNT_SHAREMODE mode, const WAVEFORMATEX* want, std::string& cell)
{
  WAVEFORMATEX* closest = nullptr;
  const HRESULT hr = client->IsFormatSupported (mode, want, &closest);
  cell = "{\"result\":\"";
  cell += hresultLabel (hr);
  cell += "\",\"hr\":\"0x";
  char hx[16];
  std::snprintf (hx, sizeof hx, "%08lX", (unsigned long) hr);
  cell += hx;
  cell += "\"";
  if (closest != nullptr)
  {
    cell += ",\"closest\":";
    appendFormatFields (cell, closest);
    CoTaskMemFree (closest);
  }
  cell += "}";
  return hr;
}

bool probeEndpoint (IMMDevice* device, const std::string& name, const std::string& id, EDataFlow flow, std::string& out)
{
  IAudioClient* client = nullptr;
  HRESULT hr = device->Activate (__uuidof (IAudioClient), CLSCTX_ALL, nullptr, (void**) &client);
  if (FAILED (hr) || client == nullptr)
  {
    out += "{\"name\":";
    jsonEscape (name, out);
    out += ",\"id\":";
    jsonEscape (id, out);
    out += ",\"flow\":\"";
    out += (flow == eRender ? "render" : "capture");
    out += "\",\"error\":\"Activate failed\",\"hr\":\"0x";
    char hx[16];
    std::snprintf (hx, sizeof hx, "%08lX", (unsigned long) hr);
    out += hx;
    out += "\"}";
    return false;
  }

  WAVEFORMATEX* mix = nullptr;
  hr = client->GetMixFormat (&mix);

  REFERENCE_TIME defPeriod = 0, minPeriod = 0;
  const HRESULT hrPeriod = client->GetDevicePeriod (&defPeriod, &minPeriod);

  // IAudioClient2 buffer limits (optional)
  REFERENCE_TIME minBuf = 0, maxBuf = 0;
  bool haveBufLimits = false;
  IAudioClient2* client2 = nullptr;
  if (SUCCEEDED (client->QueryInterface (__uuidof (IAudioClient2), (void**) &client2)) && client2 != nullptr && mix != nullptr)
  {
    if (SUCCEEDED (client2->GetBufferSizeLimits (mix, TRUE, &minBuf, &maxBuf)))
      haveBufLimits = true;
    client2->Release();
  }

  const int channels = (mix != nullptr && mix->nChannels > 0) ? (int) mix->nChannels : 2;

  out += "{\"name\":";
  jsonEscape (name, out);
  out += ",\"id\":";
  jsonEscape (id, out);
  out += ",\"flow\":\"";
  out += (flow == eRender ? "render" : "capture");
  out += "\",\"channels\":";
  out += std::to_string (channels);

  out += ",\"mixFormat\":";
  if (SUCCEEDED (hr) && mix != nullptr) appendFormatFields (out, mix);
  else out += "null";

  out += ",\"devicePeriod\":{";
  if (SUCCEEDED (hrPeriod))
  {
    out += "\"default100ns\":";
    out += std::to_string ((long long) defPeriod);
    out += ",\"minimum100ns\":";
    out += std::to_string ((long long) minPeriod);
    out += ",\"defaultMs\":";
    out += std::to_string ((double) defPeriod / (double) kRefPerMs);
    out += ",\"minimumMs\":";
    out += std::to_string ((double) minPeriod / (double) kRefPerMs);
    if (mix != nullptr && mix->nSamplesPerSec > 0)
    {
      out += ",\"defaultFrames\":";
      out += std::to_string ((long long) ((defPeriod * (REFERENCE_TIME) mix->nSamplesPerSec + 5000000) / 10000000));
      out += ",\"minimumFrames\":";
      out += std::to_string ((long long) ((minPeriod * (REFERENCE_TIME) mix->nSamplesPerSec + 5000000) / 10000000));
    }
  }
  else out += "\"error\":true";
  out += "}";

  out += ",\"bufferSizeLimitsExclusive\":";
  if (haveBufLimits)
  {
    out += "{\"min100ns\":";
    out += std::to_string ((long long) minBuf);
    out += ",\"max100ns\":";
    out += std::to_string ((long long) maxBuf);
    out += ",\"minMs\":";
    out += std::to_string ((double) minBuf / (double) kRefPerMs);
    out += ",\"maxMs\":";
    out += std::to_string ((double) maxBuf / (double) kRefPerMs);
    out += "}";
  }
  else out += "null";

  auto dumpMatrix = [&] (AUDCLNT_SHAREMODE mode)
  {
    out += "\"";
    out += shareLabel (mode);
    out += "\":[";
    bool first = true;
    for (const auto& cell : kMatrix)
    {
      WAVEFORMATEXTENSIBLE fmt {};
      // 32-bit exclusive often means float on USB class drivers; probe PCM valid-bits first, then float for 32.
      if (cell.bits == 32)
      {
        makePcm (fmt, cell.rate, 32, channels, false);
        std::string pcmCell;
        probeOne (client, mode, &fmt.Format, pcmCell);
        makePcm (fmt, cell.rate, 32, channels, true);
        std::string floatCell;
        probeOne (client, mode, &fmt.Format, floatCell);
        if (! first) out += ",";
        first = false;
        out += "{\"rate\":";
        out += std::to_string (cell.rate);
        out += ",\"bits\":32,\"pcm\":";
        out += pcmCell;
        out += ",\"ieeeFloat\":";
        out += floatCell;
        out += "}";
      }
      else
      {
        makePcm (fmt, cell.rate, cell.bits, channels, false);
        std::string one;
        probeOne (client, mode, &fmt.Format, one);
        if (! first) out += ",";
        first = false;
        out += "{\"rate\":";
        out += std::to_string (cell.rate);
        out += ",\"bits\":";
        out += std::to_string (cell.bits);
        out += ",\"pcm\":";
        out += one;
        out += "}";
      }
    }
    out += "]";
  };

  out += ",\"isFormatSupported\":{";
  dumpMatrix (AUDCLNT_SHAREMODE_SHARED);
  out += ",";
  dumpMatrix (AUDCLNT_SHAREMODE_EXCLUSIVE);
  out += "}";

  // Also report whether the mix format itself is shared-supported (sanity).
  if (mix != nullptr)
  {
    std::string mixCell;
    probeOne (client, AUDCLNT_SHAREMODE_SHARED, mix, mixCell);
    out += ",\"sharedMixIsFormatSupported\":";
    out += mixCell;
  }

  out += "}";
  if (mix != nullptr) CoTaskMemFree (mix);
  client->Release();
  return true;
}

bool nameMatches (const std::wstring& name, const std::wstring& needle)
{
  if (needle.empty()) return true;
  if (name.size() < needle.size()) return false;
  for (size_t i = 0; i + needle.size() <= name.size(); ++i)
  {
    bool ok = true;
    for (size_t j = 0; j < needle.size(); ++j)
    {
      const wchar_t a = towlower (name[i + j]);
      const wchar_t b = towlower (needle[j]);
      if (a != b) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

HRESULT enumFlow (IMMDeviceEnumerator* enumerator, EDataFlow flow, const std::wstring& needle, std::vector<std::string>& parts)
{
  IMMDeviceCollection* coll = nullptr;
  HRESULT hr = enumerator->EnumAudioEndpoints (flow, DEVICE_STATE_ACTIVE, &coll);
  if (FAILED (hr) || coll == nullptr) return hr;
  UINT count = 0;
  coll->GetCount (&count);
  for (UINT i = 0; i < count; ++i)
  {
    IMMDevice* dev = nullptr;
    if (FAILED (coll->Item (i, &dev)) || dev == nullptr) continue;
    LPWSTR idW = nullptr;
    dev->GetId (&idW);
    IPropertyStore* props = nullptr;
    std::wstring nameW;
    if (SUCCEEDED (dev->OpenPropertyStore (STGM_READ, &props)) && props != nullptr)
    {
      PROPVARIANT v;
      PropVariantInit (&v);
      if (SUCCEEDED (props->GetValue (PKEY_Device_FriendlyName, &v)) && v.vt == VT_LPWSTR && v.pwszVal != nullptr)
        nameW = v.pwszVal;
      PropVariantClear (&v);
      props->Release();
    }
    if (nameMatches (nameW, needle))
    {
      std::string part;
      probeEndpoint (dev, narrow (nameW.c_str()), narrow (idW), flow, part);
      parts.push_back (std::move (part));
    }
    if (idW != nullptr) CoTaskMemFree (idW);
    dev->Release();
  }
  coll->Release();
  return S_OK;
}

} // namespace

int main (int argc, char** argv)
{
  const std::wstring needle = (argc >= 2 && argv[1] != nullptr && argv[1][0] != '\0')
    ? widen (argv[1])
    : L"Focusrite";

  HRESULT hr = CoInitializeEx (nullptr, COINIT_MULTITHREADED);
  if (FAILED (hr))
  {
    std::fprintf (stderr, "CoInitializeEx failed 0x%08lX\n", (unsigned long) hr);
    return 2;
  }

  IMMDeviceEnumerator* enumerator = nullptr;
  hr = CoCreateInstance (__uuidof (MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                         __uuidof (IMMDeviceEnumerator), (void**) &enumerator);
  if (FAILED (hr) || enumerator == nullptr)
  {
    std::fprintf (stderr, "MMDeviceEnumerator failed 0x%08lX\n", (unsigned long) hr);
    CoUninitialize();
    return 3;
  }

  std::vector<std::string> parts;
  enumFlow (enumerator, eRender, needle, parts);
  enumFlow (enumerator, eCapture, needle, parts);
  enumerator->Release();

  std::string out = "{\"probe\":\"wasapi-format\",\"needle\":";
  jsonEscape (narrow (needle.c_str()), out);
  out += ",\"endpoints\":[";
  for (size_t i = 0; i < parts.size(); ++i)
  {
    if (i) out += ",";
    out += parts[i];
  }
  out += "]}\n";
  fputs (out.c_str(), stdout);

  CoUninitialize();
  return parts.empty() ? 4 : 0;
}
