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
 *
 * The 32-byte per-file AES-256 key is read once from the inherited file descriptor `keyfd`
 * (an anonymous pipe the parent passes as an extra stdio handle) and the descriptor is closed
 * at once. The key never appears on the command line, in the environment or on disk.
 *
 * MMENC2 layout (see src/main/chunked.ts, the writer):
 *   header, 48 bytes: "MMENC2" | version 1 | log2(chunk size) | domain id (16) | file id (16) |
 *                     nonce prefix (7) | reserved (1). The whole header is the AAD of every chunk.
 *   chunks: AES-256-GCM ciphertext of `chunk size` plaintext bytes + 16-byte tag; the last chunk
 *           may be shorter or empty. Nonce = prefix(7) | chunk index (32-bit big endian) | last (0/1).
 */

#include "config.h"

#include <stdint.h>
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

#if MM_HAVE_GCM
    BCRYPT_ALG_HANDLE alg;
    BCRYPT_KEY_HANDLE key;
#endif
} MmencContext;

#define OFFSET(x) offsetof(MmencContext, x)
#define D AV_OPT_FLAG_DECODING_PARAM
static const AVOption mmenc_options[] = {
    { "mmenc_keyfd", "inherited descriptor that delivers the 32-byte file key", OFFSET(keyfd),
      AV_OPT_TYPE_INT, { .i64 = -1 }, -1, INT32_MAX, D },
    { NULL }
};
#undef OFFSET
#undef D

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

    mm_crypto_close(c);
    if (c->plain) {
        mm_wipe(c->plain, c->chunk_size);
        av_freep(&c->plain);
    }
    av_freep(&c->sealed);
    mm_wipe(c->header, sizeof(c->header));
    return ffurl_closep(&c->inner);
}

static int mmenc_open(URLContext *h, const char *filename, int flags, AVDictionary **options)
{
    MmencContext *c = h->priv_data;
    uint8_t key[MM_KEY_LEN];
    int64_t enc_size, body, per, last_len;
    char *inner_url;
    int ret;

    if (flags & AVIO_FLAG_WRITE)
        return AVERROR(EROFS);
    c->cached = -1;
    c->inner_pos = -1;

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

    /* Only a plain file can be opened underneath: no nested protocol or network address. */
    av_strstart(filename, "mmenc:", &filename);
    inner_url = av_asprintf("file:%s", filename);
    if (!inner_url) {
        ret = AVERROR(ENOMEM);
        goto fail;
    }
    ret = ffurl_open_whitelist(&c->inner, inner_url, AVIO_FLAG_READ,
                               &h->interrupt_callback, options, h->protocol_whitelist,
                               h->protocol_blacklist, h);
    av_free(inner_url);
    if (ret < 0)
        goto fail;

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
    .url_seek            = mmenc_seek,
    .url_close           = mmenc_close,
    .priv_data_size      = sizeof(MmencContext),
    .priv_data_class     = &mmenc_class,
    .default_whitelist   = "file",
};
