/*
 * mmenc: protocol - reads Montage Mirage MMENC2 encrypted files and decrypts them in process.
 *
 * Montage Mirage local patch for FFmpeg (libavformat). Licensed like the rest of libavformat:
 * GNU Lesser General Public License, version 2.1 or later; this file contains no GPL code and
 * adds no library dependency (Windows: CNG AES-GCM from bcrypt.dll, part of the OS).
 *
 * FFmpeg is free software; you can redistribute it and/or modify it under the terms of the
 * GNU Lesser General Public License as published by the Free Software Foundation; either
 * version 2.1 of the License, or (at your option) any later version.
 *
 * FFmpeg is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without
 * even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * Lesser General Public License for more details.
 *
 * Usage:   ffmpeg -protocol_whitelist mmenc,file -mmenc_keyfd 3 -i mmenc:<path to MMENC2 file> ...
 * Output:  ffmpeg ... -protocol_whitelist mmenc,file -mmenc_keyfd 3 -mmenc_header <96 hex chars> <muxer args> mmenc:<out>
 *
 * Writing is SEQUENTIAL ONLY: chunks are appended once and never rewritten, so no (key, nonce) pair
 * ever seals two different plaintexts. The caller (src/main/mmencOutput.ts) creates the 48-byte header
 * (fresh file id and nonce prefix) and derives the per-file key from it. A chunk is sealed only when
 * more data follows (so it is provably not the last); close seals the remainder, possibly empty, as
 * the last chunk. Any seek that is not to the current position fails with EIO, any error aborts
 * without writing the last chunk (the file then fails to open), and nothing is ever written plain.
 * Muxers must therefore not seek back (fragmented MP4, Matroska -live 1, NUT, ...).
 *
 * The 32-byte per-file AES-256 key is read once from the inherited file descriptor `keyfd`
 * (an anonymous pipe the parent passes as an extra stdio handle) and the descriptor is closed
 * at once. The key never appears on the command line, in the environment or on disk.
 *
 * Shared-key READ mode (opt-in, for the concat demuxer, which opens its entries itself and cannot pass
 * per-entry options): when the process environment has MM_MMENC_SHARED_KEYFD=<fd> and
 * MM_MMENC_SHARED_PATHS=<path>|<path>|..., an `mmenc:` open WITHOUT -mmenc_keyfd is served from one
 * 32-byte per-run domain key read once from that descriptor (closed at once). The per-file key is
 * HKDF-SHA256(ikm = domain key, salt = file id from the header, info = "mm-file-v2"), the same as
 * src/main/chunked.ts fileKey(). Only paths in the allowed set open (case-insensitive, / equals \);
 * any other path is refused with EACCES, and shared mode never writes. The domain key lives in
 * process memory only and is zeroed at exit. Without the environment variables nothing changes, and
 * -mmenc_keyfd behaves exactly as before.
 *
 * MMENC2 layout (see src/main/chunked.ts, the writer):
 *   header, 48 bytes: "MMENC2" | version 1 | log2(chunk size) | domain id (16) | file id (16) |
 *                     nonce prefix (7) | reserved (1). The whole header is the AAD of every chunk.
 *   chunks: AES-256-GCM ciphertext of `chunk size` plaintext bytes + 16-byte tag; the last chunk
 *           may be shorter or empty. Nonce = prefix(7) | chunk index (32-bit big endian) | last (0/1).
 */

#include "config.h"

#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "libavutil/avstring.h"
#include "libavutil/error.h"
#include "libavutil/mem.h"
#include "libavutil/opt.h"
#include "url.h"

#ifdef _WIN32
#include <io.h>
#include <windows.h>
#include <bcrypt.h>
#define MM_HAVE_GCM 1
#else
#include <unistd.h>
#define MM_HAVE_GCM 0
#endif

#define MM_HEADER_LEN 48
#define MM_TAG_LEN    16
#define MM_KEY_LEN    32
#define MM_NONCE_LEN  12

