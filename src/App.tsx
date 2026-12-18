import { useEffect, useMemo } from 'react'
import { MapProvider } from 'react-map-gl/maplibre'
import { ControlPanel } from './components/ControlPanel'
import { Hud } from './components/Hud'
import { Topbar } from './components/Topbar'
import { ZoneBanner } from './components/ZoneBanner'
import { MapView } from './components/MapView'
import { canNavigate, detectCapabilities } from './lib/capabilities'
import { PhotoViewer } from './components/PhotoViewer'
import { dataService } from './services/dataService'
import { useNav } from './store/navStore'
import { usePhotos } from './store/photoStore'
import { useZones } from './store/zoneStore'
import { useCalibration } from './store/calibrationStore'
import { useKnownPoints } from './store/knownPointStore'

function App() {
  const caps = useMemo(() => detectCapabilities(), [])
  const sensorStatus = useNav((s) => s.sensorStatus)
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
  const tripId = useNav((s) => s.tripId)
  const addingPoint = useKnownPoints((s) => s.mode === 'adding')
  const calibrating = useCalibration((s) => s.session != null && s.fit == null) && phase === 'calibrating'
  const navigationAvailable = canNavigate(caps) && sensorStatus !== 'unavailable'

  // Mostrar el último recorrido guardado en este dispositivo (también en PC).
  useEffect(() => {
    void useZones.getState().load()
    void useKnownPoints.getState().load()
    void useCalibration.getState().load()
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
        {(phase === 'placing-a' || correcting || addingPoint || calibrating) && (
          <div className={correcting || calibrating ? 'crosshair crosshair-fix' : 'crosshair'} aria-hidden />
        )}
        <Topbar />
        <Hud />
        <ZoneBanner />
        <ControlPanel navigationAvailable={navigationAvailable} />
        <PhotoViewer />
      </div>
    </MapProvider>
  )
}

export default App
