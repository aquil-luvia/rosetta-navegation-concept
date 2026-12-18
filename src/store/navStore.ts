import { create } from 'zustand'
import { anchorAt, applyGps, applyStep, warpTrail, type Estimate, type LngLat } from '../nav/fusion'
import { evaluateGps, initialGate, type GpsGateState } from '../nav/gpsQuality'
import { addStep, closeSegment, startSegment, type SegmentTracker } from '../nav/segments'
import { dataService } from '../services/dataService'
import type { GpsLogEntry, SavedSession, SegmentResult } from '../services/types'
import type { GpsFix } from '../sensors/gps'

/**
 * idle       → sin recorrido activo
 * placing-a  → sensores activos, el usuario elige el punto A con la mira
 * navigating → fusión de pasos + GPS (filtro de Kalman) desde A.
 *              Con `correcting` el usuario marca un punto conocido (anclaje).
 * finished   → punto B marcado (o recorrido guardado cargado)
 * calibrating → calibración por tramos (opcional), ver calibrationStore
 */
export type Phase = 'idle' | 'placing-a' | 'navigating' | 'finished' | 'calibrating'

/** Calibración aplicada a la navegación (opcional). */
export interface AppliedCalibration {
  stepLength: number
  headingBias: number
}
export type SensorStatus = 'off' | 'requesting' | 'active' | 'denied' | 'unavailable'

/** Límite del registro de lecturas GPS por recorrido (~1 h a 1 Hz). */
const GPS_LOG_LIMIT = 4000

interface NavState {
  phase: Phase
  sensorStatus: SensorStatus
  error: string | null
  gpsError: string | null

  /** Rumbo corregido con la calibración (el que usa la navegación). */
  heading: number | null
  /** Rumbo de la brújula sin corregir. */
  rawHeading: number | null
  gps: GpsFix | null
  /** Longitud de paso manual. */
  stepLength: number
  /** Calibración en uso, o null. Si existe, su longitud de paso sustituye a la manual. */
  calibration: AppliedCalibration | null
  /** Si es false se navega solo con pasos y brújula. */
  gpsCorrection: boolean

  /** Id del recorrido actual o mostrado; agrupa fotos y será el id de la sesión. */
  tripId: string | null
  pointA: LngLat | null
  pointB: LngLat | null
  estimate: Estimate | null
  trail: LngLat[]
  steps: number
  lastStepAt: number

  /** Estado de la evaluación de calidad GPS. */
  gate: GpsGateState
  gpsUsed: number
  gpsReceived: number
  gpsLog: GpsLogEntry[]

  /** Puntos conocidos marcados por el usuario durante el recorrido. */
  manualFixes: LngLat[]
  /** Índice del trail de la última referencia (A o última corrección manual). */
  anchorIndex: number
  /** Tramo en curso desde el último anclaje. */
  segment: SegmentTracker | null
  /** Tramos cerrados en este recorrido. */
  segments: SegmentResult[]
  /** El usuario está colocando la mira para una corrección manual. */
  correcting: boolean

  follow: boolean
  headingUp: boolean

  setSensorStatus: (status: SensorStatus, error?: string | null) => void
  setHeading: (rawDeg: number) => void
  setCalibration: (c: AppliedCalibration | null) => void
  startCalibrating: () => void
  setGpsError: (message: string | null) => void
  setStepLength: (m: number) => void
  setGpsCorrection: (v: boolean) => void
  setFollow: (v: boolean) => void
  setHeadingUp: (v: boolean) => void

  registerStep: () => void
  registerGps: (fix: GpsFix) => void

  startPlacingA: () => void
  placeA: (position: LngLat) => void
  startCorrecting: () => void
  cancelCorrecting: () => void
  applyManualFix: (position: LngLat) => void
  markB: () => void
  showSession: (s: SavedSession) => void
  reset: () => void
}

const emptyTrip = {
  tripId: null as string | null,
  pointA: null,
  pointB: null,
  estimate: null,
  trail: [] as LngLat[],
  steps: 0,
  lastStepAt: 0,
  gate: initialGate,
  gpsUsed: 0,
  gpsReceived: 0,
  gpsLog: [] as GpsLogEntry[],
  manualFixes: [] as LngLat[],
  anchorIndex: 0,
  segment: null as SegmentTracker | null,
  segments: [] as SegmentResult[],
  correcting: false,
}

