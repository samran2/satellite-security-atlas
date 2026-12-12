import assert from 'node:assert/strict'
import test from 'node:test'
import { crc32, inflateSync } from 'node:zlib'
import { framePng } from '../src/scene/framePng.ts'

async function decode(blob: Blob) {
  const png = Buffer.from(await blob.arrayBuffer())
  assert.equal(blob.type, 'image/png')
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const compressed: Buffer[] = []
  const types: string[] = []
  let width = 0
  let height = 0
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset)
    const type = png.toString('ascii', offset + 4, offset + 8)
    const data = png.subarray(offset + 8, offset + 8 + length)
    const end = offset + 8 + length
    assert.equal(png.readUInt32BE(end), crc32(png.subarray(offset + 4, end)))
    types.push(type)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      assert.deepEqual([...data.subarray(8)], [8, 2, 0, 0, 0])
    } else if (type === 'IDAT') compressed.push(data)
    else if (type === 'sRGB') assert.deepEqual([...data], [0])
    else if (type === 'IEND') assert.equal(length, 0)
    offset = end + 4
  }
  assert.deepEqual(types, ['IHDR', 'sRGB', ...compressed.map(() => 'IDAT'), 'IEND'])
  const raw = inflateSync(Buffer.concat(compressed))
  assert.equal(raw.length, (width * 3 + 1) * height)
  const pixels = Buffer.alloc(width * height * 3)
  for (let y = 0; y < height; y++) {
    const start = y * (width * 3 + 1)
    assert.equal(raw[start], 1)
    for (let i = 0; i < width * 3; i++) {
      const dest = y * width * 3 + i
      pixels[dest] = raw[start + 1 + i] + (i >= 3 ? pixels[dest - 3] : 0)
    }
  }
  return { width, height, pixels, idatCount: compressed.length }
}

test('opaque PNG preserves every RGB byte across band and compression boundaries', async () => {
  const width = 313
  const height = 317
  const rgba = Uint8Array.from({ length: width * height * 4 }, (_, i) => (i * 127 + Math.floor(i / 17)) & 255)
  const encoder = framePng(width, height)
  const offset = width * 4 * 13
  encoder.write(rgba.subarray(0, offset))
  encoder.write(rgba.subarray(offset))
  const image = await decode(encoder.finish())
  assert.equal(image.width, width)
  assert.equal(image.height, height)
  assert.ok(image.idatCount > 1)
  assert.deepEqual(image.pixels, Buffer.from(rgba.filter((_, i) => i % 4 !== 3)))
})

test('invalid writes leave previously accepted rows usable', async () => {
  assert.throws(() => framePng(0, 3), RangeError)
  assert.throws(() => framePng(1, 1.5), RangeError)
  const encoder = framePng(1, 2)
  encoder.write(Uint8Array.of(11, 12, 13, 255))
  assert.throws(() => encoder.finish(), /missing rows/)
  assert.throws(() => encoder.write(new Uint8Array(3)), RangeError)
  assert.throws(() => encoder.write(new Uint8Array(8)), RangeError)
  encoder.write(Uint8Array.of(14, 15, 16, 255))
  const blob = encoder.finish()
  assert.equal(encoder.finish(), blob)
  assert.deepEqual([...(await decode(blob)).pixels], [11, 12, 13, 14, 15, 16])
  assert.throws(() => encoder.write(new Uint8Array()), /complete/)
})
