/** Umbral (m/s² sobre la gravedad) para contar un paso. */
const STEP_HIGH = 1.2
/** Hay que bajar de este valor antes de poder contar el siguiente paso (histéresis). */
const STEP_LOW = 0.3
/** Tiempo mínimo entre pasos (~3.5 pasos/s como máximo). */
const MIN_STEP_INTERVAL_MS = 280

/**
 * Detector de pasos por picos en la magnitud de la aceleración.
 * - `filtered`: paso bajo rápido para quitar ruido.
 * - `baseline`: paso bajo lento que estima la gravedad.
 * Un paso es un cruce de `filtered - baseline` por encima de STEP_HIGH.
 */
export function startStepDetector(onStep: () => void, onData?: () => void): () => void {
  let filtered = 9.81
  let baseline = 9.81
  let above = false
  let lastStep = 0

  const handler = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity
    if (!a || a.x == null || a.y == null || a.z == null) return
    onData?.()

    const magnitude = Math.hypot(a.x, a.y, a.z)
    filtered += 0.3 * (magnitude - filtered)
    baseline += 0.02 * (magnitude - baseline)
    const signal = filtered - baseline
    const now = performance.now()

    if (!above && signal > STEP_HIGH && now - lastStep > MIN_STEP_INTERVAL_MS) {
      above = true
      lastStep = now
      onStep()
    } else if (above && signal < STEP_LOW) {
      above = false
    }
  }

  window.addEventListener('devicemotion', handler)
  return () => window.removeEventListener('devicemotion', handler)
}
