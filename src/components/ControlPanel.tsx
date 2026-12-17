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
          <button className="btn primary" disabled={nav.sensorStatus === 'requesting'} onClick={start}>
            {nav.sensorStatus === 'requesting' ? 'Pidiendo permisos…' : 'Iniciar navegación'}
          </button>
        </>
      )}

      {nav.phase === 'placing-a' && (
        <>
          <p className="panel-note">Mueve el mapa hasta que la mira quede sobre tu posición.</p>
          <div className="row">
            <button className="btn" onClick={cancel}>
              Cancelar
            </button>
            <button className="btn primary" onClick={placeA}>
              Fijar punto A
            </button>
          </div>
        </>
      )}

      {nav.phase === 'navigating' && (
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
