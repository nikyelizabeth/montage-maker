// mm-vault: holds data keys and does the MMENC2 per-chunk AES-256-GCM (HKDF-derived file key) so the JS side only
// ever sees opaque u64 handles. Threading: one worker serves the single authenticated client synchronously, a tiny
// watchdog thread waits for the parent to die. Nothing here is real-time.
//
// Wire format, little endian, over \\.\pipe\mm-vault-<name> (byte mode):
//   request : u32 len | u8 op | u32 reqId | payload        (len counts everything after the len field)
//   response: u32 len | u8 status | u32 reqId | payload
// Frames are capped at kMaxFrame. The first frame must be OP_HELLO (mutual HMAC proof of the per-launch secret that
// the parent wrote to our stdin); every other op before that is refused. Byte counts below are bytes, key = 32 bytes.
#include <windows.h>
#include <bcrypt.h>
#include <sddl.h>

#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

namespace {

constexpr uint32_t kMaxFrame = 16u * 1024u * 1024u;
constexpr size_t kKeyBytes = 32;
constexpr size_t kTagBytes = 16;
constexpr size_t kNonceBytes = 12;
constexpr size_t kMaxKeys = 1024;

enum Op : uint8_t { OP_HELLO = 1, OP_PING = 2, OP_IMPORT_KEY = 3, OP_REVOKE = 4, OP_SEAL_CHUNK = 5, OP_OPEN_CHUNK = 6, OP_DERIVE = 7, OP_SEAL_DIRECT = 8, OP_OPEN_DIRECT = 9, OP_DUP = 10 };
enum Status : uint8_t { ST_OK = 0, ST_BAD_REQUEST = 1, ST_AUTH_FAIL = 2, ST_NO_HANDLE = 3, ST_NOT_AUTHENTICATED = 4, ST_INTERNAL = 5 };

struct Bytes {
  std::vector<uint8_t> v;
  ~Bytes() { wipe(); }
  void wipe() {
    if (!v.empty()) SecureZeroMemory(v.data(), v.size());
  }
};

BCRYPT_ALG_HANDLE gAes = nullptr;
BCRYPT_ALG_HANDLE gHmac = nullptr;
uint8_t gSecret[kKeyBytes];
bool gAuthed = false;

// Keys live in one VirtualLock'd slab (never paged to disk while locked). `gLocked` is reported in PING so a failed
// lock (low working-set quota) is visible to the client instead of silently weaker.
uint8_t* gSlab = nullptr;
bool gLocked = false;
std::vector<size_t> gFree;
std::unordered_map<uint64_t, size_t> gHandles;

bool randomBytes(void* p, size_t n) { return BCryptGenRandom(nullptr, static_cast<PUCHAR>(p), static_cast<ULONG>(n), BCRYPT_USE_SYSTEM_PREFERRED_RNG) >= 0; }

bool hmac(const uint8_t* key, size_t keyLen, const uint8_t* data, size_t dataLen, uint8_t out[32]) {
  static const uint8_t zero[1] = {0};
  return BCryptHash(gHmac, const_cast<PUCHAR>(keyLen ? key : zero), static_cast<ULONG>(keyLen), const_cast<PUCHAR>(data), static_cast<ULONG>(dataLen), out, 32) >= 0;
}

bool constantTimeEqual(const uint8_t* a, const uint8_t* b, size_t n) {
  uint8_t d = 0;
  for (size_t i = 0; i < n; i++) d |= static_cast<uint8_t>(a[i] ^ b[i]);
  return d == 0;
}

// HKDF-SHA256(ikm = domain key, salt = fileId, info = "mm-file-v2"), 32 bytes: one expand block. An empty salt means
// HashLen zero bytes (RFC 5869), which is what HMAC with an empty key already computes.
bool fileKey(const uint8_t* key, const uint8_t* fid, size_t fidLen, uint8_t out[32]) {
  uint8_t zeros[32] = {0};
  uint8_t prk[32];
  if (!(fidLen ? hmac(fid, fidLen, key, kKeyBytes, prk) : hmac(zeros, 32, key, kKeyBytes, prk))) return false;
  static const char info[] = "mm-file-v2";
  uint8_t msg[sizeof(info)];  // info (10 bytes) + 0x01
  std::memcpy(msg, info, sizeof(info) - 1);
  msg[sizeof(info) - 1] = 1;
  bool ok = hmac(prk, 32, msg, sizeof(info), out);
  SecureZeroMemory(prk, sizeof(prk));
  return ok;
}

// One-entry cache of the expanded AES key for the last (handle, fileId): MMENC2 reads/writes one file's chunks in a
// row, so this removes the per-chunk HKDF + key setup (the bulk of the per-call cost). Destroyed on revoke and exit.
struct FileKeyCache {
  uint64_t handle = 0;
  uint8_t fid[64] = {0};
  size_t fidLen = 0;
  BCRYPT_KEY_HANDLE key = nullptr;
} gCache;

void dropCache() {
  if (gCache.key) BCryptDestroyKey(gCache.key);
  gCache = FileKeyCache();
}

BCRYPT_KEY_HANDLE fileAesKey(uint64_t handle, size_t slot, const uint8_t* fid, size_t fidLen) {
  if (gCache.key && gCache.handle == handle && gCache.fidLen == fidLen && std::memcmp(gCache.fid, fid, fidLen) == 0) return gCache.key;
  dropCache();
  if (fidLen > sizeof(gCache.fid)) return nullptr;
  uint8_t fk[32];
  if (!fileKey(gSlab + slot * kKeyBytes, fid, fidLen, fk)) return nullptr;
  BCRYPT_KEY_HANDLE k = nullptr;
  bool ok = BCryptGenerateSymmetricKey(gAes, &k, nullptr, 0, fk, 32, 0) >= 0;
  SecureZeroMemory(fk, sizeof(fk));
  if (!ok) return nullptr;
  gCache.handle = handle;
  gCache.fidLen = fidLen;
  std::memcpy(gCache.fid, fid, fidLen);
  gCache.key = k;
  return k;
}

// AES-256-GCM with the 12-byte nonce and AAD supplied by the caller (the MMENC2 chunk format stays in chunked.ts).
// Seal appends the 16-byte tag; open verifies it and returns no plaintext on mismatch.
bool gcm(bool seal, BCRYPT_KEY_HANDLE k, const uint8_t* nonce, const uint8_t* aad, size_t aadLen, const uint8_t* in, size_t inLen, std::vector<uint8_t>& out, bool& authFail) {
  authFail = false;
  uint8_t tag[kTagBytes];
  BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO info;
  BCRYPT_INIT_AUTH_MODE_INFO(info);
  info.pbNonce = const_cast<PUCHAR>(nonce);
  info.cbNonce = kNonceBytes;
  info.pbAuthData = const_cast<PUCHAR>(aad);
  info.cbAuthData = static_cast<ULONG>(aadLen);
  info.pbTag = tag;
  info.cbTag = kTagBytes;
  ULONG done = 0;
  bool ok = false;
  if (seal) {
    out.assign(inLen + kTagBytes, 0);
    NTSTATUS s = BCryptEncrypt(k, const_cast<PUCHAR>(in), static_cast<ULONG>(inLen), &info, nullptr, 0, out.data(), static_cast<ULONG>(inLen), &done, 0);
    if (s >= 0) {
      std::memcpy(out.data() + inLen, tag, kTagBytes);
      ok = true;
    }
  } else if (inLen >= kTagBytes) {
    size_t body = inLen - kTagBytes;
    std::memcpy(tag, in + body, kTagBytes);
    out.assign(body, 0);
    NTSTATUS s = BCryptDecrypt(k, const_cast<PUCHAR>(in), static_cast<ULONG>(body), &info, nullptr, 0, out.data(), static_cast<ULONG>(body), &done, 0);
    if (s >= 0) ok = true;
    else {
      authFail = (s == static_cast<NTSTATUS>(0xC000A002));  // STATUS_AUTH_TAG_MISMATCH
      SecureZeroMemory(out.data(), out.size());
      out.clear();
    }
  }
  SecureZeroMemory(tag, sizeof(tag));
  return ok;
}

bool readExact(HANDLE h, void* buf, size_t n) {
  auto* p = static_cast<uint8_t*>(buf);
  while (n) {
    DWORD got = 0;
    if (!ReadFile(h, p, static_cast<DWORD>(n > 1u << 20 ? 1u << 20 : n), &got, nullptr) || got == 0) return false;
    p += got;
    n -= got;
  }
  return true;
}

bool writeAll(HANDLE h, const void* buf, size_t n) {
  auto* p = static_cast<const uint8_t*>(buf);
  while (n) {
    DWORD put = 0;
    if (!WriteFile(h, p, static_cast<DWORD>(n > 1u << 20 ? 1u << 20 : n), &put, nullptr) || put == 0) return false;
    p += put;
    n -= put;
  }
  return true;
}

uint16_t rd16(const uint8_t* p) { return static_cast<uint16_t>(p[0] | (p[1] << 8)); }
uint32_t rd32(const uint8_t* p) { return p[0] | (p[1] << 8) | (p[2] << 16) | (static_cast<uint32_t>(p[3]) << 24); }
uint64_t rd64(const uint8_t* p) { return rd32(p) | (static_cast<uint64_t>(rd32(p + 4)) << 32); }
void wr32(uint8_t* p, uint32_t v) {
  p[0] = static_cast<uint8_t>(v);
  p[1] = static_cast<uint8_t>(v >> 8);
  p[2] = static_cast<uint8_t>(v >> 16);
  p[3] = static_cast<uint8_t>(v >> 24);
}
void wr64(uint8_t* p, uint64_t v) {
  wr32(p, static_cast<uint32_t>(v));
  wr32(p + 4, static_cast<uint32_t>(v >> 32));
}

void wipeAll() {
  dropCache();
  if (gSlab) SecureZeroMemory(gSlab, kMaxKeys * kKeyBytes);
  SecureZeroMemory(gSecret, sizeof(gSecret));
}

bool sendResponse(HANDLE pipe, uint8_t status, uint32_t reqId, const uint8_t* payload, size_t payloadLen) {
  std::vector<uint8_t> f(9 + payloadLen);
  wr32(f.data(), static_cast<uint32_t>(5 + payloadLen));
  f[4] = status;
  wr32(f.data() + 5, reqId);
  if (payloadLen) std::memcpy(f.data() + 9, payload, payloadLen);
  return writeAll(pipe, f.data(), f.size());
}

// Seal/open payload: u64 handle | u16 fidLen | fid | u16 hdrLen | header (AAD) | u16 nonceLen(=12) | nonce | data
uint8_t chunkOp(bool seal, const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 8 + 2) return ST_BAD_REQUEST;
  uint64_t handle = rd64(p);
  size_t at = 8;
  auto field = [&](const uint8_t*& ptr, size_t& len) {
    if (at + 2 > n) return false;
    len = rd16(p + at);
    at += 2;
    if (at + len > n) return false;
    ptr = p + at;
    at += len;
    return true;
  };
  const uint8_t *fid, *hdr, *nonce;
  size_t fidLen, hdrLen, nonceLen;
  if (!field(fid, fidLen) || !field(hdr, hdrLen) || !field(nonce, nonceLen) || nonceLen != kNonceBytes) return ST_BAD_REQUEST;
  auto it = gHandles.find(handle);
  if (it == gHandles.end()) return ST_NO_HANDLE;
  BCRYPT_KEY_HANDLE k = fileAesKey(handle, it->second, fid, fidLen);
  if (!k) return ST_INTERNAL;
  bool authFail = false;
  if (!gcm(seal, k, nonce, hdr, hdrLen, p + at, n - at, out, authFail)) return authFail ? ST_AUTH_FAIL : ST_BAD_REQUEST;
  return ST_OK;
}

