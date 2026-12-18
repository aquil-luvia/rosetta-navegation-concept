import type { SegmentResult } from '../services/types'
import { signedAngle, type EN } from './geo'

/**
 * Calibración por tramos: con varios tramos entre puntos conocidos se estima
 * la escala de distancia (→ longitud de paso efectiva) y el sesgo de la
 * brújula que mejor llevan los desplazamientos de los pasos a los reales.
 *
 * Ajuste de mínimos cuadrados de una similitud 2D (escala s y rotación θ):
 *   min Σ | rᵢ − s·R(θ)·pᵢ |²
 * con solución cerrada:
 *   a = Σ pᵢ·rᵢ,  b = Σ pᵢ×rᵢ,  θ = atan2(b, a),  s = √(a² + b²) / Σ|pᵢ|²
 * Los tramos largos pesan más de forma natural (sus vectores son mayores).
 */

/** Rango de escala plausible: fuera de esto la calibración no es fiable. */
const SCALE_MIN = 0.7
const SCALE_MAX = 1.4
const MAX_BIAS_DEG = 25
/** Residuo relativo (%) por debajo del cual la calibración es buena / aceptable. */
const GOOD_RESIDUAL_PCT = 3
const BAD_RESIDUAL_PCT = 8
/** Distancia total recomendada (m). */
const RECOMMENDED_TOTAL_M = 100
/** Dos tramos cuyas direcciones difieren al menos esto cuentan como direcciones distintas. */
const DISTINCT_DIRECTION_DEG = 60

export type CalibrationQuality = 'buena' | 'dudosa' | 'mala'

export interface CalibrationFit {
  /** Tramos usados en el ajuste (válidos y no anómalos). */
  used: number
  /** Factor de escala: distancia real = distancia de los pasos × scale. */
  scale: number
  /** Longitud de paso efectiva (m). */
  stepLength: number
  /** Sesgo de la brújula (°): positivo = marca a la derecha del rumbo real. */
  headingBias: number
  /** Residuo medio por tramo después del ajuste (m). */
  residualRmsM: number
  /** Residuo total relativo a la distancia recorrida (%). */
  residualPct: number
  totalDistanceM: number
  multiDirection: boolean
  quality: CalibrationQuality
  /** Motivos que bajan la calidad, en palabras para el usuario. */
  notes: string[]
}

function vec(distance: number, bearing: number): EN {
  const h = (bearing * Math.PI) / 180
  return [distance * Math.sin(h), distance * Math.cos(h)]
}

/** Tramos aptos: medidos (≥15 m) y no anómalos. */
export function usableSegments(segments: SegmentResult[]): SegmentResult[] {
  return segments.filter(
    (s) => s.calibrationAccepted && s.referenceBearingDegrees != null && s.pdrBearingDegrees != null,
  )
}

/**
 * @param baseStepLength Longitud de paso con la que se midieron los tramos.
 * Devuelve null si hay menos de 2 tramos aptos.
 */
export function fitCalibration(segments: SegmentResult[], baseStepLength: number): CalibrationFit | null {
  const usable = usableSegments(segments)
  if (usable.length < 2) return null

  const pairs = usable.map((s) => ({
    p: vec(s.pdrDistanceMeters, s.pdrBearingDegrees!),
    r: vec(s.referenceDistanceMeters, s.referenceBearingDegrees!),
    bearing: s.referenceBearingDegrees!,
  }))

  let a = 0
  let b = 0
  let pp = 0
  let rr = 0
  for (const { p, r } of pairs) {
    a += p[0] * r[0] + p[1] * r[1]
    // Producto cruz en (Este, Norte): positivo = r está girado a la izquierda de p.
    b += p[0] * r[1] - p[1] * r[0]
    pp += p[0] * p[0] + p[1] * p[1]
    rr += r[0] * r[0] + r[1] * r[1]
  }
  const theta = Math.atan2(b, a) // giro antihorario que lleva p a r
  const scale = Math.hypot(a, b) / pp

  let sse = 0
  const c = Math.cos(theta)
  const sn = Math.sin(theta)
  for (const { p, r } of pairs) {
    const fx = scale * (c * p[0] - sn * p[1])
    const fy = scale * (sn * p[0] + c * p[1])
    sse += (r[0] - fx) ** 2 + (r[1] - fy) ** 2
  }

  // En rumbos (sentido horario) un giro antihorario θ corrige un sesgo de +θ:
  // la brújula marcaba θ grados a la derecha.
  const headingBias = (theta * 180) / Math.PI
  const residualRmsM = Math.sqrt(sse / pairs.length)
  const residualPct = (Math.sqrt(sse) / Math.sqrt(rr)) * 100
  const totalDistanceM = usable.reduce((sum, s) => sum + s.referenceDistanceMeters, 0)
  const multiDirection = pairs.some((x, i) =>
    pairs.some((y, j) => j > i && Math.abs(signedAngle(x.bearing, y.bearing)) >= DISTINCT_DIRECTION_DEG),
  )

  const notes: string[] = []
  let quality: CalibrationQuality = 'buena'
  const lower = (to: CalibrationQuality, note: string) => {
    notes.push(note)
    if (to === 'mala' || quality === 'buena') quality = to
  }

  if (scale < SCALE_MIN || scale > SCALE_MAX) lower('mala', 'La escala está fuera de lo razonable: revisa los puntos.')
  if (Math.abs(headingBias) > MAX_BIAS_DEG) lower('mala', 'La brújula se desvía demasiado: aléjate de estructuras metálicas.')
  if (residualPct > BAD_RESIDUAL_PCT) lower('mala', 'Los tramos no son coherentes entre sí: algún punto puede estar mal.')
  else if (residualPct > GOOD_RESIDUAL_PCT) lower('dudosa', 'Los tramos no encajan del todo: añade más tramos.')
  if (usable.length < 3) lower('dudosa', 'Con 2 tramos la calibración es frágil: usa 3 o más.')
  if (!multiDirection) lower('dudosa', 'Todos los tramos van en la misma dirección: incluye giros.')
  if (totalDistanceM < RECOMMENDED_TOTAL_M) lower('dudosa', `Recorrido corto: se recomiendan ${RECOMMENDED_TOTAL_M} m o más.`)

  return {
    used: usable.length,
    scale,
    stepLength: baseStepLength * scale,
    headingBias,
    residualRmsM,
    residualPct,
    totalDistanceM,
    multiDirection,
    quality,
    notes,
  }
}
