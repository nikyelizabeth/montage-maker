declare module 'ffprobe-static' {
  const ffprobe: { path: string }
  export default ffprobe
}

declare module 'heic-decode' {
  interface DecodedImage {
    width: number
    height: number
    data: Uint8ClampedArray
  }
  interface LazyImage {
    width: number
    height: number
    decode(): Promise<DecodedImage>
  }
  function decode(opts: { buffer: Buffer | ArrayBufferLike }): Promise<DecodedImage>
  namespace decode {
    function all(opts: { buffer: Buffer | ArrayBufferLike }): Promise<LazyImage[]>
  }
  export default decode
}
