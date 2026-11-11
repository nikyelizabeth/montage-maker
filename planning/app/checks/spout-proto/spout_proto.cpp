// Spout2-compatible live frame sharing prototype (PROTO-live-frame-sharing-spout). NOT SHIPPED.
//
// Clean-room implementation of the Spout2 2.00x "DX11 texture share" protocol, written from its public
// description (Spout2 is BSD-2; a product build should vendor SpoutDX instead, see LIVE-FRAME-SHARING.md):
//   - "SpoutSenderNames": named shared memory, MaxSenders x 256-byte zero-terminated sender names
//     (MaxSenders from HKCU\Software\Leading Edge\Spout\MaxSenders, default 64), guarded by "SpoutSenderNames_mutex".
//   - "<sender name>": named shared memory holding SharedTextureInfo (280 bytes): legacy (32-bit) DXGI shared
//     handle of a D3D11 texture created with D3D11_RESOURCE_MISC_SHARED, width, height, DXGI format, usage,
//     256-byte description (host path), partner id.
//   - "<sender name>_SpoutAccessMutex": named mutex held while the texture is written/read.
//   - "ActiveSenderName": 256-byte shared memory naming the active sender.
//
// Modes (all print one JSON line on stdout):
//   send <name> <w> <h> <fps> <seconds> [bridge]   publish a sender; bridge = frame produced on a second D3D11 device
//                                                   as an NT-handle texture (what Electron offscreen useSharedTexture
//                                                   hands out) and copied into the Spout texture
//   recv <name> <seconds>                          receive, full-frame copy per new frame, measure latency + gaps
//   readback <w> <h> <iterations>                  CPU path for comparison: GPU frame -> staging -> system memory
//   list                                           print registered Spout senders
#include <windows.h>
#include <timeapi.h>
#include <d3d11_1.h>
#include <dxgi1_2.h>
#include <wrl/client.h>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using Microsoft::WRL::ComPtr;

#pragma pack(push, 4)
struct SharedTextureInfo {
  uint32_t shareHandle;
  uint32_t width;
  uint32_t height;
  DWORD format;
  DWORD usage;
  uint8_t description[256];
  uint32_t partnerId;
};
#pragma pack(pop)
static_assert(sizeof(SharedTextureInfo) == 280, "Spout SharedTextureInfo must be 280 bytes");

static const DWORD kNameLen = 256;
static const uint32_t kMagic = 0x4D4D5350;  // 'MMSP'

static double qpcFreq() {
  static double f = 0;
  if (f == 0) {
    LARGE_INTEGER li;
    QueryPerformanceFrequency(&li);
    f = double(li.QuadPart);
  }
  return f;
}
static int64_t qpcNow() {
  LARGE_INTEGER li;
  QueryPerformanceCounter(&li);
  return li.QuadPart;
}
static double msSince(int64_t t0) { return double(qpcNow() - t0) * 1000.0 / qpcFreq(); }

static DWORD maxSenders() {
  DWORD v = 0, size = sizeof(v);
  if (RegGetValueA(HKEY_CURRENT_USER, "Software\\Leading Edge\\Spout", "MaxSenders", RRF_RT_REG_DWORD, nullptr, &v, &size) == ERROR_SUCCESS && v > 0 && v < 1000)
    return v;
  return 64;
}

static double pct(std::vector<double> v, double p) {
  if (v.empty()) return -1;
  std::sort(v.begin(), v.end());
  size_t i = size_t(p * double(v.size() - 1) + 0.5);
  return v[std::min(i, v.size() - 1)];
}

static std::string adapterName(ID3D11Device* dev) {
  ComPtr<IDXGIDevice> dx;
  ComPtr<IDXGIAdapter> ad;
  DXGI_ADAPTER_DESC d{};
  if (FAILED(dev->QueryInterface(IID_PPV_ARGS(&dx))) || FAILED(dx->GetAdapter(&ad)) || FAILED(ad->GetDesc(&d))) return "?";
  char buf[256];
  WideCharToMultiByte(CP_UTF8, 0, d.Description, -1, buf, sizeof(buf), nullptr, nullptr);
  std::string s;
  for (const char* c = buf; *c; ++c) if (*c != '"' && *c != '\\') s += *c;
  return s;
}

