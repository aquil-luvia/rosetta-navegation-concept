import type { SegmentResult } from '../services/types'
import { bearingOf, norm, signedAngle, toLocal, type EN, type LngLat } from './geo'

/**
 * Medición de tramos entre anclajes (propuesta, §6). Mientras caminas se
 * acumula el desplazamiento PDR puro (solo pasos y brújula, sin GPS). Al
 * confirmar el siguiente anclaje se compara con el desplazamiento real entre
 * ambos puntos: así se separa el error de distancia del de rumbo.
 */

/** Por debajo de esto el tramo no aporta información fiable para calibrar (m). */
const MIN_CALIBRATION_DISTANCE_M = 15
/**
 * Errores mayores que esto no son deriva normal de los pasos: lo más probable
 * es que el punto se marcara mal. Se corrige igual, pero el tramo se marca
 * como anómalo y no cuenta para calibrar.
 */
const ANOMALY_DISTANCE_PCT = 50
const ANOMALY_BEARING_DEG = 45

export interface SegmentTracker {
  index: number
  from: LngLat
  startedAt: number
  /** Desplazamiento PDR puro acumulado (Este, Norte) en metros. */
  pdr: EN
  /** Distancia caminada según los pasos (suma de longitudes de paso). */
  walked: number
  steps: number
  gpsUsed: number
}

export function startSegment(index: number, from: LngLat, now: number): SegmentTracker {
  return { index, from, startedAt: now, pdr: [0, 0], walked: 0, steps: 0, gpsUsed: 0 }
}

export function addStep(seg: SegmentTracker, heading: number, stepLength: number): SegmentTracker {
  const h = (heading * Math.PI) / 180
  return {
    ...seg,
    pdr: [seg.pdr[0] + stepLength * Math.sin(h), seg.pdr[1] + stepLength * Math.cos(h)],
    walked: seg.walked + stepLength,
    steps: seg.steps + 1,
  }
}

export function closeSegment(
  seg: SegmentTracker,
  to: LngLat,
  estimateBefore: LngLat,
  uncertaintyBefore: number,
  now: number,
): SegmentResult {
  const ref = toLocal(seg.from, to)
  const refDist = norm(ref)
  const pdrDist = norm(seg.pdr)
  const valid = refDist >= MIN_CALIBRATION_DISTANCE_M && pdrDist > 0
  const distPct = valid ? ((pdrDist - refDist) / refDist) * 100 : null
  const bearingErr = valid ? signedAngle(bearingOf(seg.pdr), bearingOf(ref)) : null
  const anomalous =
    distPct != null &&
    bearingErr != null &&
    (Math.abs(distPct) > ANOMALY_DISTANCE_PCT || Math.abs(bearingErr) > ANOMALY_BEARING_DEG)
  return {
    index: seg.index,
    from: seg.from,
    to,
    startedAt: seg.startedAt,
    endedAt: now,
    steps: seg.steps,
    walkedMeters: seg.walked,
    referenceDistanceMeters: refDist,
    pdrDistanceMeters: pdrDist,
    referenceBearingDegrees: refDist > 0 ? bearingOf(ref) : null,
    pdrBearingDegrees: pdrDist > 0 ? bearingOf(seg.pdr) : null,
    distanceErrorPct: distPct,
    bearingErrorDegrees: bearingErr,
    positionErrorMeters: norm(toLocal(to, estimateBefore)),
    uncertaintyBeforeMeters: uncertaintyBefore,
    gpsUpdates: seg.gpsUsed,
    anomalous,
    calibrationAccepted: valid && !anomalous,
  }
}
