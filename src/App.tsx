import { useEffect, useMemo } from 'react'
import { MapProvider } from 'react-map-gl/maplibre'
import { ControlPanel } from './components/ControlPanel'
import { Hud } from './components/Hud'
import { MapView } from './components/MapView'
import { canNavigate, detectCapabilities } from './lib/capabilities'
import { loadLastSession } from './lib/storage'
import { useNav } from './store/navStore'

function App() {
  const caps = useMemo(() => detectCapabilities(), [])
  const sensorStatus = useNav((s) => s.sensorStatus)
  const phase = useNav((s) => s.phase)
  const navigationAvailable = canNavigate(caps) && sensorStatus !== 'unavailable'

  // Mostrar el último recorrido guardado en este dispositivo (también en PC).
  useEffect(() => {
    loadLastSession()
      .then((s) => {
        if (s && useNav.getState().phase === 'idle') useNav.getState().showSession(s)
      })
      .catch(() => {
        // IndexedDB puede no estar disponible (p. ej. modo privado): no es crítico.
      })
  }, [])

  return (
    <MapProvider>
      <div className="app">
        <MapView />
        {phase === 'placing-a' && <div className="crosshair" aria-hidden />}
        <Hud />
        <ControlPanel navigationAvailable={navigationAvailable} />
      </div>
    </MapProvider>
  )
}

export default App