// HKDF-SHA256 with caller salt/info; out up to 255*32 bytes. Empty salt = 32 zero bytes (RFC 5869).
bool hkdf(const uint8_t* ikm, const uint8_t* salt, size_t saltLen, const uint8_t* info, size_t infoLen, uint8_t* out, size_t outLen) {
  uint8_t zeros[32] = {0};
  uint8_t prk[32];
  if (!(saltLen ? hmac(salt, saltLen, ikm, kKeyBytes, prk) : hmac(zeros, 32, ikm, kKeyBytes, prk))) return false;
  std::vector<uint8_t> msg(32 + infoLen + 1);
  uint8_t t[32];
  size_t done = 0, tlen = 0;
  for (uint8_t i = 1; done < outLen; i++) {
    std::memcpy(msg.data(), t, tlen);
    std::memcpy(msg.data() + tlen, info, infoLen);
    msg[tlen + infoLen] = i;
    if (!hmac(prk, 32, msg.data(), tlen + infoLen + 1, t)) return false;
    tlen = 32;
    size_t take = outLen - done < 32 ? outLen - done : 32;
    std::memcpy(out + done, t, take);
    done += take;
  }
  SecureZeroMemory(prk, sizeof(prk));
  SecureZeroMemory(t, sizeof(t));
  SecureZeroMemory(msg.data(), msg.size());
  return true;
}

