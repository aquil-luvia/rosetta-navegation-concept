import { useEffect, useMemo } from 'react'
import { MapProvider } from 'react-map-gl/maplibre'
import { ControlPanel } from './components/ControlPanel'
import { Hud } from './components/Hud'
import { InfoButton } from './components/InfoButton'
import { ZoneBanner } from './components/ZoneBanner'
import { MapView } from './components/MapView'
import { canNavigate, detectCapabilities } from './lib/capabilities'
import { PhotoViewer } from './components/PhotoViewer'
import { dataService } from './services/dataService'
import { useNav } from './store/navStore'
import { usePhotos } from './store/photoStore'
import { useZones } from './store/zoneStore'

function App() {
  const caps = useMemo(() => detectCapabilities(), [])
  const sensorStatus = useNav((s) => s.sensorStatus)
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
  const tripId = useNav((s) => s.tripId)
  const navigationAvailable = canNavigate(caps) && sensorStatus !== 'unavailable'

  // Mostrar el último recorrido guardado en este dispositivo (también en PC).
  useEffect(() => {
    void useZones.getState().load()
    dataService
      .loadLastSession()
      .then((s) => {
        if (s && useNav.getState().phase === 'idle') useNav.getState().showSession(s)
      })
      .catch(() => {
        // IndexedDB puede no estar disponible (p. ej. modo privado): no es crítico.
      })
  }, [])

  // Fotos del recorrido actual o del mostrado.
  useEffect(() => {
    void usePhotos.getState().loadForTrip(tripId)
  }, [tripId])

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
        <PhotoViewer />
      </div>
    </MapProvider>
  )
}

export default App