export const useNav = create<NavState>()((set, get) => ({
  phase: 'idle',
  sensorStatus: 'off',
  error: null,
  gpsError: null,
  heading: null,
  rawHeading: null,
  gps: null,
  stepLength: 0.7,
  calibration: null,
  gpsCorrection: true,
  ...emptyTrip,
  follow: true,
  headingUp: false,

  setSensorStatus: (sensorStatus, error = null) => set({ sensorStatus, error }),
  setHeading: (raw) => {
    const bias = get().calibration?.headingBias ?? 0
    set({ rawHeading: raw, heading: (((raw - bias) % 360) + 360) % 360 })
  },
  setCalibration: (calibration) => {
    const raw = get().rawHeading
    const bias = calibration?.headingBias ?? 0
    set({ calibration, heading: raw == null ? null : (((raw - bias) % 360) + 360) % 360 })
  },
  startCalibrating: () => set({ ...emptyTrip, phase: 'calibrating', follow: false }),
  setGpsError: (gpsError) => set({ gpsError }),
  setStepLength: (stepLength) => set({ stepLength }),
  setGpsCorrection: (gpsCorrection) => set({ gpsCorrection }),
  setFollow: (follow) => set({ follow }),
  setHeadingUp: (headingUp) => set({ headingUp }),

  registerStep: () => {
    const { phase, estimate, heading, calibration, trail, steps, segment } = get()
    if (phase !== 'navigating' || !estimate || heading == null) return
    const stepLength = calibration?.stepLength ?? get().stepLength
    const next = applyStep(estimate, heading, stepLength)
    set({
      estimate: next,
      trail: [...trail, next.position],
      steps: steps + 1,
      lastStepAt: Date.now(),
      segment: segment ? addStep(segment, heading, stepLength) : segment,
    })
  },

  registerGps: (fix) => {
    const s = get()
    if (s.phase !== 'navigating' || !s.estimate || !s.gpsCorrection || s.correcting) {
      return set({ gps: fix, gpsError: null })
    }

    const now = Date.now()
    const { decision, gate } = evaluateGps(fix, s.estimate, s.gate, s.lastStepAt, now)
    const entry: GpsLogEntry = {
      t: fix.timestamp,
      position: fix.position,
      accuracy: fix.accuracy,
      decision: decision.kind,
      reason: decision.reason,
    }
    const gpsLog = s.gpsLog.length < GPS_LOG_LIMIT ? [...s.gpsLog, entry] : s.gpsLog
    const base = { gps: fix, gpsError: null, gate, gpsLog, gpsReceived: s.gpsReceived + 1 }

    if (decision.kind !== 'use') return set(base)

    const next = applyGps(s.estimate, fix.position, decision.sigma, decision.inflate)
    set({
      ...base,
      estimate: next,
      trail: [...s.trail, next.position],
      gpsUsed: s.gpsUsed + 1,
      segment: s.segment ? { ...s.segment, gpsUsed: s.segment.gpsUsed + 1 } : s.segment,
    })
  },

  startPlacingA: () => set({ ...emptyTrip, phase: 'placing-a', follow: true }),

  placeA: (position) => {
    const now = Date.now()
    set({
      ...emptyTrip,
      phase: 'navigating',
      tripId: crypto.randomUUID(),
      pointA: position,
      estimate: anchorAt(position),
      trail: [position],
      segment: startSegment(1, position, now),
      follow: true,
    })
  },

  startCorrecting: () => {
    if (get().phase === 'navigating') set({ correcting: true, follow: false })
  },

  cancelCorrecting: () => set({ correcting: false, follow: true }),

  applyManualFix: (position) => {
    const { phase, estimate, trail, anchorIndex, manualFixes, segment, segments } = get()
    if (phase !== 'navigating' || !estimate) return
    const now = Date.now()
    const result = segment ? closeSegment(segment, position, estimate.position, estimate.uncertainty, now) : null
    const warped = warpTrail(trail, anchorIndex, position)
    set({
      estimate: anchorAt(position),
      trail: warped,
      anchorIndex: warped.length - 1,
      manualFixes: [...manualFixes, position],
      segment: startSegment((segment?.index ?? 0) + 1, position, now),
      segments: result ? [...segments, result] : segments,
      correcting: false,
      follow: true,
      // El GPS no puede corregir justo después: tu marca manda.
      gate: { ...get().gate, lastUsedAt: now, streak: 0 },
    })
  },

  markB: () => {
    const s = get()
    if (!s.estimate || !s.pointA || !s.tripId || s.correcting) return
    const pointB = s.estimate.position
    set({ phase: 'finished', pointB })
    dataService
      .saveSession({
        id: s.tripId,
        createdAt: Date.now(),
        pointA: s.pointA,
        pointB,
        trail: s.trail,
        steps: s.steps,
        fixes: s.manualFixes,
        segments: s.segments,
        gpsLog: s.gpsLog,
        stepLength: s.calibration?.stepLength ?? s.stepLength,
      })
      .catch((err: unknown) => set({ error: `No se pudo guardar el recorrido: ${String(err)}` }))
  },

  showSession: (s) =>
    set({
      ...emptyTrip,
      phase: 'finished',
      tripId: s.id,
      pointA: s.pointA,
      pointB: s.pointB,
      trail: s.trail,
      steps: s.steps,
      manualFixes: s.fixes ?? [],
      segments: s.segments ?? [],
    }),

  reset: () => set({ ...emptyTrip, phase: 'idle', error: null }),
}))
