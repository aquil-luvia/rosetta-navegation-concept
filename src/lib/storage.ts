import { get, update } from 'idb-keyval'
import type { LngLat } from '../nav/fusion'

export interface SavedSession {
  id: string
  createdAt: number
  pointA: LngLat
  pointB: LngLat
  trail: LngLat[]
  steps: number
  /** Puntos de corrección manual (opcional: las sesiones antiguas no lo tienen). */
  fixes?: LngLat[]
}

const KEY = 'sessions'

export async function saveSession(session: SavedSession): Promise<void> {
  await update<SavedSession[]>(KEY, (all) => [...(all ?? []), session])
}

export async function loadLastSession(): Promise<SavedSession | null> {
  const all = await get<SavedSession[]>(KEY)
  return all?.at(-1) ?? null
}