typedef struct MmencContext {
    const AVClass *class;
    URLContext *inner;
    int keyfd;                  /* option: inherited descriptor carrying the 32-byte file key */

    uint8_t header[MM_HEADER_LEN];
    int chunk_log2;
    int64_t chunk_size;
    int64_t chunks;
    int64_t size;               /* plaintext size */
    int64_t pos;                /* plaintext read position */
    int64_t inner_pos;          /* position of the inner file, to avoid redundant seeks */

    uint8_t *sealed;            /* one encrypted chunk read from the file */
    uint8_t *plain;             /* the decrypted chunk currently cached */
    int64_t cached;             /* index of the chunk in `plain`, -1 = none */
    int64_t cached_len;

    int shared;                 /* key comes from the process-wide per-run domain key (read only) */
    int writing;
    char *header_hex;          /* option: the 48-byte header as 96 hex characters (write only) */
    int64_t wfill;              /* plaintext bytes buffered in `plain` (write only) */
    int64_t windex;             /* index of the chunk being filled */
    int wfailed;                /* set until the header is written, and after any error */

#if MM_HAVE_GCM
    BCRYPT_ALG_HANDLE alg;
    BCRYPT_KEY_HANDLE key;
#endif
} MmencContext;

#define OFFSET(x) offsetof(MmencContext, x)
#define D AV_OPT_FLAG_DECODING_PARAM
#define E AV_OPT_FLAG_ENCODING_PARAM
static const AVOption mmenc_options[] = {
    { "mmenc_keyfd", "inherited descriptor that delivers the 32-byte file key", OFFSET(keyfd),
      AV_OPT_TYPE_INT, { .i64 = -1 }, -1, INT32_MAX, D | E },
    { "mmenc_header", "MMENC2 header for a new file, 96 hex characters", OFFSET(header_hex),
      AV_OPT_TYPE_STRING, { .str = NULL }, 0, 0, E },
    { NULL }
};
#undef OFFSET
#undef D
#undef E

static const AVClass mmenc_class = {
    .class_name = "mmenc",
    .item_name  = av_default_item_name,
    .option     = mmenc_options,
    .version    = LIBAVUTIL_VERSION_INT,
};

#if MM_HAVE_GCM
static void mm_wipe(void *p, size_t n)
{
    SecureZeroMemory(p, n);
}

static int mm_crypto_init(MmencContext *c, const uint8_t *key)
{
    if (BCryptOpenAlgorithmProvider(&c->alg, BCRYPT_AES_ALGORITHM, NULL, 0) < 0)
        return AVERROR_EXTERNAL;
    if (BCryptSetProperty(c->alg, BCRYPT_CHAINING_MODE, (PUCHAR)BCRYPT_CHAIN_MODE_GCM,
                          sizeof(BCRYPT_CHAIN_MODE_GCM), 0) < 0)
        return AVERROR_EXTERNAL;
    if (BCryptGenerateSymmetricKey(c->alg, &c->key, NULL, 0, (PUCHAR)key, MM_KEY_LEN, 0) < 0)
        return AVERROR_EXTERNAL;
    return 0;
}

static void mm_crypto_close(MmencContext *c)
{
    if (c->key)
        BCryptDestroyKey(c->key);
    if (c->alg)
        BCryptCloseAlgorithmProvider(c->alg, 0);
    c->key = NULL;
    c->alg = NULL;
}

/* Decrypts and authenticates one chunk. `sealed` is ciphertext followed by the 16-byte tag. */
static int mm_open_chunk(MmencContext *c, int64_t index, int last, const uint8_t *sealed,
                         int64_t sealed_len, uint8_t *out)
{
    BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO info;
    uint8_t nonce[MM_NONCE_LEN];
    uint8_t empty = 0;
    ULONG got = 0;
    int64_t ct_len = sealed_len - MM_TAG_LEN;
    NTSTATUS st;

    if (ct_len < 0)
        return AVERROR_INVALIDDATA;
    memcpy(nonce, c->header + 40, 7);
    nonce[7]  = (uint8_t)(index >> 24);
    nonce[8]  = (uint8_t)(index >> 16);
    nonce[9]  = (uint8_t)(index >> 8);
    nonce[10] = (uint8_t)index;
    nonce[11] = last ? 1 : 0;

    BCRYPT_INIT_AUTH_MODE_INFO(info);
    info.pbNonce    = nonce;
    info.cbNonce    = MM_NONCE_LEN;
    info.pbAuthData = c->header;
    info.cbAuthData = MM_HEADER_LEN;
    info.pbTag      = (PUCHAR)(sealed + ct_len);
    info.cbTag      = MM_TAG_LEN;

    st = BCryptDecrypt(c->key, ct_len ? (PUCHAR)sealed : &empty, (ULONG)ct_len, &info, NULL, 0,
                       ct_len ? out : &empty, (ULONG)ct_len, &got, 0);
    if (st < 0 || (int64_t)got != ct_len)
        return AVERROR_INVALIDDATA; /* wrong key, changed, reordered, appended or cut file */
    return (int)ct_len;
}