static bool makeDevice(ComPtr<ID3D11Device>& dev, ComPtr<ID3D11DeviceContext>& ctx) {
  D3D_FEATURE_LEVEL fl;
  HRESULT hr = D3D11CreateDevice(nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr, D3D11_CREATE_DEVICE_BGRA_SUPPORT, nullptr, 0,
                                 D3D11_SDK_VERSION, &dev, &fl, &ctx);
  return SUCCEEDED(hr);
}

static ComPtr<ID3D11Texture2D> makeTex(ID3D11Device* dev, UINT w, UINT h, UINT misc, D3D11_USAGE usage = D3D11_USAGE_DEFAULT,
                                       UINT bind = D3D11_BIND_RENDER_TARGET | D3D11_BIND_SHADER_RESOURCE, UINT cpu = 0) {
  D3D11_TEXTURE2D_DESC d{};
  d.Width = w;
  d.Height = h;
  d.MipLevels = 1;
  d.ArraySize = 1;
  d.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
  d.SampleDesc.Count = 1;
  d.Usage = usage;
  d.BindFlags = bind;
  d.CPUAccessFlags = cpu;
  d.MiscFlags = misc;
  ComPtr<ID3D11Texture2D> t;
  if (FAILED(dev->CreateTexture2D(&d, nullptr, &t))) return nullptr;
  return t;
}

// ---- Spout sender name registry -------------------------------------------------------------
struct NameList {
  HANDLE mutex = nullptr, map = nullptr;
  char* view = nullptr;
  DWORD slots = 0;
  bool open(bool create) {
    slots = maxSenders();
    mutex = CreateMutexA(nullptr, FALSE, "SpoutSenderNames_mutex");
    map = create ? CreateFileMappingA(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE, 0, slots * kNameLen, "SpoutSenderNames")
                 : OpenFileMappingA(FILE_MAP_ALL_ACCESS, FALSE, "SpoutSenderNames");
    if (!map) return false;
    view = static_cast<char*>(MapViewOfFile(map, FILE_MAP_ALL_ACCESS, 0, 0, 0));
    return view != nullptr;
  }
  std::vector<std::string> names() {
    std::vector<std::string> out;
    WaitForSingleObject(mutex, 1000);
    for (DWORD i = 0; i < slots && view[i * kNameLen]; ++i) out.emplace_back(view + i * kNameLen, strnlen(view + i * kNameLen, kNameLen - 1));
    ReleaseMutex(mutex);
    return out;
  }
  void write(const std::vector<std::string>& list) {
    memset(view, 0, slots * kNameLen);
    for (size_t i = 0; i < list.size() && i < slots; ++i) strncpy_s(view + i * kNameLen, kNameLen, list[i].c_str(), _TRUNCATE);
  }
  bool add(const std::string& name) {
    WaitForSingleObject(mutex, 1000);
    std::vector<std::string> list;
    for (DWORD i = 0; i < slots && view[i * kNameLen]; ++i) list.emplace_back(view + i * kNameLen);
    bool ok = std::find(list.begin(), list.end(), name) == list.end() && list.size() < slots;
    if (ok) {
      list.push_back(name);
      write(list);
    }
    ReleaseMutex(mutex);
    return ok;
  }
  void remove(const std::string& name) {
    WaitForSingleObject(mutex, 1000);
    std::vector<std::string> list;
    for (DWORD i = 0; i < slots && view[i * kNameLen]; ++i)
      if (name != (view + i * kNameLen)) list.emplace_back(view + i * kNameLen);
    write(list);
    ReleaseMutex(mutex);
  }
  ~NameList() {
    if (view) UnmapViewOfFile(view);
    if (map) CloseHandle(map);
    if (mutex) CloseHandle(mutex);
  }
};

