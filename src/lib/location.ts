import type { GpsFix } from '../sensors/gps'

/** Zoom al centrar en tu ubicación: nivel de calle. */
export const LOCATE_ZOOM = 17
/** Vuelos más largos que esto se convierten en salto directo (p. ej. desde la vista del mundo). */
export const LOCATE_MAX_DURATION_MS = 2000

/** Una sola lectura de ubicación (para centrar el mapa, no para navegar). */
export function getCurrentFix(): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Este dispositivo no da ubicación.'))
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          position: [p.coords.longitude, p.coords.latitude],
          accuracy: p.coords.accuracy,
          timestamp: p.timestamp,
        }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? 'Permiso de ubicación denegado. Actívalo en los ajustes del navegador.'
              : 'No se pudo obtener tu ubicación.',
          ),
        ),
      // Se acepta una lectura de hasta 1 min: al abrir importa más la rapidez.
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  })
}

// ---------------------------------------------------------------------------
// Última vista del mapa: se usa al abrir mientras llega la ubicación.
// ---------------------------------------------------------------------------

export interface MapViewState {
  longitude: number
  latitude: number
  zoom: number
}

const VIEW_KEY = 'navegacion-concept:view'
const DEFAULT_VIEW: MapViewState = { longitude: 0, latitude: 20, zoom: 2 }

export function loadLastView(): MapViewState {
  try {
    const raw = localStorage.getItem(VIEW_KEY)
    const v = raw ? (JSON.parse(raw) as MapViewState) : null
    return v && Number.isFinite(v.longitude) && Number.isFinite(v.latitude) && Number.isFinite(v.zoom)
      ? v
      : DEFAULT_VIEW
  } catch {
    return DEFAULT_VIEW
  }
}

export function saveLastView(v: MapViewState): void {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(v))
  } catch {
    // Sin almacenamiento disponible: no es crítico.
  }
}