/* Seals one chunk into `out` (plain_len + 16 bytes). Each (index, last) is used for exactly one chunk. */
static int mm_seal_chunk(MmencContext *c, int64_t index, int last, const uint8_t *plain,
                         int64_t plain_len, uint8_t *out)
{
    BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO info;
    uint8_t nonce[MM_NONCE_LEN];
    uint8_t empty = 0, outempty = 0;
    ULONG got = 0;
    NTSTATUS st;

    memcpy(nonce, c->header + 40, 7);
    nonce[7]  = (uint8_t)(index >> 24);
    nonce[8]  = (uint8_t)(index >> 16);
    nonce[9]  = (uint8_t)(index >> 8);
    nonce[10] = (uint8_t)index;
    nonce[11] = last ? 1 : 0;

    BCRYPT_INIT_AUTH_MODE_INFO(info);
    info.pbNonce    = nonce;
    info.cbNonce    = MM_NONCE_LEN;
    info.pbAuthData = c->header;
    info.cbAuthData = MM_HEADER_LEN;
    info.pbTag      = out + plain_len;
    info.cbTag      = MM_TAG_LEN;

    st = BCryptEncrypt(c->key, plain_len ? (PUCHAR)plain : &empty, (ULONG)plain_len, &info, NULL, 0,
                       plain_len ? out : &outempty, (ULONG)plain_len, &got, 0);
    if (st < 0 || (int64_t)got != plain_len)
        return AVERROR_EXTERNAL;
    return 0;
}
#else
static void mm_wipe(void *p, size_t n)
{
    volatile uint8_t *v = p;
    while (n--)
        *v++ = 0;
}

static int mm_crypto_init(MmencContext *c, const uint8_t *key)
{
    return AVERROR(ENOSYS); /* only the Windows (CNG) backend exists so far */
}

static void mm_crypto_close(MmencContext *c) {}

static int mm_open_chunk(MmencContext *c, int64_t index, int last, const uint8_t *sealed,
                         int64_t sealed_len, uint8_t *out)
{
    return AVERROR(ENOSYS);
}

static int mm_seal_chunk(MmencContext *c, int64_t index, int last, const uint8_t *plain,
                         int64_t plain_len, uint8_t *out)
{
    return AVERROR(ENOSYS);
}
#endif

static int mm_read_key(URLContext *h, uint8_t *key)
{
    MmencContext *c = h->priv_data;
    int got = 0;

    while (got < MM_KEY_LEN) {
#ifdef _WIN32
        int n = _read(c->keyfd, key + got, MM_KEY_LEN - got);
#else
        int n = (int)read(c->keyfd, key + got, MM_KEY_LEN - got);
#endif
        if (n <= 0)
            break;
        got += n;
    }
#ifdef _WIN32
    _close(c->keyfd);
#else
    close(c->keyfd);
#endif
    c->keyfd = -1;
    return got == MM_KEY_LEN ? 0 : AVERROR(EIO);
}

/* ---- shared-key read mode (see the header comment) ---- */

static uint8_t g_domain_key[MM_KEY_LEN];
static int     g_shared_state;      /* 0 = not initialised, 1 = ready, < 0 = failed */
static char   *g_shared_paths;      /* normalised allowed paths, '|' separated, owned */
#ifdef _WIN32
static INIT_ONCE g_shared_once = INIT_ONCE_STATIC_INIT;
#endif

/* Lower case, '/' -> '\\', so the allowed set matches the way the caller wrote the path. */
static void mm_norm_path(char *s)
{
    for (; *s; s++) {
        if (*s == '/')
            *s = '\\';
        else
            *s = (char)av_tolower((unsigned char)*s);
    }
}

