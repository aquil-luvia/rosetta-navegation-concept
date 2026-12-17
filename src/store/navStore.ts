import { create } from 'zustand'
import { applyGps, applyStep, INITIAL_VARIANCE, type Estimate, type LngLat } from '../nav/fusion'
import { saveSession, type SavedSession } from '../lib/storage'
import type { GpsFix } from '../sensors/gps'

/**
 * idle       → sin recorrido activo
 * placing-a  → sensores activos, el usuario elige el punto A con la mira
 * navigating → dead reckoning desde A, con corrección GPS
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

  pointA: LngLat | null
  pointB: LngLat | null
  estimate: Estimate | null
  trail: LngLat[]
  steps: number

  follow: boolean
  headingUp: boolean

  setSensorStatus: (status: SensorStatus, error?: string | null) => void
  setHeading: (deg: number) => void
  setGpsError: (message: string | null) => void
  setStepLength: (m: number) => void
  setFollow: (v: boolean) => void
  setHeadingUp: (v: boolean) => void

  registerStep: () => void
  registerGps: (fix: GpsFix) => void

  startPlacingA: () => void
  placeA: (position: LngLat) => void
  markB: () => void
  showSession: (s: SavedSession) => void
  reset: () => void
}

const emptyTrip = {
  pointA: null,
  pointB: null,
  estimate: null,
  trail: [],
  steps: 0,
}

export const useNav = create<NavState>()((set, get) => ({
  phase: 'idle',
  sensorStatus: 'off',
  error: null,
  gpsError: null,
  heading: null,
  gps: null,
  stepLength: 0.7,
  ...emptyTrip,
  follow: true,
  headingUp: false,

  setSensorStatus: (sensorStatus, error = null) => set({ sensorStatus, error }),
  setHeading: (heading) => set({ heading }),
  setGpsError: (gpsError) => set({ gpsError }),
  setStepLength: (stepLength) => set({ stepLength }),
  setFollow: (follow) => set({ follow }),
  setHeadingUp: (headingUp) => set({ headingUp }),

  registerStep: () => {
    const { phase, estimate, heading, stepLength, trail, steps } = get()
    if (phase !== 'navigating' || !estimate || heading == null) return
    const next = applyStep(estimate, heading, stepLength)
    set({ estimate: next, trail: [...trail, next.position], steps: steps + 1 })
  },

  registerGps: (fix) => {
    const { phase, estimate, trail } = get()
    if (phase !== 'navigating' || !estimate) return set({ gps: fix, gpsError: null })
    const next = applyGps(estimate, fix.position, fix.accuracy)
    const moved = next !== estimate
    set({
      gps: fix,
      gpsError: null,
      estimate: next,
      trail: moved ? [...trail, next.position] : trail,
    })
  },

  startPlacingA: () => set({ ...emptyTrip, phase: 'placing-a', follow: true }),

  placeA: (position) =>
    set({
      phase: 'navigating',
      pointA: position,
      estimate: { position, variance: INITIAL_VARIANCE },
      trail: [position],
      steps: 0,
      follow: true,
    }),

  markB: () => {
    const { estimate, pointA, trail, steps } = get()
    if (!estimate || !pointA) return
    const pointB = estimate.position
    set({ phase: 'finished', pointB })
    saveSession({ id: crypto.randomUUID(), createdAt: Date.now(), pointA, pointB, trail, steps }).catch(
      (err: unknown) => set({ error: `No se pudo guardar el recorrido: ${String(err)}` }),
    )
  },

  showSession: (s) =>
    set({
      phase: 'finished',
      pointA: s.pointA,
      pointB: s.pointB,
      trail: s.trail,
      steps: s.steps,
      estimate: null,
    }),

  reset: () => set({ ...emptyTrip, phase: 'idle', error: null }),
}))
