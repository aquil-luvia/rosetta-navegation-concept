type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number }

/** Suavizado del rumbo (0–1). Más bajo = más estable pero con más retraso. */
const SMOOTHING = 0.2

function screenAngle(): number {
  return screen.orientation?.angle ?? 0
}

/**
 * Rumbo de la brújula en grados (0 = norte, sentido horario), referido a la
 * parte superior de la pantalla.
 * - iOS: `webkitCompassHeading`.
 * - Android: evento `deviceorientationabsolute` (alpha respecto al norte).
 *
 * Nota: con `360 - alpha` el rumbo es correcto con el teléfono más o menos
 * horizontal, que es como se sostiene al navegar. Con el teléfono vertical
 * habría que compensar inclinación (beta/gamma).
 */
export function startHeading(onHeading: (deg: number) => void): () => void {
  let usingAbsolute = false
  let sin = 0
  let cos = 0
  let initialized = false

  const emit = (raw: number) => {
    const rad = (((raw + screenAngle()) % 360) * Math.PI) / 180
    if (!initialized) {
      sin = Math.sin(rad)
      cos = Math.cos(rad)
      initialized = true
    } else {
      // Media móvil circular: evita el salto 359° → 0°.
      sin += SMOOTHING * (Math.sin(rad) - sin)
      cos += SMOOTHING * (Math.cos(rad) - cos)
    }
    const deg = (Math.atan2(sin, cos) * 180) / Math.PI
    onHeading((deg + 360) % 360)
  }

  const handle = (e: DeviceOrientationEvent) => {
    const ios = (e as IOSOrientationEvent).webkitCompassHeading
    if (typeof ios === 'number' && !Number.isNaN(ios)) return emit(ios)
    if (e.absolute && e.alpha != null) emit(360 - e.alpha)
  }

  const onAbsolute = (e: Event) => {
    usingAbsolute = true
    handle(e as DeviceOrientationEvent)
  }
  const onRelative = (e: Event) => {
    if (!usingAbsolute) handle(e as DeviceOrientationEvent)
  }

  window.addEventListener('deviceorientationabsolute', onAbsolute)
  window.addEventListener('deviceorientation', onRelative)
  return () => {
    window.removeEventListener('deviceorientationabsolute', onAbsolute)
    window.removeEventListener('deviceorientation', onRelative)
  }
}

/** Diferencia angular mínima en grados (0–180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}
