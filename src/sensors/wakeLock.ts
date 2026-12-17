/**
 * Mantiene la pantalla encendida: si se apaga, el navegador deja de entregar
 * eventos de sensores. El bloqueo se pierde al ocultar la pestaña, así que se
 * vuelve a pedir al regresar.
 */
export async function keepScreenOn(): Promise<() => void> {
  if (!('wakeLock' in navigator)) return () => {}

  let sentinel: WakeLockSentinel | null = null
  let active = true

  const acquire = async () => {
    try {
      sentinel = await navigator.wakeLock.request('screen')
    } catch {
      // Puede fallar por batería baja o políticas del navegador: no es crítico.
    }
  }
  const onVisibility = () => {
    if (active && document.visibilityState === 'visible') void acquire()
  }

  await acquire()
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    active = false
    document.removeEventListener('visibilitychange', onVisibility)
    void sentinel?.release()
    sentinel = null
  }
}