// ---- send ---------------------------------------------------------------------------------------
static int runSend(const std::string& name, UINT w, UINT h, double fps, double seconds, bool bridge) {
  ComPtr<ID3D11Device> dev;  // Spout device (the helper that owns the sender)
  ComPtr<ID3D11DeviceContext> ctx;
  ComPtr<ID3D11Device> pdev;  // producer device (Chromium GPU process stand-in) when bridging
  ComPtr<ID3D11DeviceContext> pctx;
  if (!makeDevice(dev, ctx) || (bridge && !makeDevice(pdev, pctx))) {
    printf("{\"mode\":\"send\",\"error\":\"D3D11CreateDevice failed\"}\n");
    return 2;
  }
  ComPtr<ID3D11Device1> dev1;
  dev.As(&dev1);

  // Producer frame: on the producer device as an NT-handle texture (bridge) or a plain texture on the Spout device.
  ComPtr<ID3D11Texture2D> prodTex, srcOnSpout;
  ComPtr<ID3D11RenderTargetView> prodRtv;
  HANDLE ntHandle = nullptr;
  if (bridge) {
    prodTex = makeTex(pdev.Get(), w, h, D3D11_RESOURCE_MISC_SHARED_NTHANDLE | D3D11_RESOURCE_MISC_SHARED);
    ComPtr<IDXGIResource1> r1;
    if (!prodTex || FAILED(prodTex.As(&r1)) || FAILED(r1->CreateSharedHandle(nullptr, DXGI_SHARED_RESOURCE_READ | DXGI_SHARED_RESOURCE_WRITE, nullptr, &ntHandle)) ||
        !dev1 || FAILED(dev1->OpenSharedResource1(ntHandle, IID_PPV_ARGS(&srcOnSpout)))) {
      printf("{\"mode\":\"send\",\"error\":\"NT-handle bridge texture failed\"}\n");
      return 2;
    }
    pdev->CreateRenderTargetView(prodTex.Get(), nullptr, &prodRtv);
  } else {
    prodTex = makeTex(dev.Get(), w, h, 0);
    srcOnSpout = prodTex;
    dev->CreateRenderTargetView(prodTex.Get(), nullptr, &prodRtv);
  }
  ID3D11DeviceContext* pc = bridge ? pctx.Get() : ctx.Get();
  // Incompressible content: a cleared surface is colour-compressed by the GPU and makes copies look ~2x cheaper.
  ComPtr<ID3D11Texture2D> noise;
  {
    std::vector<uint32_t> px(size_t(w) * h);
    uint32_t x = 2463534242u;
    for (auto& p : px) {
      x ^= x << 13;
      x ^= x >> 17;
      x ^= x << 5;
      p = x | 0xFF000000u;
    }
    D3D11_TEXTURE2D_DESC d{};
    prodTex->GetDesc(&d);
    d.MiscFlags = 0;
    D3D11_SUBRESOURCE_DATA init{px.data(), w * 4, 0};
    (bridge ? pdev : dev)->CreateTexture2D(&d, &init, &noise);
  }
  ComPtr<ID3D11Query> ready;
  D3D11_QUERY_DESC qd{D3D11_QUERY_EVENT, 0};
  (bridge ? pdev : dev)->CreateQuery(&qd, &ready);

  // Spout texture (legacy shared handle so every Spout receiver, incl. DX9/GL interop ones, can open it).
  ComPtr<ID3D11Texture2D> spoutTex = makeTex(dev.Get(), w, h, D3D11_RESOURCE_MISC_SHARED);
  ComPtr<IDXGIResource> res;
  HANDLE legacy = nullptr;
  if (!spoutTex || FAILED(spoutTex.As(&res)) || FAILED(res->GetSharedHandle(&legacy))) {
    printf("{\"mode\":\"send\",\"error\":\"shared texture failed\"}\n");
    return 2;
  }

  NameList names;
  if (!names.open(true) || !names.add(name)) {
    printf("{\"mode\":\"send\",\"error\":\"sender name registry failed or name taken\"}\n");
    return 2;
  }
  HANDLE infoMutex = CreateMutexA(nullptr, FALSE, (name + "_mutex").c_str());
  HANDLE infoMap = CreateFileMappingA(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE, 0, sizeof(SharedTextureInfo), name.c_str());
  auto* info = static_cast<SharedTextureInfo*>(MapViewOfFile(infoMap, FILE_MAP_ALL_ACCESS, 0, 0, sizeof(SharedTextureInfo)));
  HANDLE access = CreateMutexA(nullptr, FALSE, (name + "_SpoutAccessMutex").c_str());
  WaitForSingleObject(infoMutex, 1000);
  memset(info, 0, sizeof(*info));
  info->shareHandle = uint32_t(uintptr_t(legacy));
  info->width = w;
  info->height = h;
  info->format = DXGI_FORMAT_B8G8R8A8_UNORM;
  info->usage = 0;
  GetModuleFileNameA(nullptr, reinterpret_cast<char*>(info->description), 255);
  ReleaseMutex(infoMutex);
  HANDLE activeMap = CreateFileMappingA(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE, 0, kNameLen, "ActiveSenderName");
  if (auto* a = static_cast<char*>(MapViewOfFile(activeMap, FILE_MAP_ALL_ACCESS, 0, 0, kNameLen)); a) {
    if (!a[0]) strncpy_s(a, kNameLen, name.c_str(), _TRUNCATE);
    UnmapViewOfFile(a);
  }

  // GPU timing of the share copy (ring of query sets, read 3 frames later: never stalls the frame loop).
  const int R = 4;
  ComPtr<ID3D11Query> disjoint[R], t0[R], t1[R];
  for (int i = 0; i < R; ++i) {
    D3D11_QUERY_DESC dj{D3D11_QUERY_TIMESTAMP_DISJOINT, 0}, ts{D3D11_QUERY_TIMESTAMP, 0};
    dev->CreateQuery(&dj, &disjoint[i]);
    dev->CreateQuery(&ts, &t0[i]);
    dev->CreateQuery(&ts, &t1[i]);
  }
  std::vector<double> gpuCopyMs, cpuShareMs, readyWaitMs;
  int sent = 0, skippedBusy = 0, late = 0;
  timeBeginPeriod(1);
  const double periodMs = 1000.0 / fps;
  const int total = int(seconds * fps);
  const int64_t start = qpcNow();
  for (int n = 0; n < total; ++n) {
    // pace
    double due = n * periodMs;
    double now = msSince(start);
    if (now > due + periodMs) ++late;
    while ((now = msSince(start)) < due) {
      if (due - now > 2.0) Sleep(1);
      else YieldProcessor();
    }
    // produce: full-frame noise (stands in for the composited program picture) + stamp (QPC at submit, frame index,
    // magic) in the first 4 pixels
    pc->CopyResource(prodTex.Get(), noise.Get());
    uint32_t stamp[4];
    int64_t submit = qpcNow();
    memcpy(stamp, &submit, 8);
    stamp[2] = uint32_t(n);
    stamp[3] = kMagic;
    D3D11_BOX box{0, 0, 0, 4, 1, 1};
    pc->UpdateSubresource(prodTex.Get(), 0, &box, stamp, 16, 16);
    pc->End(ready.Get());
    pc->Flush();
    if (bridge) {  // frame "ready" signal, as Electron's paint event would deliver it
      int64_t w0 = qpcNow();
      while (pc->GetData(ready.Get(), nullptr, 0, 0) == S_FALSE) YieldProcessor();
      readyWaitMs.push_back(msSince(w0));
    }
    // share: the only work Spout adds (one GPU copy under the access mutex)
    int64_t s0 = qpcNow();
    if (WaitForSingleObject(access, 4) != WAIT_OBJECT_0) {
      ++skippedBusy;
      continue;
    }
    int q = n % R;
    if (n >= R - 1) {
      int rq = (n - (R - 1)) % R;
      D3D11_QUERY_DATA_TIMESTAMP_DISJOINT dj{};
      UINT64 a = 0, b = 0;
      if (ctx->GetData(disjoint[rq].Get(), &dj, sizeof(dj), D3D11_ASYNC_GETDATA_DONOTFLUSH) == S_OK &&
          ctx->GetData(t0[rq].Get(), &a, sizeof(a), D3D11_ASYNC_GETDATA_DONOTFLUSH) == S_OK &&
          ctx->GetData(t1[rq].Get(), &b, sizeof(b), D3D11_ASYNC_GETDATA_DONOTFLUSH) == S_OK && !dj.Disjoint && dj.Frequency)
        gpuCopyMs.push_back(double(b - a) * 1000.0 / double(dj.Frequency));
    }
    ctx->Begin(disjoint[q].Get());
    ctx->End(t0[q].Get());
    ctx->CopyResource(spoutTex.Get(), srcOnSpout.Get());
    ctx->End(t1[q].Get());
    ctx->End(disjoint[q].Get());
    ctx->Flush();
    ReleaseMutex(access);
    cpuShareMs.push_back(msSince(s0));
    ++sent;
  }
  double wall = msSince(start);
  timeEndPeriod(1);
  names.remove(name);
  if (auto* a = static_cast<char*>(MapViewOfFile(activeMap, FILE_MAP_ALL_ACCESS, 0, 0, kNameLen)); a) {
    if (name == a) memset(a, 0, kNameLen);
    UnmapViewOfFile(a);
  }
  UnmapViewOfFile(info);
  CloseHandle(infoMap);
  CloseHandle(infoMutex);
  CloseHandle(access);
  CloseHandle(activeMap);
  if (ntHandle) CloseHandle(ntHandle);
  printf("{\"mode\":\"send\",\"adapter\":\"%s\",\"width\":%u,\"height\":%u,\"fps\":%.3f,\"bridge\":%s,\"frames\":%d,\"sent\":%d,"
         "\"skippedBusy\":%d,\"late\":%d,\"wallMs\":%.1f,\"gpuCopyMsMedian\":%.4f,\"gpuCopyMsP95\":%.4f,\"cpuShareMsMedian\":%.4f,"
         "\"cpuShareMsP95\":%.4f,\"readyWaitMsMedian\":%.4f}\n",
         adapterName(dev.Get()).c_str(), w, h, fps, bridge ? "true" : "false", total, sent, skippedBusy, late, wall, pct(gpuCopyMs, 0.5),
         pct(gpuCopyMs, 0.95), pct(cpuShareMs, 0.5), pct(cpuShareMs, 0.95), pct(readyWaitMs, 0.5));
  return 0;
}

