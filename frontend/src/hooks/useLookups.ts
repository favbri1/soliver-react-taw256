import { useEffect, useMemo, useState } from 'react'
import type { Client, Costume, Piece, Rental } from '@/types'
import { clientService } from '@/services/client.service'
import { costumeService } from '@/services/costume.service'
import { inventoryService } from '@/services/inventory.service'
import { rentalService } from '@/services/rental.service'

interface Options {
  costumes?: boolean
  clients?: boolean
  rentals?: boolean
  pieces?: boolean
}

/**
 * Carga (desde los servicios: datos de ejemplo o API) las listas que las tablas necesitan para mostrar
 * nombres en lugar de ids: trajes (incluidos los eliminados), clientes, alquileres y piezas.
 */
export function useLookups(opts: Options) {
  const [costumes, setCostumes] = useState<Costume[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [pieces, setPieces] = useState<Piece[]>([])

  useEffect(() => {
    let alive = true
    if (opts.costumes) costumeService.getAllCostumes().then((v) => alive && setCostumes(v))
    if (opts.clients) clientService.getClients().then((v) => alive && setClients(v))
    if (opts.rentals) rentalService.getRentals().then((v) => alive && setRentals(v))
    if (opts.pieces) inventoryService.getAllPieces().then((v) => alive && setPieces(v))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return useMemo(
    () => ({
      costumes,
      costumeName: (id: string) => costumes.find((c) => c.id === id)?.name ?? id,
      clientName: (id: string) => clients.find((c) => c.id === id)?.name ?? id,
      rentalCode: (id: string) => rentals.find((r) => r.id === id)?.code ?? id,
      pieceName: (id: string) => pieces.find((p) => p.id === id)?.name ?? id,
    }),
    [costumes, clients, rentals, pieces],
  )
}
