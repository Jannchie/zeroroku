/*
 * 生成有序抖动的溶解图案（站里用它代替渐变）：写到 app/assets/css/dither-patterns.css，全是内联的 1-bit PNG（data URI），
 * 作为 mask 平铺使用，颜色由元素自己的内容 / background（token）决定，亮暗主题共用一份。
 * 用法：npx tsx scripts/gen-dither-patterns.ts
 *
 * 16×16 的 Bayer 矩阵取阈值（256 级），一格约 1 CSS 像素。用的时候 mask-size 写「图案的像素尺寸 × var(--dz-u)」，
 * 再配 image-rendering: pixelated：--dz-u 把一格对齐到整数个设备像素（1x / 2x / 3x 屏是 1，
 * 125% / 150% 这类非整数缩放按下面的表微调），否则 1px 的细纹在这些屏上会出摩尔纹。
 */
import { Buffer } from 'node:buffer'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { deflateSync } from 'node:zlib'

type Pixel = (x: number, y: number) => boolean

function bayer(size: number): number[][] {
  let matrix = [[0]]
  while (matrix.length < size) {
    const n = matrix.length
    const next: number[][] = Array.from({ length: n * 2 }, () => Array.from({ length: n * 2 }, () => 0))
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const value = (matrix[y]?.[x] ?? 0) * 4
        next[y]![x] = value
        next[y]![x + n] = value + 2
        next[y + n]![x] = value + 3
        next[y + n]![x + n] = value + 1
      }
    }
    matrix = next
  }
  return matrix
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xED_B8_83_20 ^ (c >>> 1) : c >>> 1
  }
  return c >>> 0
})

function crc32(data: Buffer): number {
  let crc = 0xFF_FF_FF_FF
  for (const byte of data) {
    crc = (crcTable[(crc ^ byte) & 0xFF] ?? 0) ^ (crc >>> 8)
  }
  return (crc ^ 0xFF_FF_FF_FF) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE(crc32(body))
  return Buffer.concat([head, body, tail])
}

/** 1-bit 调色板 PNG：0 = 全透明，1 = 不透明黑 */
function pixelPng(width: number, height: number, isOn: Pixel): string {
  const stride = Math.ceil(width / 8) + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isOn(x, y)) {
        const offset = y * stride + 1 + (x >> 3)
        raw[offset] = (raw[offset] ?? 0) | (0x80 >> (x & 7))
      }
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([1, 3, 0, 0, 0], 8)
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    pngChunk('IHDR', header),
    pngChunk('PLTE', Buffer.alloc(6)),
    pngChunk('tRNS', Buffer.from([0, 255])),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
  return `url("data:image/png;base64,${png.toString('base64')}")`
}

/** (x, y) 处的阈值，0–1 */
function threshold(matrix: number[][], x: number, y: number): number {
  const size = matrix.length
  return ((matrix[y % size]?.[x % size] ?? 0) + 0.5) / (size * size)
}

/** 上密下疏，length 高，横向平铺 */
function fadeDown(matrix: number[][], length: number): string {
  return pixelPng(16, length, (x, y) => threshold(matrix, x, y) < 1 - (y + 0.5) / length)
}

/** 左疏右密，length 宽；total 比 length 大时右边补成全满。纵向平铺 */
function fadeIn(matrix: number[][], length: number, total = length): string {
  return pixelPng(total, 16, (x, y) => x >= length || threshold(matrix, x, y) < (x + 0.5) / length)
}

const matrix = bayer(16)
// 舞台底边溶解带备的几档长度：pages/index.vue 的 fitModel 按立绘大小挑最接近的一档（同一份列表，改了要同步）
const fadeLengths = [32, 48, 64, 80, 96, 128, 160, 192]
const sideLength = 128
// 榜单数值条的溶解长度：宽屏用长的，窄屏条本身就短，用短的
const tailLengths = [256, 480]

const patterns: [name: string, value: string, note: string][] = [
  ['solid', pixelPng(1, 1, () => true), '全满：和溶解图案叠成「上面实、底下散」的遮罩'],
  ...fadeLengths.map((length): [string, string, string] => [`fade-${length}`, fadeDown(matrix, length), `上密下疏 · 16×${length}px，横向平铺`]),
  ['side', fadeIn(matrix, sideLength, 768), `左疏右密 · 768×16px，前 ${sideLength}px 溶解、后面全满，纵向平铺`],
  ...tailLengths.map((length): [string, string, string] => [`tail-${length}`, fadeIn(matrix, length), `左疏右密 · ${length}×16px，纵向平铺`]),
]

// 非整数缩放的屏：一格占 round(dppx) 个设备像素，--dz-u = 这一格折合多少 CSS 像素
const fractionalScales = [1.25, 1.5, 1.75, 2.25, 2.5]

const lines = [
  '/* 由 scripts/gen-dither-patterns.ts 生成，不要手改 */',
  ':root {',
  '  /* 一格折合多少 CSS 像素：mask-size 都要乘上它 */',
  '  --dz-u: 1;',
  ...patterns.flatMap(([name, value, note]) => [`  /* ${note} */`, `  --dz-${name}: ${value};`]),
  '}',
  ...fractionalScales.map((scale) => {
    const unit = Math.round(Math.round(scale + 1e-9) / scale * 1e5) / 1e5
    return `@media (min-resolution: ${scale - 0.05}dppx) and (max-resolution: ${scale + 0.05}dppx) { :root { --dz-u: ${unit}; } }`
  }),
  '',
]

const target = path.resolve(process.cwd(), 'app/assets/css/dither-patterns.css')
writeFileSync(target, lines.join('\n'))
console.log(`已写入 ${target}（${patterns.length} 个图案）`)
