import { create } from 'zustand'
import { compressImage } from '../lib/image'
import { dataService } from '../services/dataService'
import type { PhotoMeta } from '../services/types'
import { useNav } from './navStore'
import { useZones, zonesAt } from './zoneStore'

interface PhotoState {
  /** Fotos del recorrido mostrado en el mapa. */
  photos: PhotoMeta[]
  /** Foto abierta en el visor. */
  viewing: PhotoMeta | null
  saving: boolean
  error: string | null

  loadForTrip: (tripId: string | null) => Promise<void>
  capture: (file: File) => Promise<void>
  open: (photo: PhotoMeta) => void
  close: () => void
  remove: (id: string) => Promise<void>
}

export const usePhotos = create<PhotoState>()((set, get) => ({
  photos: [],
  viewing: null,
  saving: false,
  error: null,

  loadForTrip: async (tripId) => {
    if (!tripId) return set({ photos: [], viewing: null })
    try {
      set({ photos: await dataService.listPhotos(tripId) })
    } catch (err) {
      set({ error: `No se pudieron cargar las fotos: ${String(err)}` })
    }
  },

  capture: async (file) => {
    // La posición se toma al volver de la cámara: hay que tomar la foto parado.
    const { estimate, heading, tripId } = useNav.getState()
    if (!estimate) return set({ error: 'No hay posición estimada para ubicar la foto.' })
    set({ saving: true, error: null })
    try {
      const { blob, width, height } = await compressImage(file)
      const photo = {
        id: crypto.randomUUID(),
        tripId,
        createdAt: Date.now(),
        position: estimate.position,
        uncertainty: estimate.uncertainty,
        heading,
        zones: zonesAt(estimate.position, useZones.getState().zones).map((z) => z.name),
        width,
        height,
      }
      await dataService.savePhoto({ ...photo, blob })
      set({ photos: [...get().photos, photo], saving: false })
    } catch (err) {
      set({ saving: false, error: `No se pudo guardar la foto: ${String(err)}` })
    }
  },

  open: (viewing) => set({ viewing }),
  close: () => set({ viewing: null }),

  remove: async (id) => {
    try {
      await dataService.deletePhoto(id)
      set({ photos: get().photos.filter((p) => p.id !== id), viewing: null })
    } catch (err) {
      set({ error: `No se pudo borrar la foto: ${String(err)}` })
    }
  },
}))
