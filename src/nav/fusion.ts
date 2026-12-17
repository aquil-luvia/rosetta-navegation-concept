import destination from '@turf/destination'
import distance from '@turf/distance'
import { point } from '@turf/helpers'

/** [longitud, latitud], el orden que usan GeoJSON, turf y maplibre. */
export type LngLat = [number, number]

export interface Estimate {
  position: LngLat
  /** Radio de incertidumbre de la posición estimada, en metros. */
  uncertainty: number
}

/**
 * Filosofía: los sensores mandan. El punto A es un punto conocido por el
 * usuario y desde ahí se navega por dead reckoning. El GPS solo actúa como
 * barrera de seguridad cuando la estimación es claramente incompatible con él.
 */

/** Incertidumbre al fijar el punto A (punto conocido por el usuario). */
export const INITIAL_UNCERTAINTY_M = 1
/**
 * Deriva del dead reckoning como fracción de la distancia caminada.
 * El error de rumbo se acumula de forma lineal: 3° de sesgo ≈ 5 % lateral.
 */
const DRIFT_RATIO = 0.05

/** Lecturas GPS con precisión peor que esto se descartan. */
export const MAX_GPS_ACCURACY_M = 25
/**
 * La precisión que reporta el teléfono es optimista (rebotes en edificios),
 * así que se amplía y se le pone un mínimo.
 */
const GPS_ACCURACY_FACTOR = 2
const MIN_GPS_RADIUS_M = 15
/** Fracción del exceso que se corrige en cada intervención (corrección suave). */
const CORRECTION_GAIN = 0.3
/** Tiempo mínimo entre correcciones: los errores GPS consecutivos están correlacionados. */
export const GPS_CORRECTION_INTERVAL_MS = 5000

/** Dead reckoning: avanza `stepLength` metros en dirección `heading`. */
export function applyStep(est: Estimate, heading: number, stepLength: number): Estimate {
  const next = destination(point(est.position), stepLength, heading, { units: 'meters' })
  return {
    position: next.geometry.coordinates as LngLat,
    uncertainty: est.uncertainty + DRIFT_RATIO * stepLength,
  }
}

/**
 * Barrera GPS. Devuelve la misma estimación (misma referencia) si no hay que
 * corregir. Solo corrige cuando la distancia entre estimación y GPS supera la
 * suma de ambos radios de incertidumbre, y entonces acerca un poco la
 * estimación hacia el GPS.
 */
export function applyGps(est: Estimate, gps: LngLat, accuracy: number): Estimate {
  if (accuracy > MAX_GPS_ACCURACY_M) return est

  const gpsRadius = Math.max(accuracy * GPS_ACCURACY_FACTOR, MIN_GPS_RADIUS_M)
  const gap = distance(est.position, gps, { units: 'meters' })
  const excess = gap - (gpsRadius + est.uncertainty)
  if (excess <= 0) return est

  const t = (CORRECTION_GAIN * excess) / gap
  return {
    position: [
      est.position[0] + t * (gps[0] - est.position[0]),
      est.position[1] + t * (gps[1] - est.position[1]),
    ],
    // Hubo una contradicción con el GPS: la estimación ya no es tan fiable.
    uncertainty: est.uncertainty + CORRECTION_GAIN * excess,
  }
}

/**
 * Corrección manual: el usuario marca dónde está realmente.
 * El tramo del recorrido desde la última referencia (`fromIndex`) se deforma de
 * forma lineal para que termine exactamente en `target`: el primer punto no se
 * mueve y el último se desplaza todo el error. Así la deriva acumulada se
 * reparte a lo largo del tramo en lugar de producir un salto.
 */
export function warpTrail(trail: LngLat[], fromIndex: number, target: LngLat): LngLat[] {
  const last = trail.length - 1
  if (last < 0) return [target]
  const span = last - fromIndex
  const dLng = target[0] - trail[last][0]
  const dLat = target[1] - trail[last][1]
  return trail.map((p, i) => {
    if (i < fromIndex) return p
    const t = span > 0 ? (i - fromIndex) / span : 1
    return [p[0] + t * dLng, p[1] + t * dLat]
  })
}
