// Cargador de módulos para ejecutar las pruebas compiladas: resuelve el alias "@/" y las extensiones ".js".
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SRC = fileURLToPath(new URL('../dist-tests/src/', import.meta.url))
const DIST = fileURLToPath(new URL('../dist-tests/', import.meta.url))

const candidates = (base) => [base + '.js', base, path.join(base, 'index.js')]
const firstFile = (base) => candidates(base).find((c) => fs.existsSync(c) && fs.statSync(c).isFile())

export async function resolve(specifier, context, next) {
  let target = null
  if (specifier.startsWith('@/')) target = path.join(SRC, specifier.slice(2))
  else if (specifier.startsWith('.') && context.parentURL && fileURLToPath(context.parentURL).startsWith(DIST)) {
    target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
  }
  const file = target && firstFile(target)
  if (file) return { url: pathToFileURL(file).href, shortCircuit: true }
  return next(specifier, context)
}
