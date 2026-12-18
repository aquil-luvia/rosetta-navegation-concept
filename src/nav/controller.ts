import { requestSensorPermissions } from '../lib/capabilities'
import { startGps } from '../sensors/gps'
import { angleDiff, startHeading } from '../sensors/heading'
import { startStepDetector } from '../sensors/steps'
import { keepScreenOn } from '../sensors/wakeLock'
import { useCalibration } from '../store/calibrationStore'
import { useNav } from '../store/navStore'

/** Si en este tiempo no llega ningún dato del acelerómetro, el dispositivo no sirve para navegar. */
const SENSOR_PROBE_MS = 3000

let cleanups: Array<() => void> = []

/**
 * Pide permisos y arranca todos los sensores.
 * Debe llamarse directamente desde un tap (iOS exige un gesto del usuario).
 */
export async function enableSensors(): Promise<boolean> {
  const nav = useNav.getState()
  nav.setSensorStatus('requesting')

  let granted = false
  try {
    granted = await requestSensorPermissions()
  } catch {
    granted = false
  }
  if (!granted) {
    nav.setSensorStatus('denied', 'Se necesita permiso de movimiento y orientación para navegar.')
    return false
  }

  disableSensors()

  // Rumbo: se limita la frecuencia de actualización del estado para no
  // re-renderizar React 60 veces por segundo.
  let lastHeading = -1
  let lastHeadingAt = 0
  cleanups.push(
    startHeading((deg) => {
      const now = performance.now()
      const elapsed = now - lastHeadingAt
      if ((angleDiff(deg, lastHeading) > 1 && elapsed > 80) || elapsed > 500) {
        lastHeading = deg
        lastHeadingAt = now
        useNav.getState().setHeading(deg)
      }
    }),
  )

  let motionAlive = false
  cleanups.push(
    startStepDetector(
      () => {
        const nav = useNav.getState()
        // Calibrando: el paso se mide con el rumbo sin corregir.
        if (nav.phase === 'calibrating') {
          if (nav.rawHeading != null) useCalibration.getState().step(nav.rawHeading)
        } else {
          nav.registerStep()
        }
      },
      () => {
        motionAlive = true
      },
    ),
  )

  if ('geolocation' in navigator) {
    cleanups.push(
      startGps(
        (fix) => useNav.getState().registerGps(fix),
        (msg) => useNav.getState().setGpsError(msg),
      ),
    )
  }

  const probe = window.setTimeout(() => {
    if (!motionAlive) {
      disableSensors()
      useNav
        .getState()
        .setSensorStatus('unavailable', 'Este dispositivo no entrega datos de movimiento. La navegación requiere un teléfono.')
      useNav.getState().reset()
    }
  }, SENSOR_PROBE_MS)
  cleanups.push(() => window.clearTimeout(probe))

  nav.setSensorStatus('active')
  cleanups.push(await keepScreenOn())
  return true
}

export function disableSensors(): void {
  cleanups.forEach((fn) => fn())
  cleanups = []
  const { sensorStatus, setSensorStatus } = useNav.getState()
  if (sensorStatus === 'active') setSensorStatus('off')
}
