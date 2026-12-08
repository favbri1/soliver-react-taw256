import type { ObjectLiteral, Repository } from 'typeorm'

type Row = Record<string, any>

/** Repositorio en memoria que imita lo mínimo de TypeORM que usan los servicios (find, findOne, save, update, delete, softDelete). */
export class FakeRepo<T extends Row> {
  rows: T[] = []

  constructor(
    private readonly pk: string = 'id',
    private readonly softDeleteField?: string,
  ) {}

  private visible(withDeleted?: boolean): T[] {
    if (withDeleted || !this.softDeleteField) return this.rows
    return this.rows.filter((r) => !r[this.softDeleteField as string])
  }

  private matches(row: T, where?: Row | Row[]): boolean {
    if (!where) return true
    const alternatives = Array.isArray(where) ? where : [where]
    return alternatives.some((w) => Object.entries(w).every(([k, v]) => (row as Row)[k] === v))
  }

  async find(opts?: { where?: Row | Row[]; withDeleted?: boolean }): Promise<T[]> {
    return this.visible(opts?.withDeleted)
      .filter((r) => this.matches(r, opts?.where))
      .map((r) => structuredClone(r))
  }

  async findOne(opts: { where: Row | Row[]; withDeleted?: boolean }): Promise<T | null> {
    const row = this.visible(opts.withDeleted).find((r) => this.matches(r, opts.where))
    return row ? structuredClone(row) : null
  }

  create(p: Row | Row[]): any {
    return Array.isArray(p) ? p.map((x) => ({ ...x })) : { ...p }
  }

  async save(e: any): Promise<any> {
    if (Array.isArray(e)) return Promise.all(e.map((x) => this.save(x)))
    const i = this.rows.findIndex((r) => r[this.pk] === e[this.pk])
    const copy = structuredClone(e)
    if (i >= 0) this.rows[i] = copy
    else this.rows.push(copy)
    return structuredClone(copy)
  }

  async update(crit: Row, partial: Row): Promise<void> {
    for (const r of this.rows) if (this.matches(r, crit)) Object.assign(r, partial)
  }

  async delete(crit: Row): Promise<void> {
    this.rows = this.rows.filter((r) => !this.matches(r, crit))
  }

  async softDelete(crit: Row): Promise<void> {
    for (const r of this.rows) if (this.matches(r, crit)) (r as Row)[this.softDeleteField as string] = new Date()
  }

  async count(): Promise<number> {
    return this.visible().length
  }
}

export const asRepo = <T extends ObjectLiteral>(r: unknown): Repository<T> => r as Repository<T>
