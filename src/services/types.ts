import type { LngLat } from '../nav/fusion'

/**
 * Modelos de datos que se intercambian con el almacenamiento.
 * Son los mismos que recibirá el backend cuando exista.
 */

export interface Zone {
  id: string
  name: string
  /** Vértices del polígono, sin repetir el primero al final. */
  ring: LngLat[]
  createdAt: number
}

export interface SavedSession {
  id: string
  createdAt: number
  pointA: LngLat
  pointB: LngLat
  trail: LngLat[]
  steps: number
  /** Puntos de corrección manual (opcional: las sesiones antiguas no lo tienen). */
  fixes?: LngLat[]
}

/** Datos de una foto sin la imagen (ligeros, para listar y pintar en el mapa). */
export interface PhotoMeta {
  id: string
  /** Recorrido en el que se tomó (= id de la sesión al guardarla). */
  tripId: string | null
  createdAt: number
  /** Posición estimada por los sensores al tomar la foto. */
  position: LngLat
  /** Incertidumbre de esa posición en metros. */
  uncertainty: number | null
  /** Rumbo del teléfono (0 = norte) al tomar la foto. */
  heading: number | null
  /** Nombres de las zonas en las que estaba. */
  zones: string[]
  width: number
  height: number
}

export interface PhotoRecord extends PhotoMeta {
  blob: Blob
}
