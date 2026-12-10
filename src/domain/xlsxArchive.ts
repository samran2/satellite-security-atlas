import { t } from '../i18n.ts'
import { inflateSync } from 'fflate'
import { MAX_TRANSFER_BYTES } from './limits.ts'

const MAX_EXTRACTED_BYTES = 32 * 1024 * 1024
const MAX_PART_BYTES = 8 * 1024 * 1024
const utf8 = new TextDecoder('utf-8', { fatal: true })

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function readZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u16 = (at: number) => view.getUint16(at, true)
  const u32 = (at: number) => view.getUint32(at, true)
  function invalid(): never { throw new Error(t('XLSX-paketin ZIP-rakenne on vioittunut tai ei ole tuettu.')) }
  if (bytes.length > MAX_TRANSFER_BYTES) throw new Error(t('Tiedostokoko ylittää 6 MiB.'))
  let end = bytes.length - 22
  const earliest = Math.max(0, end - 65_535)
  while (end >= earliest && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--
  if (end < earliest || u16(end + 4) || u16(end + 6)) invalid()
  const count = u16(end + 10)
  const start = u32(end + 16)
  if (u16(end + 8) !== count || !count || count > 300 || start + u32(end + 12) !== end) invalid()
  const entries = new Map<string, { offset: number; method: number; compressed: number; size: number; checksum: number }>()
  let total = 0
  let cursor = start
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) invalid()
    const flags = u16(cursor + 8)
    const method = u16(cursor + 10)
    const checksum = u32(cursor + 16)
    const compressed = u32(cursor + 20)
    const size = u32(cursor + 24)
    const nameSize = u16(cursor + 28)
    const next = cursor + 46 + nameSize + u16(cursor + 30) + u16(cursor + 32)
    const local = u32(cursor + 42)
    total += size
    if (total > MAX_EXTRACTED_BYTES || size > MAX_PART_BYTES) throw new Error(t('XLSX-paketin purettu koko ylittää sallitun rajan.'))
    if (next > end || u16(cursor + 34) || flags & 1 || (method !== 0 && method !== 8) || local + 30 > start || u32(local) !== 0x04034b50) invalid()
    const name = utf8.decode(bytes.subarray(cursor + 46, cursor + 46 + nameSize))
    const offset = local + 30 + u16(local + 26) + u16(local + 28)
    if (!name || name.includes('\\') || name.startsWith('/') || name.split('/').includes('..') || entries.has(name)
      || u16(local + 8) !== method || (u16(local + 6) & 1) || u16(local + 26) !== nameSize
      || offset + compressed > start || utf8.decode(bytes.subarray(local + 30, local + 30 + nameSize)) !== name) invalid()
    entries.set(name, { offset, method, compressed, size, checksum })
    cursor = next
  }
  if (cursor !== end) invalid()

  return {
    text(name: string) {
      const entry = entries.get(name)
      if (!entry) return undefined
      const data = bytes.subarray(entry.offset, entry.offset + entry.compressed)
      const expanded = entry.method === 0 ? data : inflateSync(data, { out: new Uint8Array(entry.size + 1) })
      if (expanded.length !== entry.size || crc32(expanded) !== entry.checksum) invalid()
      return utf8.decode(expanded)
    },
    macroPresent: [...entries.keys()].some(name => /vbaProject\.bin$/i.test(name)),
  }
}
