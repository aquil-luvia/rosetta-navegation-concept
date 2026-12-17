import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import { polygon } from '@turf/helpers'
import { create } from 'zustand'
import type { LngLat } from '../nav/fusion'

export interface Zone {
  id: string
  name: string
  /** Vértices del polígono, sin repetir el primero al final. */
  ring: LngLat[]
  createdAt: number
}

/**
 * closed  → panel de zonas cerrado
 * list    → lista de zonas guardadas
 * drawing → el usuario toca el mapa para agregar vértices
 * naming  → el polígono está cerrado y falta ponerle nombre
 */
export type ZoneMode = 'closed' | 'list' | 'drawing' | 'naming'

const STORAGE_KEY = 'navegacion-concept:zones'

function loadZones(): Zone[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Zone[]) : []
  } catch {
    return []
  }
}

function persistZones(zones: Zone[]): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(zones))
    return null
  } catch (err) {
    return `No se pudieron guardar las zonas: ${String(err)}`
  }
}

interface ZoneState {
  zones: Zone[]
  mode: ZoneMode
  draft: LngLat[]
  error: string | null

  openList: () => void
  close: () => void
  startDrawing: () => void
  addVertex: (p: LngLat) => void
  undoVertex: () => void
  finishDrawing: () => void
  backToDrawing: () => void
  cancelDrawing: () => void
  saveDraft: (name: string) => void
  deleteZone: (id: string) => void
}

export const useZones = create<ZoneState>()((set, get) => ({
  zones: loadZones(),
  mode: 'closed',
  draft: [],
  error: null,

  openList: () => set({ mode: 'list', error: null }),
  close: () => set({ mode: 'closed', draft: [] }),
  startDrawing: () => set({ mode: 'drawing', draft: [] }),
  addVertex: (p) => {
    if (get().mode === 'drawing') set({ draft: [...get().draft, p] })
  },
  undoVertex: () => set({ draft: get().draft.slice(0, -1) }),
  finishDrawing: () => {
    if (get().draft.length >= 3) set({ mode: 'naming' })
  },
  backToDrawing: () => set({ mode: 'drawing' }),
  cancelDrawing: () => set({ mode: 'list', draft: [] }),

  saveDraft: (name) => {
    const { draft, zones } = get()
    if (draft.length < 3 || !name.trim()) return
    const next = [...zones, { id: crypto.randomUUID(), name: name.trim(), ring: draft, createdAt: Date.now() }]
    set({ zones: next, mode: 'list', draft: [], error: persistZones(next) })
  },

  deleteZone: (id) => {
    const next = get().zones.filter((z) => z.id !== id)
    set({ zones: next, error: persistZones(next) })
  },
}))

/** GeoJSON exige que el anillo termine en el mismo punto en que empieza. */
export function closedRing(ring: LngLat[]): LngLat[] {
  return [...ring, ring[0]]
}

export function zonesAt(position: LngLat, zones: Zone[]): Zone[] {
  return zones.filter((z) => z.ring.length >= 3 && booleanPointInPolygon(position, polygon([closedRing(z.ring)])))
}

/** Centro aproximado (promedio de vértices): basta para colocar la etiqueta. */
export function zoneCenter(ring: LngLat[]): LngLat {
  const sum = ring.reduce<[number, number]>((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0])
  return [sum[0] / ring.length, sum[1] / ring.length]
}

export function ringBounds(ring: LngLat[]): [LngLat, LngLat] {
  const lngs = ring.map((p) => p[0])
  const lats = ring.map((p) => p[1])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ]
}