// ---- recv ---------------------------------------------------------------------------------------
static int runRecv(const std::string& name, double seconds) {
  ComPtr<ID3D11Device> dev;
  ComPtr<ID3D11DeviceContext> ctx;
  if (!makeDevice(dev, ctx)) {
    printf("{\"mode\":\"recv\",\"error\":\"D3D11CreateDevice failed\"}\n");
    return 2;
  }
  NameList names;
  int64_t w0 = qpcNow();
  bool found = false;
  while (msSince(w0) < 10000 && !found) {
    if (names.view || names.open(false))
      for (auto& n : names.names()) found = found || n == name;
    if (!found) Sleep(5);
  }
  if (!found) {
    printf("{\"mode\":\"recv\",\"error\":\"sender not found\"}\n");
    return 3;
  }
  HANDLE infoMap = OpenFileMappingA(FILE_MAP_READ, FALSE, name.c_str());
  auto* info = infoMap ? static_cast<const SharedTextureInfo*>(MapViewOfFile(infoMap, FILE_MAP_READ, 0, 0, sizeof(SharedTextureInfo))) : nullptr;
  if (!info) {
    printf("{\"mode\":\"recv\",\"error\":\"sender info not readable\"}\n");
    return 3;
  }
  ComPtr<ID3D11Texture2D> shared;
  HRESULT hr = dev->OpenSharedResource(reinterpret_cast<HANDLE>(uintptr_t(info->shareHandle)), IID_PPV_ARGS(&shared));
  if (FAILED(hr)) {
    printf("{\"mode\":\"recv\",\"error\":\"OpenSharedResource 0x%08lx\"}\n", hr);
    return 3;
  }
  UINT w = info->width, h = info->height;
  ComPtr<ID3D11Texture2D> local = makeTex(dev.Get(), w, h, 0);
  ComPtr<ID3D11Texture2D> staging = makeTex(dev.Get(), 4, 1, 0, D3D11_USAGE_STAGING, 0, D3D11_CPU_ACCESS_READ);
  HANDLE access = OpenMutexA(SYNCHRONIZE | MUTEX_MODIFY_STATE, FALSE, (name + "_SpoutAccessMutex").c_str());
  std::vector<double> latency, copyMs;
  int received = 0, gaps = 0, busy = 0, bad = 0;
  long last = -1;
  timeBeginPeriod(1);
  const int64_t start = qpcNow();
  while (msSince(start) < seconds * 1000.0) {
    if (access && WaitForSingleObject(access, 4) != WAIT_OBJECT_0) {
      ++busy;
      continue;
    }
    int64_t c0 = qpcNow();
    ctx->CopyResource(local.Get(), shared.Get());  // what a real receiver does: take the whole frame
    D3D11_BOX box{0, 0, 0, 4, 1, 1};
    ctx->CopySubresourceRegion(staging.Get(), 0, 0, 0, 0, local.Get(), 0, &box);
    if (access) ReleaseMutex(access);
    D3D11_MAPPED_SUBRESOURCE m{};
    if (SUCCEEDED(ctx->Map(staging.Get(), 0, D3D11_MAP_READ, 0, &m))) {
      uint32_t s[4];
      memcpy(s, m.pData, 16);
      ctx->Unmap(staging.Get(), 0);
      int64_t stamp;
      memcpy(&stamp, s, 8);
      double done = msSince(c0);
      if (s[3] != kMagic) ++bad;
      else if (long(s[2]) != last) {
        if (last >= 0 && long(s[2]) > last + 1) gaps += int(long(s[2]) - last - 1);
        last = long(s[2]);
        ++received;
        latency.push_back(double(qpcNow() - stamp) * 1000.0 / qpcFreq());
        copyMs.push_back(done);
      }
    }
    Sleep(1);
  }
  timeEndPeriod(1);
  UnmapViewOfFile(info);
  CloseHandle(infoMap);
  if (access) CloseHandle(access);
  printf("{\"mode\":\"recv\",\"adapter\":\"%s\",\"width\":%u,\"height\":%u,\"received\":%d,\"gaps\":%d,\"busy\":%d,\"badStamp\":%d,"
         "\"latencyMsMedian\":%.3f,\"latencyMsP95\":%.3f,\"latencyMsMax\":%.3f,\"recvCopyMsMedian\":%.3f}\n",
         adapterName(dev.Get()).c_str(), w, h, received, gaps, busy, bad, pct(latency, 0.5), pct(latency, 0.95), pct(latency, 1.0),
         pct(copyMs, 0.5));
  return 0;
}

