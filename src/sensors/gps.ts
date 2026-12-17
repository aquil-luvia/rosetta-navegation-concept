import type { LngLat } from '../nav/fusion'

export interface GpsFix {
  position: LngLat
  /** Radio de precisión en metros que reporta el dispositivo. */
  accuracy: number
  timestamp: number
}

export function startGps(onFix: (fix: GpsFix) => void, onError: (message: string) => void): () => void {
  const id = navigator.geolocation.watchPosition(
    (p) =>
      onFix({
        position: [p.coords.longitude, p.coords.latitude],
        accuracy: p.coords.accuracy,
        timestamp: p.timestamp,
      }),
    (err) => {
      const messages: Record<number, string> = {
        1: 'Permiso de ubicación denegado',
        2: 'Ubicación no disponible',
        3: 'Sin señal GPS (tiempo agotado)',
      }
      onError(messages[err.code] ?? err.message)
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
  )
  return () => navigator.geolocation.clearWatch(id)
}