// Derive payload: u64 handle | u16 length | u16 saltLen | salt | info. Reply: the derived bytes.
uint8_t deriveOp(const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 12) return ST_BAD_REQUEST;
  auto it = gHandles.find(rd64(p));
  if (it == gHandles.end()) return ST_NO_HANDLE;
  size_t length = rd16(p + 8), saltLen = rd16(p + 10);
  if (length == 0 || length > 255 * 32 || 12 + saltLen > n) return ST_BAD_REQUEST;
  out.assign(length, 0);
  if (!hkdf(gSlab + it->second * kKeyBytes, p + 12, saltLen, p + 12 + saltLen, n - 12 - saltLen, out.data(), length)) return ST_INTERNAL;
  return ST_OK;
}

// Direct payload (MMENC1: AES-256-GCM under the domain key itself, no AAD): u64 handle | nonce(12) | data
uint8_t directOp(bool seal, const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 8 + kNonceBytes) return ST_BAD_REQUEST;
  auto it = gHandles.find(rd64(p));
  if (it == gHandles.end()) return ST_NO_HANDLE;
  BCRYPT_KEY_HANDLE k = nullptr;
  if (BCryptGenerateSymmetricKey(gAes, &k, nullptr, 0, gSlab + it->second * kKeyBytes, kKeyBytes, 0) < 0) return ST_INTERNAL;
  bool authFail = false;
  bool ok = gcm(seal, k, p + 8, nullptr, 0, p + 8 + kNonceBytes, n - 8 - kNonceBytes, out, authFail);
  BCryptDestroyKey(k);
  return ok ? ST_OK : authFail ? ST_AUTH_FAIL : ST_BAD_REQUEST;
}

