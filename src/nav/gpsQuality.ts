import type { GpsFix } from '../sensors/gps'
import { gpsSigma, innovation, type Estimate } from './fusion'
import { norm, toLocal } from './geo'

/**
 * Evaluación de calidad de cada lectura GPS antes de usarla (propuesta, §5.1).
 * Una lectura no se acepta solo porque llegó: se mira su precisión, su
 * antigüedad, si el salto es físicamente posible caminando, si te estás
 * moviendo y si es compatible con lo que dicen los pasos.
 */

/** Peor precisión aceptable (m). */
export const MAX_GPS_ACCURACY_M = 30
/** Antigüedad máxima de una lectura (ms). */
const MAX_AGE_MS = 5000
/** Velocidad máxima plausible caminando (m/s) entre dos lecturas. */
const MAX_WALK_SPEED_MS = 4
/** Si no hay pasos en este tiempo, estás quieto: el GPS no te mueve (ms). */
const STILL_AFTER_MS = 3000
/** Intervalo mínimo entre correcciones (ms). */
export const MIN_UPDATE_INTERVAL_MS = 2000
/** Mahalanobis² para 2 g.l. al 99,9 %: por encima, la lectura es incompatible. */
const GATE_D2 = 13.8
/** Lecturas incompatibles seguidas tras las que se asume que derivaron los pasos. */
const REANCHOR_STREAK = 5

export type GpsDecision =
  | { kind: 'use'; sigma: number; inflate: number; reason: 'ok' | 'reubicado' }
  | { kind: 'reject'; reason: 'precision' | 'antigua' | 'salto' | 'incompatible' }
  | { kind: 'skip'; reason: 'quieto' | 'frecuencia' }

export interface GpsGateState {
  /** Última lectura recibida (para medir saltos). */
  lastRaw: GpsFix | null
  /** Momento de la última corrección aplicada (ms). */
  lastUsedAt: number
  /** Lecturas incompatibles consecutivas. */
  streak: number
}

export const initialGate: GpsGateState = { lastRaw: null, lastUsedAt: 0, streak: 0 }

export function evaluateGps(
  fix: GpsFix,
  est: Estimate,
  gate: GpsGateState,
  lastStepAt: number,
  now: number,
): { decision: GpsDecision; gate: GpsGateState } {
  const next: GpsGateState = { ...gate, lastRaw: fix }

  if (fix.accuracy > MAX_GPS_ACCURACY_M) return { decision: { kind: 'reject', reason: 'precision' }, gate: next }
  if (now - fix.timestamp > MAX_AGE_MS) return { decision: { kind: 'reject', reason: 'antigua' }, gate: next }

  if (gate.lastRaw) {
    const dt = (fix.timestamp - gate.lastRaw.timestamp) / 1000
    if (dt > 0.5) {
      // Se descuenta la precisión de ambas lecturas: solo cuenta el salto "imposible".
      const jump = norm(toLocal(gate.lastRaw.position, fix.position)) - fix.accuracy - gate.lastRaw.accuracy
      // Un salto rechazado no pasa a ser la referencia: la siguiente lectura se
      // compara con la última buena. Como el salto permitido crece con el
      // tiempo, si la señal se movió de verdad acaba aceptándose.
      if (jump / dt > MAX_WALK_SPEED_MS) return { decision: { kind: 'reject', reason: 'salto' }, gate }
    }
  }

  if (now - lastStepAt > STILL_AFTER_MS) return { decision: { kind: 'skip', reason: 'quieto' }, gate: next }
  if (now - gate.lastUsedAt < MIN_UPDATE_INTERVAL_MS) {
    return { decision: { kind: 'skip', reason: 'frecuencia' }, gate: next }
  }

  const sinceLast = gate.lastUsedAt > 0 ? (now - gate.lastUsedAt) / 1000 : MIN_UPDATE_INTERVAL_MS / 1000
  const sigma = gpsSigma(fix.accuracy, sinceLast)
  const { y, d2 } = innovation(est, fix.position, sigma)

  if (d2 > GATE_D2) {
    const streak = gate.streak + 1
    if (streak < REANCHOR_STREAK) {
      return { decision: { kind: 'reject', reason: 'incompatible' }, gate: { ...next, streak } }
    }
    // Varias lecturas seguidas, coherentes entre sí, contradicen a los pasos:
    // lo más probable es que los pasos hayan derivado. Se amplía la
    // incertidumbre para que el GPS pueda reubicarte.
    const inflate = (y[0] * y[0] + y[1] * y[1]) / 2
    return {
      decision: { kind: 'use', sigma, inflate, reason: 'reubicado' },
      gate: { ...next, streak: 0, lastUsedAt: now },
    }
  }

  return { decision: { kind: 'use', sigma, inflate: 0, reason: 'ok' }, gate: { ...next, streak: 0, lastUsedAt: now } }
}
