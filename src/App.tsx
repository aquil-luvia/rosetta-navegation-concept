import { useEffect, useMemo } from 'react'
import { MapProvider } from 'react-map-gl/maplibre'
import { ControlPanel } from './components/ControlPanel'
import { Hud } from './components/Hud'
import { InfoButton } from './components/InfoButton'
import { ZoneBanner } from './components/ZoneBanner'
import { MapView } from './components/MapView'
import { canNavigate, detectCapabilities } from './lib/capabilities'
import { loadLastSession } from './lib/storage'
import { useNav } from './store/navStore'

function App() {
  const caps = useMemo(() => detectCapabilities(), [])
  const sensorStatus = useNav((s) => s.sensorStatus)
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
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
        {(phase === 'placing-a' || correcting) && (
          <div className={correcting ? 'crosshair crosshair-fix' : 'crosshair'} aria-hidden />
        )}
        <Hud />
        <ZoneBanner />
        <InfoButton />
        <ControlPanel navigationAvailable={navigationAvailable} />
      </div>
    </MapProvider>
  )
}

export default App
