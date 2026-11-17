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

enum Op : uint8_t { OP_HELLO = 1, OP_PING = 2, OP_IMPORT_KEY = 3, OP_REVOKE = 4, OP_SEAL_CHUNK = 5, OP_OPEN_CHUNK = 6, OP_DERIVE = 7, OP_SEAL_DIRECT = 8, OP_OPEN_DIRECT = 9, OP_DUP = 10, OP_KDF = 11, OP_WRAP = 12, OP_GENERATE = 13, OP_TEST_SLAB_SCAN = 14 };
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

// Session wrap: the slab never holds a key in the clear. Each slot stores key XOR HMAC(gSession, nonce) with a fresh
// random 16-byte nonce per store; an operation unwraps into a stack buffer (slotLoad) and the caller wipes it. gSession is
// random per vault launch and lives outside the slab. A slab dump alone therefore reveals no key.
uint8_t gSession[kKeyBytes];
uint8_t gNonce[kMaxKeys][16];

bool slotLoad(size_t slot, uint8_t out[kKeyBytes]) {
  uint8_t pad[32];
  if (!hmac(gSession, kKeyBytes, gNonce[slot], 16, pad)) return false;
  for (size_t i = 0; i < kKeyBytes; i++) out[i] = static_cast<uint8_t>(gSlab[slot * kKeyBytes + i] ^ pad[i]);
  SecureZeroMemory(pad, sizeof(pad));
  return true;
}

bool slotStore(size_t slot, const uint8_t key[kKeyBytes]) {
  uint8_t pad[32];
  if (!randomBytes(gNonce[slot], 16) || !hmac(gSession, kKeyBytes, gNonce[slot], 16, pad)) return false;
  for (size_t i = 0; i < kKeyBytes; i++) gSlab[slot * kKeyBytes + i] = static_cast<uint8_t>(key[i] ^ pad[i]);
  SecureZeroMemory(pad, sizeof(pad));
  return true;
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
  uint8_t fk[32], dk[kKeyBytes];
  if (!slotLoad(slot, dk)) return nullptr;
  bool fkOk = fileKey(dk, fid, fidLen, fk);
  SecureZeroMemory(dk, sizeof(dk));
  if (!fkOk) return nullptr;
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
  SecureZeroMemory(gSession, sizeof(gSession));
  SecureZeroMemory(gNonce, sizeof(gNonce));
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
  uint8_t dk[kKeyBytes];
  if (!slotLoad(it->second, dk)) return ST_INTERNAL;
  bool ok = hkdf(dk, p + 12, saltLen, p + 12 + saltLen, n - 12 - saltLen, out.data(), length);
  SecureZeroMemory(dk, sizeof(dk));
  return ok ? ST_OK : ST_INTERNAL;
}

// Direct payload (MMENC1: AES-256-GCM under the domain key itself, no AAD): u64 handle | nonce(12) | data
uint8_t directOp(bool seal, const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 8 + kNonceBytes) return ST_BAD_REQUEST;
  auto it = gHandles.find(rd64(p));
  if (it == gHandles.end()) return ST_NO_HANDLE;
  BCRYPT_KEY_HANDLE k = nullptr;
  uint8_t dk[kKeyBytes];
  if (!slotLoad(it->second, dk)) return ST_INTERNAL;
  bool gen = BCryptGenerateSymmetricKey(gAes, &k, nullptr, 0, dk, kKeyBytes, 0) >= 0;
  SecureZeroMemory(dk, sizeof(dk));
  if (!gen) return ST_INTERNAL;
  bool authFail = false;
  bool ok = gcm(seal, k, p + 8, nullptr, 0, p + 8 + kNonceBytes, n - 8 - kNonceBytes, out, authFail);
  BCryptDestroyKey(k);
  return ok ? ST_OK : authFail ? ST_AUTH_FAIL : ST_BAD_REQUEST;
}

// ---- Password KDFs (own implementations of RFC 9106 Argon2id and RFC 7914 scrypt; no third-party code) ----
// Both run on the control thread of this process only. Scratch memory holds password-derived material and is wiped
// before return; it is not VirtualLock'd (tens of MiB exceed the default working-set quota), a documented residual risk.

inline uint64_t rotr64(uint64_t x, int n) { return (x >> n) | (x << (64 - n)); }
inline uint32_t rotl32(uint32_t x, int n) { return (x << n) | (x >> (32 - n)); }

const uint64_t kB2Iv[8] = {0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL, 0x3c6ef372fe94f82bULL, 0xa54ff53a5f1d36f1ULL,
                           0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL, 0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL};
const uint8_t kB2Sigma[12][16] = {
    {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15}, {14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3},
    {11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4}, {7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8},
    {9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13}, {2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9},
    {12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11}, {13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10},
    {6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5}, {10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0},
    {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15}, {14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3}};