bool serve(HANDLE pipe) {
  for (;;) {
    uint8_t head[9];
    if (!readExact(pipe, head, 4)) return false;
    uint32_t len = rd32(head);
    if (len < 5 || len > kMaxFrame) return false;
    Bytes body;
    body.v.resize(len);
    if (!readExact(pipe, body.v.data(), len)) return false;
    uint8_t op = body.v[0];
    uint32_t reqId = rd32(body.v.data() + 1);
    const uint8_t* p = body.v.data() + 5;
    size_t n = len - 5;

    if (op == OP_HELLO) {
      // payload: nonce(16) | HMAC(secret, "c" | nonce). Reply: HMAC(secret, "s" | nonce), proving to the client that
      // this really is the process it launched (a squatter never saw the stdin secret).
      uint8_t expect[32], proof[32], msg[17];
      if (n != 48) return sendResponse(pipe, ST_BAD_REQUEST, reqId, nullptr, 0) && false;
      msg[0] = 'c';
      std::memcpy(msg + 1, p, 16);
      if (!hmac(gSecret, kKeyBytes, msg, 17, expect) || !constantTimeEqual(expect, p + 16, 32)) {
        sendResponse(pipe, ST_NOT_AUTHENTICATED, reqId, nullptr, 0);
        return false;
      }
      msg[0] = 's';
      if (!hmac(gSecret, kKeyBytes, msg, 17, proof)) return false;
      gAuthed = true;
      if (!sendResponse(pipe, ST_OK, reqId, proof, 32)) return false;
      continue;
    }
    if (!gAuthed) {
      sendResponse(pipe, ST_NOT_AUTHENTICATED, reqId, nullptr, 0);
      return false;
    }

    uint8_t status = ST_BAD_REQUEST;
    std::vector<uint8_t> out;
    switch (op) {
      case OP_PING:
        out = {1 /*protocol*/, static_cast<uint8_t>(gLocked ? 1 : 0)};
        status = ST_OK;
        break;
      case OP_DERIVE:
        status = deriveOp(p, n, out);
        break;
      case OP_SEAL_DIRECT:
        status = directOp(true, p, n, out);
        break;
      case OP_OPEN_DIRECT:
        status = directOp(false, p, n, out);
        break;
      case OP_DUP:
      case OP_IMPORT_KEY: {
        uint8_t dupKey[kKeyBytes];
        if (op == OP_DUP) {
          // Lease: a second slot holding a copy of an existing key, so it outlives a revoke of the original.
          if (n != 8) break;
          auto src = gHandles.find(rd64(p));
          if (src == gHandles.end()) {
            status = ST_NO_HANDLE;
            break;
          }
          std::memcpy(dupKey, gSlab + src->second * kKeyBytes, kKeyBytes);
          p = dupKey;
          n = kKeyBytes;
        }
        if (n != kKeyBytes) break;
        if (gFree.empty()) {
          status = ST_INTERNAL;
          break;
        }
        uint64_t h = 0;
        do {
          if (!randomBytes(&h, sizeof(h))) {
            status = ST_INTERNAL;
            h = 0;
            break;
          }
        } while (h == 0 || gHandles.count(h));
        if (!h) break;
        size_t slot = gFree.back();
        gFree.pop_back();
        std::memcpy(gSlab + slot * kKeyBytes, p, kKeyBytes);
        gHandles[h] = slot;
        out.resize(8);
        wr64(out.data(), h);
        status = ST_OK;
        SecureZeroMemory(dupKey, sizeof(dupKey));
        break;
      }
      case OP_REVOKE: {
        if (n != 8) break;
        auto it = gHandles.find(rd64(p));
        if (it == gHandles.end()) {
          status = ST_OK;  // revoking an unknown/already revoked handle is a no-op
          break;
        }
        if (gCache.handle == it->first) dropCache();
        SecureZeroMemory(gSlab + it->second * kKeyBytes, kKeyBytes);
        gFree.push_back(it->second);
        gHandles.erase(it);
        status = ST_OK;
        break;
      }
      case OP_SEAL_CHUNK:
        status = chunkOp(true, p, n, out);
        break;
      case OP_OPEN_CHUNK:
        status = chunkOp(false, p, n, out);
        break;
      default:
        break;
    }
    bool sent = sendResponse(pipe, status, reqId, out.data(), status == ST_OK ? out.size() : 0);
    if (!out.empty()) SecureZeroMemory(out.data(), out.size());
    if (!sent) return false;
  }
}

