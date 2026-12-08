// Las fotos de los trajes de ejemplo viven en src/assets. La API guarda solo su nombre de archivo
// (ej. "capo1.png"); aquí se convierte en la URL real que genera Vite.
const assets = import.meta.glob('../assets/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const byName = new Map<string, string>(Object.entries(assets).map(([path, url]) => [path.split('/').pop()!.toLowerCase(), url]))

/** URL lista para <img>: respeta URLs completas, data URLs y rutas; resuelve nombres de archivo del catálogo. */
export function resolveImage(url: string | undefined): string {
  if (!url) return ''
  if (/^(https?:|data:|blob:|\/)/i.test(url)) return url
  return byName.get(url.toLowerCase()) ?? url
}
