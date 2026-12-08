/** Lee un archivo de imagen como data URL (base64). Con la API, así viaja la imagen al servidor. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))
    reader.readAsDataURL(file)
  })
}

/** Tamaño máximo de una imagen subida desde el panel cuando se usa la API (va dentro del JSON). */
export const MAX_IMAGE_BYTES = 1_500_000