DWORD WINAPI watchParent(LPVOID param) {
  WaitForSingleObject(static_cast<HANDLE>(param), INFINITE);
  wipeAll();
  ExitProcess(3);
}

std::wstring currentUserSddl() {
  HANDLE token = nullptr;
  if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &token)) return L"";
  DWORD need = 0;
  GetTokenInformation(token, TokenUser, nullptr, 0, &need);
  std::vector<uint8_t> buf(need);
  std::wstring result;
  if (GetTokenInformation(token, TokenUser, buf.data(), need, &need)) {
    LPWSTR sid = nullptr;
    if (ConvertSidToStringSidW(reinterpret_cast<TOKEN_USER*>(buf.data())->User.Sid, &sid)) {
      // Protected DACL: generic-all for the current user only. No SYSTEM/Administrators entry, so another user's
      // processes cannot open it; same-user callers are further restricted by the PID check below.
      result = std::wstring(L"D:P(A;;GA;;;") + sid + L")";
      LocalFree(sid);
    }
  }
  CloseHandle(token);
  return result;
}

bool validName(const std::string& s) {
  if (s.size() < 16 || s.size() > 64) return false;
  for (char c : s)
    if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false;
  return true;
}

}  // namespace

int wmain(int argc, wchar_t** argv) {
  std::string name;
  DWORD parentPid = 0;
  for (int i = 1; i + 1 < argc; i += 2) {
    std::wstring a = argv[i];
    std::wstring v = argv[i + 1];
    if (a == L"--pipe") {
      for (wchar_t c : v) name.push_back(c < 128 ? static_cast<char>(c) : '?');  // validName rejects '?'
    }
    else if (a == L"--parent") parentPid = static_cast<DWORD>(_wtoi(v.c_str()));
  }
  if (!validName(name) || !parentPid) {
    std::fprintf(stderr, "usage: mm-vault --pipe <16-64 hex> --parent <pid>\n");
    return 2;
  }
  if (BCryptOpenAlgorithmProvider(&gAes, BCRYPT_AES_ALGORITHM, nullptr, 0) < 0 ||
      BCryptSetProperty(gAes, BCRYPT_CHAINING_MODE, reinterpret_cast<PUCHAR>(const_cast<wchar_t*>(BCRYPT_CHAIN_MODE_GCM)), sizeof(BCRYPT_CHAIN_MODE_GCM), 0) < 0 ||
      BCryptOpenAlgorithmProvider(&gHmac, BCRYPT_SHA256_ALGORITHM, nullptr, BCRYPT_ALG_HANDLE_HMAC_FLAG) < 0) {
    std::fprintf(stderr, "crypto provider unavailable\n");
    return 4;
  }

  gSlab = static_cast<uint8_t*>(VirtualAlloc(nullptr, kMaxKeys * kKeyBytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE));
  if (!gSlab) return 4;
  gLocked = VirtualLock(gSlab, kMaxKeys * kKeyBytes) != FALSE;
  for (size_t i = kMaxKeys; i-- > 0;) gFree.push_back(i);

  // The per-launch secret arrives on stdin (not argv: argv is readable by other same-user processes).
  if (!readExact(GetStdHandle(STD_INPUT_HANDLE), gSecret, kKeyBytes)) return 5;

  HANDLE parent = OpenProcess(SYNCHRONIZE, FALSE, parentPid);
  if (!parent) return 6;
  CreateThread(nullptr, 0, watchParent, parent, 0, nullptr);

  PSECURITY_DESCRIPTOR sd = nullptr;
  std::wstring sddl = currentUserSddl();
  if (sddl.empty() || !ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl.c_str(), SDDL_REVISION_1, &sd, nullptr)) return 7;
  SECURITY_ATTRIBUTES sa{sizeof(sa), sd, FALSE};
  std::wstring pipeName = L"\\\\.\\pipe\\mm-vault-" + std::wstring(name.begin(), name.end());
  // FIRST_PIPE_INSTANCE: creation fails if anything already owns the name (no squatting); one instance, local only.
  HANDLE pipe = CreateNamedPipeW(pipeName.c_str(), PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE, PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS, 1, 1u << 20, 1u << 20, 0, &sa);
  LocalFree(sd);
  if (pipe == INVALID_HANDLE_VALUE) return 8;
  std::fputs("ready\n", stdout);
  std::fflush(stdout);

  int code = 0;
  if (!ConnectNamedPipe(pipe, nullptr) && GetLastError() != ERROR_PIPE_CONNECTED) code = 9;
  else {
    ULONG clientPid = 0;
    // Only the launching process may talk to us; the HELLO proof then confirms it holds the stdin secret.
    if (!GetNamedPipeClientProcessId(pipe, &clientPid) || clientPid != parentPid) code = 10;
    else serve(pipe);
  }
  wipeAll();
  CloseHandle(pipe);
  return code;
}
