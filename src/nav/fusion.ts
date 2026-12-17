import destination from '@turf/destination'
import { point } from '@turf/helpers'

/** [longitud, latitud], el orden que usan GeoJSON, turf y maplibre. */
export type LngLat = [number, number]

export interface Estimate {
  position: LngLat
  /** Varianza de la posición en m² (incertidumbre²). */
  variance: number
}

/** Incertidumbre al fijar un punto tocando el mapa (~5 m). */
export const INITIAL_VARIANCE = 5 ** 2
/** Error que suma cada paso (longitud de paso + rumbo). ~0.3 m por paso. */
const STEP_VARIANCE = 0.3 ** 2
/** Lecturas GPS peores que esto se ignoran (señal mala). */
export const MAX_GPS_ACCURACY_M = 40

/** Dead reckoning: avanza `stepLength` metros en dirección `heading`. */
export function applyStep(est: Estimate, heading: number, stepLength: number): Estimate {
  const next = destination(point(est.position), stepLength, heading, { units: 'meters' })
  return {
    position: next.geometry.coordinates as LngLat,
    variance: est.variance + STEP_VARIANCE,
  }
}

/**
 * Corrección GPS estilo filtro de Kalman (1D, isotrópico):
 * cuanto mejor es el GPS respecto a la incertidumbre acumulada, más se acerca
 * la estimación a la lectura. Con GPS malo apenas se mueve.
 */
export function applyGps(est: Estimate, gps: LngLat, accuracy: number): Estimate {
  if (accuracy > MAX_GPS_ACCURACY_M) return est
  const gain = est.variance / (est.variance + accuracy ** 2)
  return {
    position: [
      est.position[0] + gain * (gps[0] - est.position[0]),
      est.position[1] + gain * (gps[1] - est.position[1]),
    ],
    variance: (1 - gain) * est.variance,
  }
}
