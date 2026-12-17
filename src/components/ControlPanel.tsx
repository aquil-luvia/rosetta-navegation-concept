import { useMap } from 'react-map-gl/maplibre'
import { disableSensors, enableSensors } from '../nav/controller'
import { useNav } from '../store/navStore'
import { MAP_ID } from './MapView'

export function ControlPanel({ navigationAvailable }: { navigationAvailable: boolean }) {
  const maps = useMap()
  const map = maps[MAP_ID]
  const nav = useNav()

  const start = async () => {
    const ok = await enableSensors()
    if (ok) useNav.getState().startPlacingA()
  }

  const placeA = () => {
    if (!map) return
    const c = map.getCenter()
    nav.placeA([c.lng, c.lat])
  }

  const confirmFix = () => {
    if (!map) return
    const c = map.getCenter()
    nav.applyManualFix([c.lng, c.lat])
  }

  const finish = () => {
    nav.markB()
    disableSensors()
  }

  const cancel = () => {
    disableSensors()
    nav.reset()
  }

  return (
    <div className="panel">
      {nav.error && <p className="panel-error">{nav.error}</p>}

      {!navigationAvailable && (
        <p className="panel-note">
          La navegación solo está disponible en el teléfono. Aquí puedes explorar el mapa y ver el
          último recorrido guardado en este dispositivo.
        </p>
      )}

      {navigationAvailable && nav.phase === 'idle' && (
        <>
          <label className="field">
            Longitud de paso
            <input
              type="number"
              inputMode="decimal"
              min={0.3}
              max={1.2}
              step={0.05}
              value={nav.stepLength}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (v > 0) nav.setStepLength(v)
              }}
            />
            m
          </label>
          <GpsToggle />
          <button className="btn primary" disabled={nav.sensorStatus === 'requesting'} onClick={start}>
            {nav.sensorStatus === 'requesting' ? 'Pidiendo permisos…' : 'Iniciar navegación'}
          </button>
        </>
      )}

      {nav.phase === 'placing-a' && (
        <>
          <p className="panel-note">
            Párate en un punto que conozcas y mueve el mapa hasta que la mira quede sobre él.
          </p>
          <div className="row">
            <button className="btn" onClick={cancel}>
              Cancelar
            </button>
            <button className="btn primary" onClick={placeA}>
              Marcar punto de partida
            </button>
          </div>
        </>
      )}

      {nav.phase === 'navigating' && nav.correcting && (
        <>
          <p className="panel-note">
            Mueve el mapa hasta que la mira quede sobre el punto conocido donde estás parado.
          </p>
          <div className="row">
            <button className="btn" onClick={nav.cancelCorrecting}>
              Cancelar
            </button>
            <button className="btn primary" onClick={confirmFix}>
              Corregir aquí
            </button>
          </div>
        </>
      )}

      {nav.phase === 'navigating' && !nav.correcting && (
        <>
          <div className="row">
            <button className={`btn toggle ${nav.follow ? 'on' : ''}`} onClick={() => nav.setFollow(!nav.follow)}>
              Seguir
            </button>
            <button
              className={`btn toggle ${nav.headingUp ? 'on' : ''}`}
              onClick={() => nav.setHeadingUp(!nav.headingUp)}
            >
              Rumbo arriba
            </button>
          </div>
          <GpsToggle />
          <button className="btn fix" onClick={nav.startCorrecting}>
            Corregir posición
          </button>
          <div className="row">
            <button className="btn" onClick={cancel}>
              Cancelar
            </button>
            <button className="btn primary" onClick={finish}>
              Marcar punto B
            </button>
          </div>
        </>
      )}

      {nav.phase === 'finished' && navigationAvailable && (
        <button className="btn primary" onClick={nav.reset}>
          Nuevo recorrido
        </button>
      )}
    </div>
  )
}

function GpsToggle() {
  const gpsCorrection = useNav((s) => s.gpsCorrection)
  const setGpsCorrection = useNav((s) => s.setGpsCorrection)
  return (
    <label className="switch">
      <input type="checkbox" checked={gpsCorrection} onChange={(e) => setGpsCorrection(e.target.checked)} />
      <span>
        Corrección GPS
        <small>{gpsCorrection ? 'solo si los sensores se desvían mucho' : 'navegación solo con sensores'}</small>
      </span>
    </label>
  )
}