// ---- readback (CPU path, for comparison) --------------------------------------------------------
static int runReadback(UINT w, UINT h, int iterations) {
  ComPtr<ID3D11Device> dev;
  ComPtr<ID3D11DeviceContext> ctx;
  if (!makeDevice(dev, ctx)) {
    printf("{\"mode\":\"readback\",\"error\":\"D3D11CreateDevice failed\"}\n");
    return 2;
  }
  ComPtr<ID3D11Texture2D> tex = makeTex(dev.Get(), w, h, 0);
  ComPtr<ID3D11Texture2D> staging = makeTex(dev.Get(), w, h, 0, D3D11_USAGE_STAGING, 0, D3D11_CPU_ACCESS_READ);
  ComPtr<ID3D11RenderTargetView> rtv;
  dev->CreateRenderTargetView(tex.Get(), nullptr, &rtv);
  std::vector<uint8_t> sys(size_t(w) * h * 4);
  std::vector<double> ms;
  for (int i = 0; i < iterations; ++i) {
    float c[4] = {float(i % 256) / 255.f, 0.5f, 0.2f, 1.f};
    ctx->ClearRenderTargetView(rtv.Get(), c);
    int64_t t = qpcNow();
    ctx->CopyResource(staging.Get(), tex.Get());
    D3D11_MAPPED_SUBRESOURCE m{};
    if (FAILED(ctx->Map(staging.Get(), 0, D3D11_MAP_READ, 0, &m))) break;
    for (UINT y = 0; y < h; ++y) memcpy(sys.data() + size_t(y) * w * 4, static_cast<uint8_t*>(m.pData) + size_t(y) * m.RowPitch, size_t(w) * 4);
    ctx->Unmap(staging.Get(), 0);
    ms.push_back(msSince(t));
  }
  printf("{\"mode\":\"readback\",\"adapter\":\"%s\",\"width\":%u,\"height\":%u,\"iterations\":%d,\"msMedian\":%.3f,\"msP95\":%.3f,\"MBperFrame\":%.2f}\n",
         adapterName(dev.Get()).c_str(), w, h, iterations, pct(ms, 0.5), pct(ms, 0.95), double(w) * h * 4 / 1048576.0);
  return 0;
}

int main(int argc, char** argv) {
  std::string mode = argc > 1 ? argv[1] : "";
  if (mode == "send" && argc >= 7)
    return runSend(argv[2], UINT(atoi(argv[3])), UINT(atoi(argv[4])), atof(argv[5]), atof(argv[6]), argc > 7 && std::string(argv[7]) == "bridge");
  if (mode == "recv" && argc >= 4) return runRecv(argv[2], atof(argv[3]));
  if (mode == "readback" && argc >= 5) return runReadback(UINT(atoi(argv[2])), UINT(atoi(argv[3])), atoi(argv[4]));
  if (mode == "list") {
    NameList n;
    std::string out = "{\"mode\":\"list\",\"senders\":[";
    if (n.open(false)) {
      bool first = true;
      for (auto& s : n.names()) {
        out += (first ? "\"" : ",\"") + s + "\"";
        first = false;
      }
    }
    printf("%s]}\n", out.c_str());
    return 0;
  }
  fprintf(stderr, "usage: send <name> <w> <h> <fps> <seconds> [bridge] | recv <name> <seconds> | readback <w> <h> <n> | list\n");
  return 1;
}
