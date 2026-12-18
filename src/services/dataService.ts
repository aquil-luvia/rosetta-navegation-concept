import { createStore, del, get, set, update, values } from 'idb-keyval'
import type { CalibrationProfile, KnownPoint, PhotoMeta, PhotoRecord, SavedSession, Zone } from './types'

/**
 * Punto único de acceso a los datos. Hoy todo se guarda en el dispositivo
 * (simulación del backend). Cuando exista el backend, basta con escribir una
 * implementación HTTP de esta interfaz y cambiarla abajo en `dataService`:
 * el resto de la app no cambia.
 */
export interface DataService {
  listZones(): Promise<Zone[]>
  saveZones(zones: Zone[]): Promise<void>

  listKnownPoints(): Promise<KnownPoint[]>
  saveKnownPoints(points: KnownPoint[]): Promise<void>

  loadCalibration(): Promise<CalibrationProfile | null>
  saveCalibration(profile: CalibrationProfile): Promise<void>
  deleteCalibration(): Promise<void>

  saveSession(session: SavedSession): Promise<void>
  loadLastSession(): Promise<SavedSession | null>

  savePhoto(photo: PhotoRecord): Promise<void>
  listPhotos(tripId: string): Promise<PhotoMeta[]>
  getPhotoBlob(id: string): Promise<Blob | null>
  deletePhoto(id: string): Promise<void>
}

// ---------------------------------------------------------------------------
// Implementación local: localStorage (zonas) + IndexedDB (recorridos y fotos)
// ---------------------------------------------------------------------------

const ZONES_KEY = 'navegacion-concept:zones'
const KNOWN_POINTS_KEY = 'navegacion-concept:known-points'
const CALIBRATION_KEY = 'navegacion-concept:calibration'
const SESSIONS_KEY = 'sessions'
// Metadatos y binarios en almacenes separados: listar fotos no carga las imágenes.
const photoMetaStore = createStore('navegacion-concept-photo-meta', 'meta')
const photoBlobStore = createStore('navegacion-concept-photo-blobs', 'blobs')

const localDataService: DataService = {
  async listZones() {
    const raw = localStorage.getItem(ZONES_KEY)
    return raw ? (JSON.parse(raw) as Zone[]) : []
  },

  async saveZones(zones) {
    localStorage.setItem(ZONES_KEY, JSON.stringify(zones))
  },

  async listKnownPoints() {
    const raw = localStorage.getItem(KNOWN_POINTS_KEY)
    return raw ? (JSON.parse(raw) as KnownPoint[]) : []
  },

  async saveKnownPoints(points) {
    localStorage.setItem(KNOWN_POINTS_KEY, JSON.stringify(points))
  },

  async loadCalibration() {
    const raw = localStorage.getItem(CALIBRATION_KEY)
    return raw ? (JSON.parse(raw) as CalibrationProfile) : null
  },

  async saveCalibration(profile) {
    localStorage.setItem(CALIBRATION_KEY, JSON.stringify(profile))
  },

  async deleteCalibration() {
    localStorage.removeItem(CALIBRATION_KEY)
  },

  async saveSession(session) {
    await update<SavedSession[]>(SESSIONS_KEY, (all) => [...(all ?? []), session])
  },

  async loadLastSession() {
    const all = await get<SavedSession[]>(SESSIONS_KEY)
    return all?.at(-1) ?? null
  },

  async savePhoto({ blob, ...meta }) {
    await set(meta.id, blob, photoBlobStore)
    await set(meta.id, meta, photoMetaStore)
  },

  async listPhotos(tripId) {
    const all = await values<PhotoMeta>(photoMetaStore)
    return all.filter((p) => p.tripId === tripId).sort((a, b) => a.createdAt - b.createdAt)
  },

  async getPhotoBlob(id) {
    return (await get<Blob>(id, photoBlobStore)) ?? null
  },

  async deletePhoto(id) {
    await del(id, photoMetaStore)
    await del(id, photoBlobStore)
  },
}

export const dataService: DataService = localDataService