static void mm_shared_wipe_at_exit(void)
{
    mm_wipe(g_domain_key, sizeof(g_domain_key));
    g_shared_state = 0;
}

#if MM_HAVE_GCM
static int mm_hmac_sha256(const uint8_t *key, ULONG klen, const uint8_t *msg, ULONG mlen, uint8_t out[32])
{
    BCRYPT_ALG_HANDLE a = NULL;
    BCRYPT_HASH_HANDLE h = NULL;
    uint8_t empty = 0;
    int ret = AVERROR_EXTERNAL;

    if (BCryptOpenAlgorithmProvider(&a, BCRYPT_SHA256_ALGORITHM, NULL, BCRYPT_ALG_HANDLE_HMAC_FLAG) < 0)
        return ret;
    if (BCryptCreateHash(a, &h, NULL, 0, (PUCHAR)(klen ? key : &empty), klen, 0) >= 0 &&
        BCryptHashData(h, (PUCHAR)msg, mlen, 0) >= 0 &&
        BCryptFinishHash(h, out, 32, 0) >= 0)
        ret = 0;
    if (h)
        BCryptDestroyHash(h);
    BCryptCloseAlgorithmProvider(a, 0);
    return ret;
}

/* HKDF-SHA256, one 32-byte block: PRK = HMAC(salt, ikm); OKM = HMAC(PRK, info | 0x01). */
static int mm_hkdf32(const uint8_t *ikm, const uint8_t *salt, ULONG salt_len, uint8_t out[32])
{
    static const char info[] = "mm-file-v2";
    uint8_t prk[32], msg[sizeof(info)];
    int ret;

    ret = mm_hmac_sha256(salt, salt_len, ikm, MM_KEY_LEN, prk);
    if (ret < 0)
        return ret;
    memcpy(msg, info, sizeof(info) - 1);
    msg[sizeof(info) - 1] = 1;
    ret = mm_hmac_sha256(prk, sizeof(prk), msg, sizeof(info), out);
    mm_wipe(prk, sizeof(prk));
    return ret;
}

static BOOL CALLBACK mm_shared_init_once(PINIT_ONCE once, PVOID param, PVOID *ctx)
{
    const char *fdstr = getenv("MM_MMENC_SHARED_KEYFD");
    const char *paths = getenv("MM_MMENC_SHARED_PATHS");
    int fd = fdstr ? atoi(fdstr) : -1, got = 0;

    g_shared_state = -1;
    if (fd < 0 || !paths || !*paths)
        return TRUE;
    g_shared_paths = av_strdup(paths);
    if (!g_shared_paths)
        return TRUE;
    mm_norm_path(g_shared_paths);
    while (got < MM_KEY_LEN) {
        int n = _read(fd, g_domain_key + got, MM_KEY_LEN - got);
        if (n <= 0)
            break;
        got += n;
    }
    _close(fd);
    if (got != MM_KEY_LEN) {
        mm_wipe(g_domain_key, sizeof(g_domain_key));
        return TRUE;
    }
    atexit(mm_shared_wipe_at_exit);
    g_shared_state = 1;
    return TRUE;
}
#endif

/* True when the environment asks for shared mode at all (does not read the key). */
static int mm_shared_requested(void)
{
    const char *fd = getenv("MM_MMENC_SHARED_KEYFD");
    return fd && *fd;
}

/* Starts shared mode once and checks `filename` (without "mmenc:") against the allowed set. */
static int mm_shared_open(URLContext *h, const char *filename)
{
#if MM_HAVE_GCM
    char *norm, *tok, *save = NULL, *list;
    int ok = 0;

    InitOnceExecuteOnce(&g_shared_once, mm_shared_init_once, NULL, NULL);
    if (g_shared_state != 1 || !g_shared_paths)
        return AVERROR(EPERM);
    norm = av_strdup(filename);
    list = av_strdup(g_shared_paths);
    if (!norm || !list) {
        av_free(norm);
        av_free(list);
        return AVERROR(ENOMEM);
    }
    mm_norm_path(norm);
    for (tok = av_strtok(list, "|", &save); tok; tok = av_strtok(NULL, "|", &save)) {
        if (!strcmp(tok, norm)) {
            ok = 1;
            break;
        }
    }
    av_free(norm);
    av_free(list);
    if (!ok) {
        av_log(h, AV_LOG_ERROR, "mmenc: path is not in the shared-key allowed set\n");
        return AVERROR(EACCES);
    }
    return 0;
#else
    return AVERROR(ENOSYS);
#endif
}