void b2Compress(uint64_t h[8], const uint8_t block[128], uint64_t t, bool last) {
  uint64_t m[16], v[16];
  std::memcpy(m, block, 128);
  for (int i = 0; i < 8; i++) {
    v[i] = h[i];
    v[i + 8] = kB2Iv[i];
  }
  v[12] ^= t;
  if (last) v[14] = ~v[14];
  auto g = [&](int a, int b, int c, int d, uint64_t x, uint64_t y) {
    v[a] = v[a] + v[b] + x;
    v[d] = rotr64(v[d] ^ v[a], 32);
    v[c] = v[c] + v[d];
    v[b] = rotr64(v[b] ^ v[c], 24);
    v[a] = v[a] + v[b] + y;
    v[d] = rotr64(v[d] ^ v[a], 16);
    v[c] = v[c] + v[d];
    v[b] = rotr64(v[b] ^ v[c], 63);
  };
  for (int r = 0; r < 12; r++) {
    const uint8_t* s = kB2Sigma[r];
    g(0, 4, 8, 12, m[s[0]], m[s[1]]);
    g(1, 5, 9, 13, m[s[2]], m[s[3]]);
    g(2, 6, 10, 14, m[s[4]], m[s[5]]);
    g(3, 7, 11, 15, m[s[6]], m[s[7]]);
    g(0, 5, 10, 15, m[s[8]], m[s[9]]);
    g(1, 6, 11, 12, m[s[10]], m[s[11]]);
    g(2, 7, 8, 13, m[s[12]], m[s[13]]);
    g(3, 4, 9, 14, m[s[14]], m[s[15]]);
  }
  for (int i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
  SecureZeroMemory(m, sizeof(m));
  SecureZeroMemory(v, sizeof(v));
}

// Unkeyed BLAKE2b, 1 <= outLen <= 64. `out` may alias `in`: the input is consumed before the digest is written.
void blake2b(uint8_t* out, size_t outLen, const uint8_t* in, size_t inLen) {
  uint64_t h[8];
  std::memcpy(h, kB2Iv, sizeof(h));
  h[0] ^= 0x01010000ULL ^ outLen;
  size_t off = 0;
  while (inLen - off > 128) {
    b2Compress(h, in + off, off + 128, false);
    off += 128;
  }
  uint8_t last[128] = {0};
  if (inLen - off) std::memcpy(last, in + off, inLen - off);
  b2Compress(h, last, inLen, true);
  uint8_t full[64];
  std::memcpy(full, h, 64);
  std::memcpy(out, full, outLen);
  SecureZeroMemory(full, sizeof(full));
  SecureZeroMemory(last, sizeof(last));
  SecureZeroMemory(h, sizeof(h));
}

void putLe32(std::vector<uint8_t>& v, uint32_t x) {
  for (int i = 0; i < 4; i++) v.push_back(static_cast<uint8_t>(x >> (8 * i)));
}

// Argon2 H': variable-length hash (RFC 9106 section 3.3).
void blake2bLong(uint8_t* out, size_t outLen, const uint8_t* in, size_t inLen) {
  std::vector<uint8_t> msg;
  putLe32(msg, static_cast<uint32_t>(outLen));
  msg.insert(msg.end(), in, in + inLen);
  if (outLen <= 64) {
    blake2b(out, outLen, msg.data(), msg.size());
  } else {
    uint8_t v[64];
    blake2b(v, 64, msg.data(), msg.size());
    std::memcpy(out, v, 32);
    size_t pos = 32, remaining = outLen - 32;
    while (remaining > 64) {
      blake2b(v, 64, v, 64);
      std::memcpy(out + pos, v, 32);
      pos += 32;
      remaining -= 32;
    }
    blake2b(v, remaining, v, 64);
    std::memcpy(out + pos, v, remaining);
    SecureZeroMemory(v, sizeof(v));
  }
  SecureZeroMemory(msg.data(), msg.size());
}

inline uint64_t fBlaMka(uint64_t x, uint64_t y) { return x + y + 2 * (static_cast<uint64_t>(static_cast<uint32_t>(x)) * static_cast<uint32_t>(y)); }

inline void argonG(uint64_t& a, uint64_t& b, uint64_t& c, uint64_t& d) {
  a = fBlaMka(a, b);
  d = rotr64(d ^ a, 32);
  c = fBlaMka(c, d);
  b = rotr64(b ^ c, 24);
  a = fBlaMka(a, b);
  d = rotr64(d ^ a, 16);
  c = fBlaMka(c, d);
  b = rotr64(b ^ c, 63);
}

inline void argonRound(uint64_t* v0, uint64_t* v1, uint64_t* v2, uint64_t* v3, uint64_t* v4, uint64_t* v5, uint64_t* v6, uint64_t* v7,
                       uint64_t* v8, uint64_t* v9, uint64_t* v10, uint64_t* v11, uint64_t* v12, uint64_t* v13, uint64_t* v14, uint64_t* v15) {
  argonG(*v0, *v4, *v8, *v12);
  argonG(*v1, *v5, *v9, *v13);
  argonG(*v2, *v6, *v10, *v14);
  argonG(*v3, *v7, *v11, *v15);
  argonG(*v0, *v5, *v10, *v15);
  argonG(*v1, *v6, *v11, *v12);
  argonG(*v2, *v7, *v8, *v13);
  argonG(*v3, *v4, *v9, *v14);
}

// Argon2 compression G(X, Y); with xorInto the result is XORed into `out` (passes after the first, version 0x13).
void argonFill(const uint64_t* x, const uint64_t* y, uint64_t* out, bool xorInto) {
  uint64_t r[128], z[128];
  for (int i = 0; i < 128; i++) z[i] = r[i] = x[i] ^ y[i];
  for (int i = 0; i < 8; i++) {
    uint64_t* q = z + 16 * i;
    argonRound(q, q + 1, q + 2, q + 3, q + 4, q + 5, q + 6, q + 7, q + 8, q + 9, q + 10, q + 11, q + 12, q + 13, q + 14, q + 15);
  }
  for (int i = 0; i < 8; i++) {
    uint64_t* q = z + 2 * i;
    argonRound(q, q + 1, q + 16, q + 17, q + 32, q + 33, q + 48, q + 49, q + 64, q + 65, q + 80, q + 81, q + 96, q + 97, q + 112, q + 113);
  }
  for (int i = 0; i < 128; i++) out[i] = (xorInto ? out[i] : 0) ^ z[i] ^ r[i];
  SecureZeroMemory(r, sizeof(r));
  SecureZeroMemory(z, sizeof(z));
}

// Argon2id v1.3, 32-byte tag. `key` is the optional secret value K (hash-wasm's `secret`); no associated data.
bool argon2id(const uint8_t* pw, size_t pwLen, const uint8_t* salt, size_t saltLen, const uint8_t* key, size_t keyLen, uint32_t m, uint32_t t,
              uint32_t p, uint8_t out[32]) {
  const uint32_t mPrime = 4 * p * (m / (4 * p));
  const uint32_t laneLen = mPrime / p;
  const uint32_t segLen = laneLen / 4;
  std::vector<uint64_t> mem;
  try {
    mem.assign(static_cast<size_t>(mPrime) * 128, 0);
  } catch (...) {
    return false;
  }
  std::vector<uint8_t> in;
  putLe32(in, p);
  putLe32(in, 32);
  putLe32(in, m);
  putLe32(in, t);
  putLe32(in, 0x13);
  putLe32(in, 2);
  putLe32(in, static_cast<uint32_t>(pwLen));
  in.insert(in.end(), pw, pw + pwLen);
  putLe32(in, static_cast<uint32_t>(saltLen));
  in.insert(in.end(), salt, salt + saltLen);
  putLe32(in, static_cast<uint32_t>(keyLen));
  in.insert(in.end(), key, key + keyLen);
  putLe32(in, 0);
  uint8_t h0[72];
  blake2b(h0, 64, in.data(), in.size());
  SecureZeroMemory(in.data(), in.size());
  auto blk = [&](uint32_t lane, uint32_t col) { return mem.data() + (static_cast<size_t>(lane) * laneLen + col) * 128; };
  for (uint32_t l = 0; l < p; l++) {
    for (uint32_t i = 0; i < 2; i++) {
      std::memcpy(h0 + 64, &i, 4);
      std::memcpy(h0 + 68, &l, 4);
      blake2bLong(reinterpret_cast<uint8_t*>(blk(l, i)), 1024, h0, 72);
    }
  }
  for (uint32_t pass = 0; pass < t; pass++) {
    for (uint32_t slice = 0; slice < 4; slice++) {
      for (uint32_t lane = 0; lane < p; lane++) {
        const bool independent = pass == 0 && slice < 2;
        uint64_t zin[128] = {0}, addr[128] = {0}, zero[128] = {0};
        if (independent) {
          zin[0] = pass;
          zin[1] = lane;
          zin[2] = slice;
          zin[3] = mPrime;
          zin[4] = t;
          zin[5] = 2;
        }
        auto nextAddresses = [&]() {
          zin[6]++;
          uint64_t tmp[128];
          argonFill(zero, zin, tmp, false);
          argonFill(zero, tmp, addr, false);
        };
        uint32_t start = 0;
        if (pass == 0 && slice == 0) {
          start = 2;
          if (independent) nextAddresses();
        }
        for (uint32_t idx = start; idx < segLen; idx++) {
          const uint32_t col = slice * segLen + idx;
          const uint32_t prevCol = col == 0 ? laneLen - 1 : col - 1;
          const uint64_t* prev = blk(lane, prevCol);
          uint64_t rnd;
          if (independent) {
            if (idx % 128 == 0) nextAddresses();
            rnd = addr[idx % 128];
          } else {
            rnd = prev[0];
          }
          const uint32_t j1 = static_cast<uint32_t>(rnd), j2 = static_cast<uint32_t>(rnd >> 32);
          const uint32_t refLane = (pass == 0 && slice == 0) ? lane : j2 % p;
          const bool same = refLane == lane;
          int64_t area;
          if (pass == 0) {
            if (slice == 0) area = static_cast<int64_t>(idx) - 1;
            else if (same) area = static_cast<int64_t>(slice) * segLen + idx - 1;
            else area = static_cast<int64_t>(slice) * segLen + (idx == 0 ? -1 : 0);
          } else {
            if (same) area = static_cast<int64_t>(laneLen) - segLen + idx - 1;
            else area = static_cast<int64_t>(laneLen) - segLen + (idx == 0 ? -1 : 0);
          }
          uint64_t rel = j1;
          rel = (rel * rel) >> 32;
          rel = static_cast<uint64_t>(area) - 1 - ((static_cast<uint64_t>(area) * rel) >> 32);
          const uint64_t startPos = pass != 0 ? (slice == 3 ? 0 : static_cast<uint64_t>(slice + 1) * segLen) : 0;
          const uint32_t refCol = static_cast<uint32_t>((startPos + rel) % laneLen);
          argonFill(prev, blk(refLane, refCol), blk(lane, col), pass != 0);
        }
        SecureZeroMemory(zin, sizeof(zin));
        SecureZeroMemory(addr, sizeof(addr));
      }
    }
  }
  uint64_t fin[128];
  std::memcpy(fin, blk(0, laneLen - 1), sizeof(fin));
  for (uint32_t l = 1; l < p; l++) {
    const uint64_t* b = blk(l, laneLen - 1);
    for (int i = 0; i < 128; i++) fin[i] ^= b[i];
  }
  blake2bLong(out, 32, reinterpret_cast<uint8_t*>(fin), 1024);
  SecureZeroMemory(fin, sizeof(fin));
  SecureZeroMemory(h0, sizeof(h0));
  SecureZeroMemory(mem.data(), mem.size() * sizeof(uint64_t));
  return true;
}

// PBKDF2-HMAC-SHA256 with a single iteration (all scrypt needs), built on the existing CNG HMAC.
bool pbkdf2One(const uint8_t* pw, size_t pwLen, const uint8_t* salt, size_t saltLen, uint8_t* out, size_t outLen) {
  std::vector<uint8_t> msg(saltLen + 4);
  if (saltLen) std::memcpy(msg.data(), salt, saltLen);
  for (uint32_t i = 1; (i - 1) * 32 < outLen; i++) {
    msg[saltLen] = static_cast<uint8_t>(i >> 24);
    msg[saltLen + 1] = static_cast<uint8_t>(i >> 16);
    msg[saltLen + 2] = static_cast<uint8_t>(i >> 8);
    msg[saltLen + 3] = static_cast<uint8_t>(i);
    uint8_t t[32];
    if (!hmac(pw, pwLen, msg.data(), msg.size(), t)) return false;
    size_t take = outLen - (i - 1) * 32 < 32 ? outLen - (i - 1) * 32 : 32;
    std::memcpy(out + (i - 1) * 32, t, take);
  }
  return true;
}

void salsa8(uint32_t b[16]) {
  uint32_t x[16];
  std::memcpy(x, b, 64);
  for (int i = 0; i < 8; i += 2) {
    x[4] ^= rotl32(x[0] + x[12], 7);   x[8] ^= rotl32(x[4] + x[0], 9);
    x[12] ^= rotl32(x[8] + x[4], 13);  x[0] ^= rotl32(x[12] + x[8], 18);
    x[9] ^= rotl32(x[5] + x[1], 7);    x[13] ^= rotl32(x[9] + x[5], 9);
    x[1] ^= rotl32(x[13] + x[9], 13);  x[5] ^= rotl32(x[1] + x[13], 18);
    x[14] ^= rotl32(x[10] + x[6], 7);  x[2] ^= rotl32(x[14] + x[10], 9);
    x[6] ^= rotl32(x[2] + x[14], 13);  x[10] ^= rotl32(x[6] + x[2], 18);
    x[3] ^= rotl32(x[15] + x[11], 7);  x[7] ^= rotl32(x[3] + x[15], 9);
    x[11] ^= rotl32(x[7] + x[3], 13);  x[15] ^= rotl32(x[11] + x[7], 18);
    x[1] ^= rotl32(x[0] + x[3], 7);    x[2] ^= rotl32(x[1] + x[0], 9);
    x[3] ^= rotl32(x[2] + x[1], 13);   x[0] ^= rotl32(x[3] + x[2], 18);
    x[6] ^= rotl32(x[5] + x[4], 7);    x[7] ^= rotl32(x[6] + x[5], 9);
    x[4] ^= rotl32(x[7] + x[6], 13);   x[5] ^= rotl32(x[4] + x[7], 18);
    x[11] ^= rotl32(x[10] + x[9], 7);  x[8] ^= rotl32(x[11] + x[10], 9);
    x[9] ^= rotl32(x[8] + x[11], 13);  x[10] ^= rotl32(x[9] + x[8], 18);
    x[12] ^= rotl32(x[15] + x[14], 7); x[13] ^= rotl32(x[12] + x[15], 9);
    x[14] ^= rotl32(x[13] + x[12], 13); x[15] ^= rotl32(x[14] + x[13], 18);
  }
  for (int i = 0; i < 16; i++) b[i] += x[i];
  SecureZeroMemory(x, sizeof(x));
}

void scryptBlockMix(uint32_t* b, uint32_t* y, uint32_t r) {
  uint32_t x[16];
  std::memcpy(x, b + (2 * r - 1) * 16, 64);
  for (uint32_t i = 0; i < 2 * r; i++) {
    for (int k = 0; k < 16; k++) x[k] ^= b[i * 16 + k];
    salsa8(x);
    std::memcpy(y + ((i & 1) ? (r + i / 2) : (i / 2)) * 16, x, 64);
  }
  std::memcpy(b, y, 128 * r);
  SecureZeroMemory(x, sizeof(x));
}

// scrypt (RFC 7914) -> 32 bytes. N a power of two; the caller bounds N, r, p.
bool scrypt32(const uint8_t* pw, size_t pwLen, const uint8_t* salt, size_t saltLen, uint32_t N, uint32_t r, uint32_t p, uint8_t out[32]) {
  const size_t blockBytes = 128 * static_cast<size_t>(r);
  std::vector<uint8_t> b(blockBytes * p);
  std::vector<uint32_t> v, y(32 * r), x;
  try {
    v.assign(static_cast<size_t>(N) * 32 * r, 0);
  } catch (...) {
    return false;
  }
  bool ok = pbkdf2One(pw, pwLen, salt, saltLen, b.data(), b.size());
  for (uint32_t blockIdx = 0; ok && blockIdx < p; blockIdx++) {
    x.assign(32 * r, 0);
    std::memcpy(x.data(), b.data() + blockIdx * blockBytes, blockBytes);
    for (uint32_t i = 0; i < N; i++) {
      std::memcpy(v.data() + static_cast<size_t>(i) * 32 * r, x.data(), blockBytes);
      scryptBlockMix(x.data(), y.data(), r);
    }
    for (uint32_t i = 0; i < N; i++) {
      uint32_t j = x[(2 * r - 1) * 16] & (N - 1);
      const uint32_t* vj = v.data() + static_cast<size_t>(j) * 32 * r;
      for (uint32_t k = 0; k < 32 * r; k++) x[k] ^= vj[k];
      scryptBlockMix(x.data(), y.data(), r);
    }
    std::memcpy(b.data() + blockIdx * blockBytes, x.data(), blockBytes);
  }
  if (ok) ok = pbkdf2One(pw, pwLen, b.data(), b.size(), out, 32);
  SecureZeroMemory(b.data(), b.size());
  if (!v.empty()) SecureZeroMemory(v.data(), v.size() * 4);
  SecureZeroMemory(y.data(), y.size() * 4);
  if (!x.empty()) SecureZeroMemory(x.data(), x.size() * 4);
  return ok;
}

// Moves a 32-byte key into a fresh slab slot; reply = u64 handle.
uint8_t adoptKey(const uint8_t* key, std::vector<uint8_t>& out) {
  if (gFree.empty()) return ST_INTERNAL;
  uint64_t h = 0;
  do {
    if (!randomBytes(&h, sizeof(h))) return ST_INTERNAL;
  } while (h == 0 || gHandles.count(h));
  size_t slot = gFree.back();
  if (!slotStore(slot, key)) return ST_INTERNAL;
  gFree.pop_back();
  gHandles[h] = slot;
  out.resize(8);
  wr64(out.data(), h);
  return ST_OK;
}

// KDF payload: u8 alg (1 scrypt, 2 argon2id) | u32 a | u32 b | u32 c | u16 pwLen | pw | u16 saltLen | salt | context.
// scrypt: a=N b=r c=p (context must be empty). argon2id: a=m KiB b=t c=p, context = secret K. The derived 32-byte key
// is stored in the vault and only its handle is returned. Limits mirror kdf.ts isAcceptedArgon2 / LEGACY_SCRYPT.
uint8_t kdfOp(const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 1 + 12 + 2) return ST_BAD_REQUEST;
  const uint8_t alg = p[0];
  const uint32_t a = rd32(p + 1), b = rd32(p + 5), c = rd32(p + 9);
  size_t at = 13;
  auto field = [&](const uint8_t*& ptr, size_t& len) {
    if (at + 2 > n) return false;
    len = rd16(p + at);
    at += 2;
    if (at + len > n) return false;
    ptr = p + at;
    at += len;
    return true;
  };
  const uint8_t *pw, *salt;
  size_t pwLen, saltLen;
  if (!field(pw, pwLen) || !field(salt, saltLen)) return ST_BAD_REQUEST;
  const uint8_t* ctx = p + at;
  const size_t ctxLen = n - at;
  uint8_t key[kKeyBytes];
  bool ok = false;
  if (alg == 2) {
    const uint32_t m = a, t = b, par = c;
    if (par < 1 || par > 4 || t < 1 || t > 10 || m < 8 * par || m > 262144 || static_cast<uint64_t>(m) * t * par > 1048576 || saltLen < 8) return ST_BAD_REQUEST;
    ok = argon2id(pw, pwLen, salt, saltLen, ctx, ctxLen, m, t, par, key);
  } else if (alg == 1) {
    const uint32_t N = a, r = b, par = c;
    if (ctxLen || N < 2 || (N & (N - 1)) || r < 1 || r > 32 || par < 1 || par > 4 || 128ull * N * r > 64ull * 1024 * 1024) return ST_BAD_REQUEST;
    ok = scrypt32(pw, pwLen, salt, saltLen, N, r, par, key);
  } else {
    return ST_BAD_REQUEST;
  }
  uint8_t status = ok ? adoptKey(key, out) : ST_INTERNAL;
  SecureZeroMemory(key, sizeof(key));
  return status;
}

