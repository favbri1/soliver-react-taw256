/** Teléfono solo con dígitos y sin el prefijo +591 (para detectar clientes repetidos). */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s-]/g, '').replace(/^\+?591/, '')
}

/** "María López Pérez" → "María L." (la consulta pública por código no debe exponer el nombre completo). */
export function maskName(full: string): string {
  const parts = full.trim().split(/\s+/)
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts[0]} ${parts[1].charAt(0).toUpperCase()}.`
}
