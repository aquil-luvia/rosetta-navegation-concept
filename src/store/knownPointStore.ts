import { create } from 'zustand'
import type { LngLat } from '../nav/geo'
import { dataService } from '../services/dataService'
import type { KnownPoint } from '../services/types'

/**
 * closed → panel cerrado
 * list   → lista de puntos conocidos
 * adding → el usuario coloca la mira sobre el punto y le pone nombre
 */
export type KnownPointMode = 'closed' | 'list' | 'adding'

interface KnownPointState {
  points: KnownPoint[]
  mode: KnownPointMode
  error: string | null

  load: () => Promise<void>
  openList: () => void
  close: () => void
  startAdding: () => void
  cancelAdding: () => void
  add: (name: string, position: LngLat) => void
  remove: (id: string) => void
}

export const useKnownPoints = create<KnownPointState>()((set, get) => ({
  points: [],
  mode: 'closed',
  error: null,

  load: async () => {
    try {
      set({ points: await dataService.listKnownPoints() })
    } catch (err) {
      set({ error: `No se pudieron cargar los puntos conocidos: ${String(err)}` })
    }
  },
  openList: () => set({ mode: 'list', error: null }),
  close: () => set({ mode: 'closed' }),
  startAdding: () => set({ mode: 'adding' }),
  cancelAdding: () => set({ mode: 'list' }),

  add: (name, position) => {
    const points = get().points
    const point: KnownPoint = {
      id: crypto.randomUUID(),
      name: name.trim() || `P${points.length + 1}`,
      position,
      createdAt: Date.now(),
    }
    const next = [...points, point]
    set({ points: next, mode: 'list', error: null })
    persist(next, set)
  },

  remove: (id) => {
    const next = get().points.filter((p) => p.id !== id)
    set({ points: next, error: null })
    persist(next, set)
  },
}))

function persist(points: KnownPoint[], set: (s: Partial<KnownPointState>) => void) {
  dataService
    .saveKnownPoints(points)
    .catch((err: unknown) => set({ error: `No se pudieron guardar los puntos conocidos: ${String(err)}` }))
}
