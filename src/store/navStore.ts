import { create } from 'zustand'
import {
  applyGps,
  applyStep,
  GPS_CORRECTION_INTERVAL_MS,
  INITIAL_UNCERTAINTY_M,
  warpTrail,
  type Estimate,
  type LngLat,
} from '../nav/fusion'
import { dataService } from '../services/dataService'
import type { SavedSession } from '../services/types'
import type { GpsFix } from '../sensors/gps'

/**
 * idle       → sin recorrido activo
 * placing-a  → sensores activos, el usuario elige el punto A con la mira
 * navigating → dead reckoning desde A; el GPS solo corrige desvíos grandes.
 *              Con `correcting` el usuario marca un punto conocido para corregir.
 * finished   → punto B marcado (o recorrido guardado cargado)
 */
export type Phase = 'idle' | 'placing-a' | 'navigating' | 'finished'
export type SensorStatus = 'off' | 'requesting' | 'active' | 'denied' | 'unavailable'

interface NavState {
  phase: Phase
  sensorStatus: SensorStatus
  error: string | null
  gpsError: string | null

  heading: number | null
  gps: GpsFix | null
  stepLength: number
  /** Si es false se navega solo con sensores. */
  gpsCorrection: boolean

  /** Id del recorrido actual o mostrado; agrupa fotos y será el id de la sesión. */
  tripId: string | null
  pointA: LngLat | null
  pointB: LngLat | null
  estimate: Estimate | null
  trail: LngLat[]
  steps: number
  /** Veces que el GPS tuvo que corregir la estimación en este recorrido. */
  gpsCorrections: number
  lastCorrectionAt: number
  /** Puntos conocidos marcados por el usuario durante el recorrido. */
  manualFixes: LngLat[]
  /** Índice del trail de la última referencia (A o última corrección manual). */
  anchorIndex: number
  /** El usuario está colocando la mira para una corrección manual. */
  correcting: boolean

  follow: boolean
  headingUp: boolean

  setSensorStatus: (status: SensorStatus, error?: string | null) => void
  setHeading: (deg: number) => void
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
  trail: [],
  steps: 0,
  gpsCorrections: 0,
  lastCorrectionAt: 0,
  manualFixes: [] as LngLat[],
  anchorIndex: 0,
  correcting: false,
}

export const useNav = create<NavState>()((set, get) => ({
  phase: 'idle',
  sensorStatus: 'off',
  error: null,
  gpsError: null,
  heading: null,
  gps: null,
  stepLength: 0.7,
  gpsCorrection: true,
  ...emptyTrip,
  follow: true,
  headingUp: false,

  setSensorStatus: (sensorStatus, error = null) => set({ sensorStatus, error }),
  setHeading: (heading) => set({ heading }),
  setGpsError: (gpsError) => set({ gpsError }),
  setStepLength: (stepLength) => set({ stepLength }),
  setGpsCorrection: (gpsCorrection) => set({ gpsCorrection }),
  setFollow: (follow) => set({ follow }),
  setHeadingUp: (headingUp) => set({ headingUp }),

  registerStep: () => {
    const { phase, estimate, heading, stepLength, trail, steps } = get()
    if (phase !== 'navigating' || !estimate || heading == null) return
    const next = applyStep(estimate, heading, stepLength)
    set({ estimate: next, trail: [...trail, next.position], steps: steps + 1 })
  },

  registerGps: (fix) => {
    const { phase, estimate, trail, gpsCorrection, lastCorrectionAt, gpsCorrections, correcting } = get()
    const now = Date.now()
    const canCorrect =
      phase === 'navigating' &&
      estimate != null &&
      gpsCorrection &&
      !correcting &&
      now - lastCorrectionAt >= GPS_CORRECTION_INTERVAL_MS
    if (!canCorrect) return set({ gps: fix, gpsError: null })

    const next = applyGps(estimate, fix.position, fix.accuracy)
    if (next === estimate) return set({ gps: fix, gpsError: null })
    set({
      gps: fix,
      gpsError: null,
      estimate: next,
      trail: [...trail, next.position],
      gpsCorrections: gpsCorrections + 1,
      lastCorrectionAt: now,
    })
  },

  startPlacingA: () => set({ ...emptyTrip, phase: 'placing-a', follow: true }),

  placeA: (position) =>
    set({
      phase: 'navigating',
      tripId: crypto.randomUUID(),
      pointA: position,
      estimate: { position, uncertainty: INITIAL_UNCERTAINTY_M },
      trail: [position],
      steps: 0,
      gpsCorrections: 0,
      lastCorrectionAt: 0,
      manualFixes: [],
      anchorIndex: 0,
      correcting: false,
      follow: true,
    }),

  startCorrecting: () => {
    if (get().phase === 'navigating') set({ correcting: true, follow: false })
  },

  cancelCorrecting: () => set({ correcting: false, follow: true }),

  applyManualFix: (position) => {
    const { phase, estimate, trail, anchorIndex, manualFixes } = get()
    if (phase !== 'navigating' || !estimate) return
    const warped = warpTrail(trail, anchorIndex, position)
    set({
      estimate: { position, uncertainty: INITIAL_UNCERTAINTY_M },
      trail: warped,
      anchorIndex: warped.length - 1,
      manualFixes: [...manualFixes, position],
      correcting: false,
      follow: true,
      // Evita que el GPS "deshaga" la corrección justo después.
      lastCorrectionAt: Date.now(),
    })
  },

  markB: () => {
    const { estimate, pointA, trail, steps, manualFixes, correcting, tripId } = get()
    if (!estimate || !pointA || !tripId || correcting) return
    const pointB = estimate.position
    set({ phase: 'finished', pointB })
    dataService
      .saveSession({ id: tripId, createdAt: Date.now(), pointA, pointB, trail, steps, fixes: manualFixes })
      .catch((err: unknown) => set({ error: `No se pudo guardar el recorrido: ${String(err)}` }))
  },

  showSession: (s) =>
    set({
      phase: 'finished',
      tripId: s.id,
      pointA: s.pointA,
      pointB: s.pointB,
      trail: s.trail,
      steps: s.steps,
      manualFixes: s.fixes ?? [],
      estimate: null,
    }),

  reset: () => set({ ...emptyTrip, phase: 'idle', error: null }),
}))
