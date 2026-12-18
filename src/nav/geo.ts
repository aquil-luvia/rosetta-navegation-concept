/** [longitud, latitud], el orden que usan GeoJSON, turf y maplibre. */
export type LngLat = [number, number]

/** Vector local Este-Norte en metros. */
export type EN = [number, number]

const EARTH_RADIUS_M = 6371008.8
const RAD = Math.PI / 180

/**
 * Plano tangente local (Este-Norte) alrededor de `origin`. A escala de campo
 * (unos km) el error de esta aproximación es despreciable, y permite hacer
 * todo el cálculo del filtro en metros en lugar de en grados.
 */
function metersPerDegree(lat: number): EN {
  const mLat = EARTH_RADIUS_M * RAD
  return [mLat * Math.cos(lat * RAD), mLat]
}

/** Desplazamiento en metros (Este, Norte) desde `from` hasta `to`. */
export function toLocal(from: LngLat, to: LngLat): EN {
  const [mLng, mLat] = metersPerDegree(from[1])
  return [(to[0] - from[0]) * mLng, (to[1] - from[1]) * mLat]
}

/** Punto desplazado `en` metros (Este, Norte) desde `p`. */
export function offset(p: LngLat, en: EN): LngLat {
  const [mLng, mLat] = metersPerDegree(p[1])
  return [p[0] + en[0] / mLng, p[1] + en[1] / mLat]
}

export function norm(v: EN): number {
  return Math.hypot(v[0], v[1])
}

/** Rumbo de un vector Este-Norte en grados (0 = norte, sentido horario). */
export function bearingOf(v: EN): number {
  return ((Math.atan2(v[0], v[1]) / RAD) + 360) % 360
}

/** Diferencia angular con signo en (-180, 180]: a - b. */
export function signedAngle(a: number, b: number): number {
  const d = (((a - b) % 360) + 540) % 360 - 180
  return d === -180 ? 180 : d
}