/* Derives the per-file key from the header's file id and sets up the cipher. */
static int mm_shared_crypto(MmencContext *c)
{
#if MM_HAVE_GCM
    uint8_t key[MM_KEY_LEN];
    int ret = mm_hkdf32(g_domain_key, c->header + 24, 16, key);

    if (ret < 0)
        return ret;
    ret = mm_crypto_init(c, key);
    mm_wipe(key, sizeof(key));
    return ret;
#else
    return AVERROR(ENOSYS);
#endif
}

static int mm_inner_read(MmencContext *c, int64_t off, uint8_t *buf, int64_t len)
{
    int64_t r;

    if (c->inner_pos != off) {
        r = ffurl_seek(c->inner, off, SEEK_SET);
        if (r < 0)
            return (int)r;
        c->inner_pos = off;
    }
    r = ffurl_read_complete(c->inner, buf, (int)len);
    if (r < 0)
        return (int)r;
    c->inner_pos += r;
    return r == len ? 0 : AVERROR(EIO);
}

/* Makes chunk `index` the cached plaintext chunk; returns its plaintext length. */
static int mm_load_chunk(MmencContext *c, int64_t index)
{
    int last = index == c->chunks - 1;
    int64_t per = c->chunk_size + MM_TAG_LEN;
    int64_t sealed_len, plain_len;
    int ret;

    if (c->cached == index)
        return (int)c->cached_len;
    c->cached = -1;
    plain_len = last ? c->size - (c->chunks - 1) * c->chunk_size : c->chunk_size;
    sealed_len = plain_len + MM_TAG_LEN;
    ret = mm_inner_read(c, MM_HEADER_LEN + index * per, c->sealed, sealed_len);
    if (ret < 0)
        return ret;
    ret = mm_open_chunk(c, index, last, c->sealed, sealed_len, c->plain);
    if (ret < 0)
        return ret;
    c->cached = index;
    c->cached_len = ret;
    return ret;
}

static int mm_inner_write(MmencContext *c, const uint8_t *buf, int64_t len)
{
    while (len > 0) {
        int n = ffurl_write(c->inner, buf, (int)FFMIN(len, (int64_t)1 << 20));
        if (n <= 0)
            return n < 0 ? n : AVERROR(EIO);
        buf += n;
        len -= n;
    }
    return 0;
}

/* Seals and appends the buffered chunk. Called with last = 0 only when more data follows. */
static int mm_flush_chunk(MmencContext *c, int last)
{
    int ret = mm_seal_chunk(c, c->windex, last, c->plain, c->wfill, c->sealed);
    if (ret < 0)
        return ret;
    ret = mm_inner_write(c, c->sealed, c->wfill + MM_TAG_LEN);
    if (ret < 0)
        return ret;
    c->windex++;
    c->wfill = 0;
    return 0;
}

static int mmenc_write(URLContext *h, const unsigned char *buf, int size)
{
    MmencContext *c = h->priv_data;
    int done = 0;

    if (c->wfailed)
        return AVERROR(EIO);
    while (done < size) {
        int64_t n;
        int ret;

        if (c->wfill == c->chunk_size) { /* full and more data follows: it is not the last chunk */
            ret = mm_flush_chunk(c, 0);
            if (ret < 0) {
                c->wfailed = 1;
                return ret;
            }
        }
        n = FFMIN((int64_t)(size - done), c->chunk_size - c->wfill);
        memcpy(c->plain + c->wfill, buf + done, n);
        c->wfill += n;
        c->pos   += n;
        done     += (int)n;
    }
    c->size = c->pos;
    return size;
}

static int mmenc_read(URLContext *h, unsigned char *buf, int size)
{
    MmencContext *c = h->priv_data;
    int64_t index, off;
    int len;

    if (c->pos >= c->size)
        return AVERROR_EOF;
    index = c->pos >> c->chunk_log2;
    off   = c->pos & (c->chunk_size - 1);
    len   = mm_load_chunk(c, index);
    if (len < 0)
        return len;
    if (off >= len)
        return AVERROR_EOF;
    size = (int)FFMIN((int64_t)size, len - off);
    memcpy(buf, c->plain + off, size);
    c->pos += size;
    return size;
}