// WRAP payload: u8 mode (0 unwrap, 1 wrap) | u64 kekHandle | iv(12) | u16 aadLen | aad | data.
// unwrap: data = ciphertext||tag of a 32-byte key; the opened key is adopted into the slab and only its handle returns.
// wrap: data = u64 handle of the key to wrap; reply = ciphertext||tag. The wrapped key never crosses the pipe in the clear.
uint8_t wrapOp(const uint8_t* p, size_t n, std::vector<uint8_t>& out) {
  if (n < 1 + 8 + kNonceBytes + 2) return ST_BAD_REQUEST;
  const uint8_t mode = p[0];
  if (mode > 1) return ST_BAD_REQUEST;
  auto kek = gHandles.find(rd64(p + 1));
  if (kek == gHandles.end()) return ST_NO_HANDLE;
  const uint8_t* iv = p + 9;
  const size_t aadLen = rd16(p + 9 + kNonceBytes);
  size_t at = 9 + kNonceBytes + 2;
  if (at + aadLen > n) return ST_BAD_REQUEST;
  const uint8_t* aad = p + at;
  at += aadLen;
  const uint8_t* data = p + at;
  const size_t dataLen = n - at;
  uint8_t plain[kKeyBytes];
  const uint8_t* in = data;
  size_t inLen = dataLen;
  if (mode == 1) {
    if (dataLen != 8) return ST_BAD_REQUEST;
    auto src = gHandles.find(rd64(data));
    if (src == gHandles.end()) return ST_NO_HANDLE;
    if (!slotLoad(src->second, plain)) return ST_INTERNAL;
    in = plain;
    inLen = kKeyBytes;
  } else if (dataLen != kKeyBytes + kTagBytes) {
    return ST_BAD_REQUEST;
  }
  BCRYPT_KEY_HANDLE k = nullptr;
  uint8_t kekPlain[kKeyBytes];
  if (!slotLoad(kek->second, kekPlain)) {
    SecureZeroMemory(plain, sizeof(plain));
    return ST_INTERNAL;
  }
  bool gen = BCryptGenerateSymmetricKey(gAes, &k, nullptr, 0, kekPlain, kKeyBytes, 0) >= 0;
  SecureZeroMemory(kekPlain, sizeof(kekPlain));
  if (!gen) {
    SecureZeroMemory(plain, sizeof(plain));
    return ST_INTERNAL;
  }
  std::vector<uint8_t> res;
  bool authFail = false;
  bool ok = gcm(mode == 1, k, iv, aad, aadLen, in, inLen, res, authFail);
  BCryptDestroyKey(k);
  SecureZeroMemory(plain, sizeof(plain));
  if (!ok) return authFail ? ST_AUTH_FAIL : ST_BAD_REQUEST;
  if (mode == 1) {
    out = res;
    return ST_OK;
  }
  uint8_t status = res.size() == kKeyBytes ? adoptKey(res.data(), out) : ST_BAD_REQUEST;
  SecureZeroMemory(res.data(), res.size());
  return status;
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
        // Test hook (can only crash this process, never read anything): proves the crash handler wipes and exits.
        if (GetEnvironmentVariableW(L"MM_VAULT_TEST_CRASH", nullptr, 0) > 0) *static_cast<volatile int*>(nullptr) = 1;
        out = {1 /*protocol*/, static_cast<uint8_t>(gLocked ? 1 : 0)};
        status = ST_OK;
        break;
      case OP_TEST_SLAB_SCAN: {
        // Test hook, only with MM_VAULT_TEST_SLAB set: reports whether the 32 given bytes occur anywhere in the slab.
        // Reveals one bit about a key the caller already holds; proves keys are wrapped between operations.
        if (n != kKeyBytes || GetEnvironmentVariableW(L"MM_VAULT_TEST_SLAB", nullptr, 0) == 0) break;
        bool found = false;
        for (size_t i = 0; i + kKeyBytes <= kMaxKeys * kKeyBytes && !found; i++) found = std::memcmp(gSlab + i, p, kKeyBytes) == 0;
        out = {static_cast<uint8_t>(found ? 1 : 0)};
        status = ST_OK;
        break;
      }
      case OP_DERIVE:
        status = deriveOp(p, n, out);
        break;
      case OP_KDF:
        status = kdfOp(p, n, out);
        break;
      case OP_WRAP:
        status = wrapOp(p, n, out);
        break;
      case OP_SEAL_DIRECT:
        status = directOp(true, p, n, out);
        break;
      case OP_OPEN_DIRECT:
        status = directOp(false, p, n, out);
        break;
      case OP_DUP:
      case OP_IMPORT_KEY:
      case OP_GENERATE: {
        uint8_t dupKey[kKeyBytes];
        if (op == OP_GENERATE) {
          // A fresh random domain key made inside the vault: it never exists in the control process.
          if (n != 0) break;
          if (!randomBytes(dupKey, kKeyBytes)) {
            status = ST_INTERNAL;
            break;
          }
          p = dupKey;
          n = kKeyBytes;
        } else if (op == OP_DUP) {
          // Lease: a second slot holding a copy of an existing key, so it outlives a revoke of the original.
          if (n != 8) break;
          auto src = gHandles.find(rd64(p));
          if (src == gHandles.end()) {
            status = ST_NO_HANDLE;
            break;
          }
          if (!slotLoad(src->second, dupKey)) {
            status = ST_INTERNAL;
            break;
          }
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
        if (!slotStore(slot, p)) {
          status = ST_INTERNAL;
          SecureZeroMemory(dupKey, sizeof(dupKey));
          break;
        }
        gFree.pop_back();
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

// Crash handling: any unhandled exception wipes the key slab FIRST and then ends the process with a fixed code,
// without MiniDumpWriteDump and with the Windows error dialog / WER report suppressed, so no dump of this process
// is produced at all (a dump would otherwise contain the key pages). A debugger-detected exit uses the same wipe.
constexpr UINT kExitCrash = 13;
constexpr UINT kExitDebugger = 12;

LONG WINAPI crashFilter(EXCEPTION_POINTERS*) {
  wipeAll();
  TerminateProcess(GetCurrentProcess(), kExitCrash);  // not ExitProcess: no DLL detach / further user code
  return EXCEPTION_EXECUTE_HANDLER;
}

void installCrashHandling() {
  SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
  SetUnhandledExceptionFilter(crashFilter);
}

// Defence in depth for crashes that reach WER despite the filter (e.g. a fault inside the filter itself): ask WER to
// leave the key slab out of any dump it writes. Resolved dynamically so the exe does not need wer.lib; failure is
// harmless because crashFilter already prevents WER from running in the normal case.
void excludeFromWerDumps(void* p, size_t n) {
  typedef HRESULT(WINAPI * Fn)(PVOID, DWORD);
  HMODULE m = LoadLibraryW(L"wer.dll");
  if (!m) return;
  Fn f = reinterpret_cast<Fn>(reinterpret_cast<void*>(GetProcAddress(m, "WerRegisterExcludedMemory")));
  if (f) f(p, static_cast<DWORD>(n));
}

typedef LONG(NTAPI* NtQueryInformationProcessFn)(HANDLE, ULONG, PVOID, ULONG, PULONG);

bool debuggerAttached() {
  if (IsDebuggerPresent()) return true;
  BOOL remote = FALSE;
  if (CheckRemoteDebuggerPresent(GetCurrentProcess(), &remote) && remote) return true;
  static NtQueryInformationProcessFn nq = reinterpret_cast<NtQueryInformationProcessFn>(
      reinterpret_cast<void*>(GetProcAddress(GetModuleHandleW(L"ntdll.dll"), "NtQueryInformationProcess")));
  if (nq) {
    ULONG_PTR port = 0;  // ProcessDebugPort = 7
    if (nq(GetCurrentProcess(), 7, &port, sizeof(port), nullptr) >= 0 && port != 0) return true;
  }
  return false;
}

// Speed bump, not a guarantee (a debugger can hide itself from these checks): attaching a debugger to the vault
// wipes the keys and ends the process, which the app treats as a locked vault.
DWORD WINAPI watchDebugger(LPVOID) {
  for (;;) {
    if (debuggerAttached()) {
      wipeAll();
      TerminateProcess(GetCurrentProcess(), kExitDebugger);
    }
    Sleep(200);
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

// Restrict who can open THIS process. Same-user processes (a compromised plugin host, FFmpeg, a renderer exploit)
// could otherwise ReadProcessMemory the key slab or DuplicateHandle our pipe. We keep only: query-limited,
// terminate (the launcher's kill path) and synchronize. Existing handles (the launcher's, from CreateProcess)
// keep the access they were granted. Residual risk: administrators/SeDebugPrivilege holders and kernel code can
// still bypass a DACL; that is outside this process boundary and documented in NO-PLAINTEXT-ON-DISK.md.
bool lockdownProcessAccess() {
  HANDLE token = nullptr;
  if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &token)) return false;
  DWORD need = 0;
  GetTokenInformation(token, TokenUser, nullptr, 0, &need);
  std::vector<uint8_t> buf(need);
  bool ok = false;
  if (GetTokenInformation(token, TokenUser, buf.data(), need, &need)) {
    LPWSTR sid = nullptr;
    if (ConvertSidToStringSidW(reinterpret_cast<TOKEN_USER*>(buf.data())->User.Sid, &sid)) {
      // 0x00101001 = SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE. No VM_READ/VM_WRITE/
      // VM_OPERATION/DUP_HANDLE/CREATE_THREAD/SET_INFORMATION/WRITE_DAC for anyone, so the DACL cannot be reopened.
      std::wstring sddl = std::wstring(L"D:P(A;;0x00101001;;;") + sid + L")";
      LocalFree(sid);
      PSECURITY_DESCRIPTOR sd = nullptr;
      if (ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl.c_str(), SDDL_REVISION_1, &sd, nullptr)) {
        ok = SetKernelObjectSecurity(GetCurrentProcess(), DACL_SECURITY_INFORMATION, sd) != FALSE;
        LocalFree(sd);
      }
    }
  }
  CloseHandle(token);
  return ok;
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
  // Fail closed: never hold keys in a process other same-user code can read.
  if (!lockdownProcessAccess()) {
    std::fprintf(stderr, "process lockdown failed\n");
    return 11;
  }
  installCrashHandling();
  if (debuggerAttached()) return kExitDebugger;  // nothing is in memory yet
  CreateThread(nullptr, 0, watchDebugger, nullptr, 0, nullptr);
  if (BCryptOpenAlgorithmProvider(&gAes, BCRYPT_AES_ALGORITHM, nullptr, 0) < 0 ||
      BCryptSetProperty(gAes, BCRYPT_CHAINING_MODE, reinterpret_cast<PUCHAR>(const_cast<wchar_t*>(BCRYPT_CHAIN_MODE_GCM)), sizeof(BCRYPT_CHAIN_MODE_GCM), 0) < 0 ||
      BCryptOpenAlgorithmProvider(&gHmac, BCRYPT_SHA256_ALGORITHM, nullptr, BCRYPT_ALG_HANDLE_HMAC_FLAG) < 0) {
    std::fprintf(stderr, "crypto provider unavailable\n");
    return 4;
  }

  gSlab = static_cast<uint8_t*>(VirtualAlloc(nullptr, kMaxKeys * kKeyBytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE));
  if (!gSlab) return 4;
  gLocked = VirtualLock(gSlab, kMaxKeys * kKeyBytes) != FALSE;
  excludeFromWerDumps(gSlab, kMaxKeys * kKeyBytes);
  for (size_t i = kMaxKeys; i-- > 0;) gFree.push_back(i);
  if (!randomBytes(gSession, kKeyBytes)) return 4;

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
