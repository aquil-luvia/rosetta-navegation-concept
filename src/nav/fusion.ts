import { offset, toLocal, type EN, type LngLat } from './geo'

export type { LngLat } from './geo'

/**
 * Motor de fusión: filtro de Kalman 2D en metros (Este-Norte local).
 *
 * - Predicción: cada paso mueve la posición `stepLength` metros en la
 *   dirección del rumbo (PDR) y aumenta la incertidumbre.
 * - Corrección GPS: cada lectura aceptada por la evaluación de calidad
 *   (gpsQuality.ts) acerca la posición en proporción a la confianza relativa
 *   entre los pasos y la señal.
 * - Anclaje: un punto confirmado por el usuario fija la posición con
 *   incertidumbre mínima y reinicia la deriva.
 *
 * Ninguna fuente se impone: el peso de cada una sale de su incertidumbre.
 */

/** Covarianza 2x2 simétrica en m²: [σ²e, cov(e,n), σ²n]. */
export type Cov = [number, number, number]

export interface Estimate {
  position: LngLat
  cov: Cov
  /** Incertidumbre 1σ en el peor eje, en metros (para mostrar). */
  uncertainty: number
  /** Distancia PDR recorrida desde el último anclaje (modela la deriva). */
  distSinceAnchor: number
}

// ---------------------------------------------------------------------------
// Parámetros (a ajustar con datos de campo: ver tramos registrados)
// ---------------------------------------------------------------------------

/** Incertidumbre de un anclaje confirmado por el usuario (A o corrección). */
export const ANCHOR_SIGMA_M = 1
/**
 * Deriva del PDR como fracción de la distancia desde el último anclaje.
 * Es un error de sesgo (crece lineal, no con la raíz): longitud de paso mal
 * calibrada → a lo largo; sesgo de brújula (~3°) → de lado.
 */
const DRIFT_ALONG = 0.05
const DRIFT_CROSS = 0.06
/** Ruido aleatorio de cada paso, como fracción de su longitud. */
const STEP_NOISE = 0.05

/** σ mínima del GPS: ningún teléfono es mejor que esto en la práctica. */
const GPS_MIN_SIGMA_M = 4
/** La precisión que informa el teléfono suele ser optimista. */
const GPS_ACCURACY_INFLATION = 1.5
/**
 * Los errores GPS consecutivos están correlacionados (rebotes en edificios
 * empujan siempre hacia el mismo lado). Usar cada lectura como independiente
 * le daría demasiado peso; se reduce su información según cuántas lecturas
 * caben en el tiempo de correlación.
 */
const GPS_CORRELATION_TIME_S = 20

// ---------------------------------------------------------------------------

function sigmaMax(c: Cov): number {
  const [a, b, d] = c
  const tr = a + d
  const disc = Math.sqrt(Math.max(0, ((a - d) / 2) ** 2 + b * b))
  return Math.sqrt(Math.max(0, tr / 2 + disc))
}

function build(position: LngLat, cov: Cov, distSinceAnchor: number): Estimate {
  return { position, cov, uncertainty: sigmaMax(cov), distSinceAnchor }
}

/** Estimación en un punto conocido (punto de partida o corrección manual). */
export function anchorAt(position: LngLat): Estimate {
  const v = ANCHOR_SIGMA_M ** 2
  return build(position, [v, 0, v], 0)
}

/** Predicción PDR: un paso de `stepLength` m con rumbo `heading` (grados). */
export function applyStep(est: Estimate, heading: number, stepLength: number): Estimate {
  const h = (heading * Math.PI) / 180
  const u: EN = [Math.sin(h), Math.cos(h)] // a lo largo del paso
  const v: EN = [Math.cos(h), -Math.sin(h)] // de lado

  const d0 = est.distSinceAnchor
  const d1 = d0 + stepLength
  const growth = d1 * d1 - d0 * d0
  const white = (STEP_NOISE * stepLength) ** 2
  const qa = DRIFT_ALONG ** 2 * growth + white
  const qc = DRIFT_CROSS ** 2 * growth + white

  const [a, b, d] = est.cov
  const cov: Cov = [
    a + qa * u[0] * u[0] + qc * v[0] * v[0],
    b + qa * u[0] * u[1] + qc * v[0] * v[1],
    d + qa * u[1] * u[1] + qc * v[1] * v[1],
  ]
  const position = offset(est.position, [stepLength * u[0], stepLength * u[1]])
  return build(position, cov, d1)
}

/** σ efectiva de una lectura GPS (m), teniendo en cuenta la correlación temporal. */
export function gpsSigma(accuracy: number, secondsSinceLastUpdate: number): number {
  const base = Math.max(accuracy, GPS_MIN_SIGMA_M) * GPS_ACCURACY_INFLATION
  const n = Math.max(1, GPS_CORRELATION_TIME_S / Math.max(secondsSinceLastUpdate, 1))
  return base * Math.sqrt(n)
}

export interface Innovation {
  /** Vector estimación → GPS en metros. */
  y: EN
  /** Distancia de Mahalanobis² (2 grados de libertad). */
  d2: number
}

/** Qué tan compatible es una lectura con la estimación actual. */
export function innovation(est: Estimate, gps: LngLat, sigma: number): Innovation {
  const y = toLocal(est.position, gps)
  const r = sigma * sigma
  const [a, b, d] = est.cov
  const s00 = a + r
  const s01 = b
  const s11 = d + r
  const det = s00 * s11 - s01 * s01
  const d2 = (s11 * y[0] * y[0] - 2 * s01 * y[0] * y[1] + s00 * y[1] * y[1]) / det
  return { y, d2 }
}

/** Corrección de Kalman con una lectura GPS de σ `sigma` metros. */
export function applyGps(est: Estimate, gps: LngLat, sigma: number, inflate = 0): Estimate {
  const [a0, b0, d0] = est.cov
  // `inflate` permite reconocer que el PDR derivó (lecturas incompatibles persistentes).
  const a = a0 + inflate
  const b = b0
  const d = d0 + inflate
  const r = sigma * sigma
  const y = toLocal(est.position, gps)

  const s00 = a + r
  const s01 = b
  const s11 = d + r
  const det = s00 * s11 - s01 * s01
  const i00 = s11 / det
  const i01 = -s01 / det
  const i11 = s00 / det

  // K = P · S⁻¹
  const k00 = a * i00 + b * i01
  const k01 = a * i01 + b * i11
  const k10 = b * i00 + d * i01
  const k11 = b * i01 + d * i11

  const dx: EN = [k00 * y[0] + k01 * y[1], k10 * y[0] + k11 * y[1]]
  // P' = (I − K) · P
  const na = (1 - k00) * a - k01 * b
  const nb = (1 - k00) * b - k01 * d
  const nd = -k10 * b + (1 - k11) * d
  const cov: Cov = [Math.max(na, 0.01), nb, Math.max(nd, 0.01)]
  return build(offset(est.position, dx), cov, est.distSinceAnchor)
}

export type Confidence = 'alta' | 'media' | 'baja'

/** Estado de calidad del posicionamiento según la incertidumbre del filtro. */
export function confidenceOf(est: Estimate): Confidence {
  if (est.uncertainty < 3) return 'alta'
  if (est.uncertainty < 8) return 'media'
  return 'baja'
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
