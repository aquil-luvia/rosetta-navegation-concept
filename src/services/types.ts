import type { LngLat } from '../nav/geo'

/**
 * Modelos de datos que se intercambian con el almacenamiento.
 * Son los mismos que recibirá el backend cuando exista.
 */

export interface Zone {
  id: string
  name: string
  /** Vértices del polígono, sin repetir el primero al final. */
  ring: LngLat[]
  createdAt: number
}

export interface SavedSession {
  id: string
  createdAt: number
  pointA: LngLat
  pointB: LngLat
  trail: LngLat[]
  steps: number
  /** Puntos de corrección manual (opcional: las sesiones antiguas no lo tienen). */
  fixes?: LngLat[]
  /** Medición de cada tramo entre anclajes (desde v0.7). */
  segments?: SegmentResult[]
  /** Registro de lecturas GPS y qué se hizo con cada una (desde v0.7). */
  gpsLog?: GpsLogEntry[]
  /** Longitud de paso usada en el recorrido. */
  stepLength?: number
}

/**
 * Resultado de un tramo entre dos anclajes: compara el desplazamiento según
 * los pasos (PDR puro, sin GPS) con el desplazamiento real entre los puntos.
 * Es la base para la calibración adaptativa.
 */
export interface SegmentResult {
  index: number
  from: LngLat
  to: LngLat
  startedAt: number
  endedAt: number
  steps: number
  /** Suma de longitudes de paso (lo caminado, con curvas). */
  walkedMeters: number
  /** Distancia en línea recta entre los dos anclajes. */
  referenceDistanceMeters: number
  /** Desplazamiento neto según los pasos. */
  pdrDistanceMeters: number
  referenceBearingDegrees: number | null
  pdrBearingDegrees: number | null
  /** + = los pasos sobreestiman la distancia. Null si el tramo es muy corto. */
  distanceErrorPct: number | null
  /** + = los pasos giran a la derecha del rumbo real. Null si es muy corto. */
  bearingErrorDegrees: number | null
  /** Distancia entre la posición fusionada justo antes y el anclaje. */
  positionErrorMeters: number
  uncertaintyBeforeMeters: number
  gpsUpdates: number
  /** Error demasiado grande para ser deriva: probablemente el punto se marcó mal. */
  anomalous?: boolean
  calibrationAccepted: boolean
}

export interface GpsLogEntry {
  t: number
  position: LngLat
  accuracy: number
  decision: 'use' | 'reject' | 'skip'
  reason: string
}

/** Datos de una foto sin la imagen (ligeros, para listar y pintar en el mapa). */
export interface PhotoMeta {
  id: string
  /** Recorrido en el que se tomó (= id de la sesión al guardarla). */
  tripId: string | null
  createdAt: number
  /** Posición estimada por los sensores al tomar la foto. */
  position: LngLat
  /** Incertidumbre de esa posición en metros. */
  uncertainty: number | null
  /** Rumbo del teléfono (0 = norte) al tomar la foto. */
  heading: number | null
  /** Nombres de las zonas en las que estaba. */
  zones: string[]
  width: number
  height: number
}

export interface PhotoRecord extends PhotoMeta {
  blob: Blob
}

/** Punto de coordenadas conocidas para anclar la posición (partida, correcciones, calibración). */
export interface KnownPoint {
  id: string
  name: string
  position: LngLat
  createdAt: number
}

/** Perfil de calibración por tramos del dispositivo. Opcional y borrable. */
export interface CalibrationProfile {
  /** Si es false se guarda pero no se aplica. */
  enabled: boolean
  /** Longitud de paso efectiva (m). */
  stepLength: number
  /** Sesgo de la brújula (°): se resta al rumbo medido. */
  headingBias: number
  scale: number
  residualPct: number
  segments: number
  totalDistanceM: number
  quality: 'buena' | 'dudosa' | 'mala'
  createdAt: number
}
