import { create } from 'zustand'
import { fitCalibration, type CalibrationFit } from '../nav/calibration'
import { offset, type LngLat } from '../nav/geo'
import { addStep, closeSegment, startSegment, type SegmentTracker } from '../nav/segments'
import { dataService } from '../services/dataService'
import type { CalibrationProfile, SegmentResult } from '../services/types'
import { useNav } from './navStore'

/**
 * Calibración por tramos (opcional y borrable). El usuario marca un punto
 * conocido, camina al siguiente, lo marca, y así varias veces. Con los tramos
 * se ajustan la longitud de paso efectiva y el sesgo de la brújula.
 * Mientras se calibra se usa el rumbo sin corregir y la longitud de paso
 * manual, para medir el error real de los sensores.
 */

interface CalibrationSession {
  /** Puntos marcados, en orden. */
  points: LngLat[]
  segment: SegmentTracker | null
  segments: SegmentResult[]
  /** Posición según los pasos desde el último punto (solo para mostrar). */
  estimate: LngLat | null
  /** Longitud de paso con la que se mide. */
  baseStepLength: number
}

interface CalibrationState {
  profile: CalibrationProfile | null
  session: CalibrationSession | null
  /** Resultado al terminar, pendiente de guardar o descartar. */
  fit: CalibrationFit | null
  error: string | null

  load: () => Promise<void>
  start: () => void
  mark: (position: LngLat) => void
  step: (rawHeading: number) => void
  finish: () => void
  save: () => void
  discard: () => void
  setEnabled: (enabled: boolean) => void
  remove: () => void
}

/** Aplica (o retira) el perfil a la navegación. */
function apply(profile: CalibrationProfile | null) {
  useNav
    .getState()
    .setCalibration(profile?.enabled ? { stepLength: profile.stepLength, headingBias: profile.headingBias } : null)
}

export const useCalibration = create<CalibrationState>()((set, get) => ({
  profile: null,
  session: null,
  fit: null,
  error: null,

  load: async () => {
    try {
      const profile = await dataService.loadCalibration()
      set({ profile })
      apply(profile)
    } catch (err) {
      set({ error: `No se pudo cargar la calibración: ${String(err)}` })
    }
  },

  start: () =>
    set({
      session: { points: [], segment: null, segments: [], estimate: null, baseStepLength: useNav.getState().stepLength },
      fit: null,
      error: null,
    }),

  mark: (position) => {
    const s = get().session
    if (!s) return
    const now = Date.now()
    const index = (s.segment?.index ?? 0) + 1
    const segments =
      s.segment && s.estimate ? [...s.segments, closeSegment(s.segment, position, s.estimate, 0, now)] : s.segments
    set({
      session: {
        ...s,
        points: [...s.points, position],
        segment: startSegment(index, position, now),
        segments,
        estimate: position,
      },
    })
  },

  step: (rawHeading) => {
    const s = get().session
    if (!s?.segment || !s.estimate) return
    const L = s.baseStepLength
    const h = (rawHeading * Math.PI) / 180
    set({
      session: {
        ...s,
        segment: addStep(s.segment, rawHeading, L),
        estimate: offset(s.estimate, [L * Math.sin(h), L * Math.cos(h)]),
      },
    })
  },

  finish: () => {
    const s = get().session
    if (!s) return
    const fit = fitCalibration(s.segments, s.baseStepLength)
    set({ fit, error: fit ? null : 'Hacen falta al menos 2 tramos de 15 m o más, sin anomalías.' })
  },

  save: () => {
    const { fit } = get()
    if (!fit) return
    const profile: CalibrationProfile = {
      enabled: true,
      stepLength: fit.stepLength,
      headingBias: fit.headingBias,
      scale: fit.scale,
      residualPct: fit.residualPct,
      segments: fit.used,
      totalDistanceM: fit.totalDistanceM,
      quality: fit.quality,
      createdAt: Date.now(),
    }
    set({ profile, session: null, fit: null })
    apply(profile)
    dataService
      .saveCalibration(profile)
      .catch((err: unknown) => set({ error: `No se pudo guardar la calibración: ${String(err)}` }))
  },

  discard: () => set({ session: null, fit: null, error: null }),

  setEnabled: (enabled) => {
    const { profile } = get()
    if (!profile) return
    const next = { ...profile, enabled }
    set({ profile: next })
    apply(next)
    dataService
      .saveCalibration(next)
      .catch((err: unknown) => set({ error: `No se pudo guardar la calibración: ${String(err)}` }))
  },

  remove: () => {
    set({ profile: null })
    apply(null)
    dataService
      .deleteCalibration()
      .catch((err: unknown) => set({ error: `No se pudo borrar la calibración: ${String(err)}` }))
  },
}))
