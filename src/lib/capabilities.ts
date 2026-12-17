export interface Capabilities {
  /** Pantalla táctil como puntero principal (móvil / tablet). */
  touch: boolean
  motion: boolean
  orientation: boolean
  geolocation: boolean
  wakeLock: boolean
  /** iOS: los sensores requieren permiso explícito tras un gesto del usuario. */
  needsPermission: boolean
}

type WithPermission = { requestPermission?: () => Promise<PermissionState> }

export function detectCapabilities(): Capabilities {
  const orientation = 'DeviceOrientationEvent' in window
  return {
    touch: window.matchMedia('(pointer: coarse)').matches,
    motion: 'DeviceMotionEvent' in window,
    orientation,
    geolocation: 'geolocation' in navigator,
    wakeLock: 'wakeLock' in navigator,
    needsPermission:
      orientation &&
      typeof (DeviceOrientationEvent as unknown as WithPermission).requestPermission === 'function',
  }
}

/**
 * Primer filtro: táctil + APIs de movimiento y orientación.
 * Los navegadores de escritorio suelen exponer las APIs pero nunca emiten datos,
 * así que el filtro definitivo es comprobar que llegan eventos reales (ver controller).
 */
export function canNavigate(c: Capabilities): boolean {
  return c.touch && c.motion && c.orientation
}

/** Debe llamarse directamente desde un gesto del usuario (click / tap). */
export async function requestSensorPermissions(): Promise<boolean> {
  const orientation = DeviceOrientationEvent as unknown as WithPermission
  const motion = DeviceMotionEvent as unknown as WithPermission
  const results = await Promise.all([
    orientation.requestPermission?.() ?? Promise.resolve('granted'),
    motion.requestPermission?.() ?? Promise.resolve('granted'),
  ])
  return results.every((r) => r === 'granted')
}