static int64_t mmenc_seek(URLContext *h, int64_t pos, int whence)
{
    MmencContext *c = h->priv_data;
    int64_t target;

    if (c->writing) {
        /* No rewrite, ever: only position queries succeed. A muxer that must patch earlier bytes
         * (faststart, Cues, AVI index, GIF/WAV header sizes) fails here instead of reusing a nonce. */
        if (whence == AVSEEK_SIZE)
            return AVERROR(ENOSYS);
        switch (whence & ~AVSEEK_FORCE) {
        case SEEK_SET: target = pos;          break;
        case SEEK_CUR: target = c->pos + pos; break;
        case SEEK_END: target = c->pos + pos; break;
        default:       return AVERROR(EINVAL);
        }
        if (target == c->pos)
            return target;
        c->wfailed = 1;
        av_log(h, AV_LOG_ERROR, "mmenc: sealed output is sequential, refusing to seek back "
               "(use a muxer that does not seek, e.g. fragmented MP4 or Matroska -live 1)\n");
        return AVERROR(EIO);
    }
    if (whence == AVSEEK_SIZE)
        return c->size;
    switch (whence & ~AVSEEK_FORCE) {
    case SEEK_SET: target = pos;           break;
    case SEEK_CUR: target = c->pos + pos;  break;
    case SEEK_END: target = c->size + pos; break;
    default:       return AVERROR(EINVAL);
    }
    if (target < 0)
        return AVERROR(EINVAL);
    c->pos = target; /* reading past the end returns EOF */
    return target;
}

static int mmenc_close(URLContext *h)
{
    MmencContext *c = h->priv_data;
    int ret = 0;

    if (c->writing && c->inner && c->plain && c->sealed && !c->wfailed) {
        /* The remainder (possibly empty) is the last chunk. After any error it is not written, so
         * the truncated file can never open as complete. */
        ret = mm_flush_chunk(c, 1);
    }
    mm_crypto_close(c);
    if (c->plain) {
        mm_wipe(c->plain, c->chunk_size);
        av_freep(&c->plain);
    }
    av_freep(&c->sealed);
    mm_wipe(c->header, sizeof(c->header));
    {
        int r2 = ffurl_closep(&c->inner);
        return ret < 0 ? ret : r2;
    }
}

