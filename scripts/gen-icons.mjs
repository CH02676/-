import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

function crc32(buf) {
  let c
  let crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function makePng(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size)
  const bg = [0x2f, 0x7d, 0x5b]
  const fg = [0xff, 0xff, 0xff]
  const cx = size / 2
  const cy = size / 2
  const outer = size * 0.3
  const inner = size * 0.13
  for (let y = 0; y < size; y++) {
    const off = y * (size * 3 + 1)
    raw[off] = 0
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy)
      const c = d < outer && d > inner ? fg : bg
      raw[off + 1 + x * 3] = c[0]
      raw[off + 2 + x * 3] = c[1]
      raw[off + 3 + x * 3] = c[2]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(`public/icons/${name}`, makePng(size))
}
console.log('icons generated')
