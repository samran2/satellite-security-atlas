import { Zlib } from 'fflate'

const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value
  for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  return crc
})

function pngChunk(type: string, data: Uint8Array<ArrayBuffer>) {
  const header = new Uint8Array(8)
  new DataView(header.buffer).setUint32(0, data.byteLength)
  for (let i = 0; i < 4; i++) header[4 + i] = type.charCodeAt(i)
  let crc = 0xffffffff
  for (const bytes of [header.subarray(4), data]) {
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
  }
  const footer = new Uint8Array(4)
  new DataView(footer.buffer).setUint32(0, ~crc)
  return new Blob([header, data, footer])
}

/** Encode an opaque sRGB frame from consecutive, top-down bands of RGBA pixels. */
export function framePng(width: number, height: number) {
  if (![width, height].every(size => Number.isInteger(size) && size > 0 && size <= 0x7fffffff)) {
    throw new RangeError('Invalid PNG dimensions')
  }
  const header = new Uint8Array(13)
  const dimensions = new DataView(header.buffer)
  dimensions.setUint32(0, width)
  dimensions.setUint32(4, height)
  header[8] = 8 // Eight bits per sample.
  header[9] = 2 // RGB, opaque.
  const chunks: BlobPart[] = [signature, pngChunk('IHDR', header), pngChunk('sRGB', Uint8Array.of(0))]
  const stream = new Zlib({ level: 2 }, data => {
    if (data.length) chunks.push(pngChunk('IDAT', data))
  })

  const rowBytes = width * 3 + 1
  const batchRows = Math.max(1, Math.min(height, Math.floor(262144 / rowBytes)))
  const filtered = new Uint8Array(rowBytes * batchRows)
  let used = 0
  let rows = 0
  let result: Blob | undefined
  return {
    write(rgba: Uint8Array) {
      if (result) throw new Error('PNG is already complete')
      const stride = width * 4
      const incomingRows = rgba.length / stride
      if (!Number.isInteger(incomingRows) || rows + incomingRows > height) throw new RangeError('Invalid PNG band')
      for (let row = 0; row < incomingRows; row++) {
        const start = row * stride
        filtered[used++] = 1 // PNG Sub filter. At the left edge the predictor is zero.
        filtered[used++] = rgba[start]
        filtered[used++] = rgba[start + 1]
        filtered[used++] = rgba[start + 2]
        for (let pixel = start + 4; pixel < start + stride; pixel += 4) {
          filtered[used++] = rgba[pixel] - rgba[pixel - 4]
          filtered[used++] = rgba[pixel + 1] - rgba[pixel - 3]
          filtered[used++] = rgba[pixel + 2] - rgba[pixel - 2]
        }
        if (used === filtered.length) {
          stream.push(filtered)
          used = 0
        }
      }
      rows += incomingRows
    },
    finish(): Blob {
      if (result) return result
      if (rows !== height) throw new Error('PNG is missing rows')
      stream.push(filtered.subarray(0, used), true)
      chunks.push(pngChunk('IEND', new Uint8Array()))
      result = new Blob(chunks, { type: 'image/png' })
      chunks.length = 0
      return result
    },
  }
}
