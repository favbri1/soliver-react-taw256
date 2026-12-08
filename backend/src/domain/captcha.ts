import { randomInt } from 'crypto'

// Sin caracteres ambiguos (0/O, 1/I/L).
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const COLORS = ['#0B0B0B', '#A30D1D', '#8A6A1F', '#1F2937', '#7C2D12']

export function randomCaptchaCode(length = 5): string {
  let code = ''
  for (let i = 0; i < length; i++) code += CHARS[randomInt(0, CHARS.length)]
  return code
}

/** No distingue mayúsculas/minúsculas ni espacios. */
export const normalizeCaptchaAnswer = (s: string): string => s.replace(/\s/g, '').toUpperCase()

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]
const f = (n: number) => n.toFixed(1)

/** Imagen SVG del CAPTCHA: caracteres girados, líneas y puntos de ruido. */
export function captchaSvg(code: string): string {
  const width = 170
  const height = 52
  const slot = (width - 20) / code.length
  const parts: string[] = []
  parts.push(`<rect width="${width}" height="${height}" fill="#F7F0DC"/>`)
  for (let i = 0; i < 4; i++) {
    parts.push(
      `<line x1="${f(rand(0, width / 3))}" y1="${f(rand(4, height - 4))}" x2="${f(rand((width * 2) / 3, width))}" y2="${f(
        rand(4, height - 4),
      )}" stroke="${pick(COLORS)}" stroke-width="1.2" opacity="0.55"/>`,
    )
  }
  for (let i = 0; i < 28; i++) parts.push(`<circle cx="${f(rand(0, width))}" cy="${f(rand(0, height))}" r="1" fill="#0B0B0B" opacity="0.35"/>`)
  code.split('').forEach((ch, i) => {
    const x = 14 + slot * i + rand(-2, 4)
    const y = rand(32, 40)
    parts.push(
      `<text x="${f(x)}" y="${f(y)}" font-size="${f(rand(24, 30))}" font-weight="700" font-family="monospace" fill="${pick(
        COLORS,
      )}" transform="rotate(${f(rand(-22, 22))} ${f(x)} ${f(y)})">${ch}</text>`,
    )
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${parts.join('')}</svg>`
}
