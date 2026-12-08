import type { ValueTransformer } from 'typeorm'

/** Los campos numeric/decimal de PostgreSQL llegan como texto; se convierten a number. */
export const numericTransformer: ValueTransformer = {
  to: (v?: number | null) => v,
  from: (v?: string | number | null) => (v === null || v === undefined ? null : Number(v)),
}

/** Igual para bigint (epoch en milisegundos). */
export const bigintTransformer: ValueTransformer = {
  to: (v?: number | null) => v,
  from: (v?: string | number | null) => (v === null || v === undefined ? null : Number(v)),
}