static int mmenc_open(URLContext *h, const char *filename, int flags, AVDictionary **options)
{
    MmencContext *c = h->priv_data;
    uint8_t key[MM_KEY_LEN];
    int64_t enc_size, body, per, last_len;
    char *inner_url;
    int ret;

    c->writing = !!(flags & AVIO_FLAG_WRITE);
    if (c->writing && (flags & AVIO_FLAG_READ))
        return AVERROR(EINVAL); /* no read-back: output is append only */
    c->wfailed = 1;             /* until the header is on disk */
    c->cached = -1;
    c->inner_pos = -1;

    av_strstart(filename, "mmenc:", &filename);
    if (c->keyfd < 0 && mm_shared_requested()) {
        /* Shared-key read mode: never writes, only listed paths, cipher set up once the header is read. */
        if (c->writing)
            return AVERROR(EPERM);
        ret = mm_shared_open(h, filename);
        if (ret < 0)
            return ret;
        c->shared = 1;
    } else {
        if (c->keyfd < 0) {
            av_log(h, AV_LOG_ERROR, "mmenc: -mmenc_keyfd is required\n");
            return AVERROR(EINVAL);
        }
        ret = mm_read_key(h, key);
        if (ret < 0) {
            av_log(h, AV_LOG_ERROR, "mmenc: could not read the file key\n");
            return ret;
        }
        ret = mm_crypto_init(c, key);
        mm_wipe(key, sizeof(key));
        if (ret < 0)
            goto fail;
    }

    /* Only a plain file can be opened underneath: no nested protocol or network address. */
    inner_url = av_asprintf("file:%s", filename);
    if (!inner_url) {
        ret = AVERROR(ENOMEM);
        goto fail;
    }
    ret = ffurl_open_whitelist(&c->inner, inner_url, c->writing ? AVIO_FLAG_WRITE : AVIO_FLAG_READ,
                               &h->interrupt_callback, options, h->protocol_whitelist,
                               h->protocol_blacklist, h);
    av_free(inner_url);
    if (ret < 0)
        goto fail;

    if (c->writing) {
        int i;

        if (!c->header_hex || strlen(c->header_hex) != 2 * MM_HEADER_LEN) {
            av_log(h, AV_LOG_ERROR, "mmenc: -mmenc_header (96 hex characters) is required to write\n");
            ret = AVERROR(EINVAL);
            goto fail;
        }
        for (i = 0; i < MM_HEADER_LEN; i++) {
            int hi = av_toupper(c->header_hex[2 * i]), lo = av_toupper(c->header_hex[2 * i + 1]);
            hi = hi >= 'A' ? hi - 'A' + 10 : hi - '0';
            lo = lo >= 'A' ? lo - 'A' + 10 : lo - '0';
            if (hi < 0 || hi > 15 || lo < 0 || lo > 15) {
                ret = AVERROR(EINVAL);
                goto fail;
            }
            c->header[i] = (uint8_t)(hi << 4 | lo);
        }
        if (memcmp(c->header, "MMENC2", 6) != 0 || c->header[6] != 1 ||
            c->header[7] < 10 || c->header[7] > 24) {
            ret = AVERROR(EINVAL);
            goto fail;
        }
        c->chunk_log2 = c->header[7];
        c->chunk_size = (int64_t)1 << c->chunk_log2;
        c->sealed = av_malloc(c->chunk_size + MM_TAG_LEN);
        c->plain  = av_malloc(c->chunk_size);
        if (!c->sealed || !c->plain) {
            ret = AVERROR(ENOMEM);
            goto fail;
        }
        ret = mm_inner_write(c, c->header, MM_HEADER_LEN);
        if (ret < 0)
            goto fail;
        c->wfailed = 0;
        return 0;
    }

    ret = mm_inner_read(c, 0, c->header, MM_HEADER_LEN);
    if (ret < 0)
        goto fail;
    if (memcmp(c->header, "MMENC2", 6) != 0 || c->header[6] != 1 ||
        c->header[7] < 10 || c->header[7] > 24) {
        ret = AVERROR_INVALIDDATA;
        goto fail;
    }
    c->chunk_log2 = c->header[7];
    c->chunk_size = (int64_t)1 << c->chunk_log2;
    if (c->shared) {
        ret = mm_shared_crypto(c);
        if (ret < 0)
            goto fail;
    }

    enc_size = ffurl_seek(c->inner, 0, AVSEEK_SIZE);
    c->inner_pos = -1;
    if (enc_size < 0) {
        ret = (int)enc_size;
        goto fail;
    }
    body = enc_size - MM_HEADER_LEN;
    if (body < MM_TAG_LEN) {
        ret = AVERROR_INVALIDDATA;
        goto fail;
    }
    per = c->chunk_size + MM_TAG_LEN;
    c->chunks = (body + per - 1) / per;
    last_len = body - (c->chunks - 1) * per - MM_TAG_LEN;
    if (last_len < 0) {
        ret = AVERROR_INVALIDDATA;
        goto fail;
    }
    c->size = (c->chunks - 1) * c->chunk_size + last_len;

    c->sealed = av_malloc(per);
    c->plain  = av_malloc(c->chunk_size);
    if (!c->sealed || !c->plain) {
        ret = AVERROR(ENOMEM);
        goto fail;
    }
    /* Fail on a wrong key or a damaged file now, not half way through a decode. */
    ret = mm_load_chunk(c, 0);
    if (ret < 0)
        goto fail;
    return 0;

fail:
    mmenc_close(h);
    return ret;
}

const URLProtocol ff_mmenc_protocol = {
    .name                = "mmenc",
    .url_open2           = mmenc_open,
    .url_read            = mmenc_read,
    .url_write           = mmenc_write,
    .url_seek            = mmenc_seek,
    .url_close           = mmenc_close,
    .priv_data_size      = sizeof(MmencContext),
    .priv_data_class     = &mmenc_class,
    .default_whitelist   = "file",
};
