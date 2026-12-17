import { useState } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import { ringBounds, useZones } from '../store/zoneStore'
import { ErrorNote } from './ErrorNote'
import { MAP_ID } from './MapView'
import { WithHint } from './WithHint'

export function ZonePanel() {
  const z = useZones()
  const maps = useMap()
  const map = maps[MAP_ID]
  const [name, setName] = useState('')

  if (z.mode === 'drawing') {
    return (
      <>
        <p className="panel-note">
          Toca el mapa en cada esquina de la zona. Vértices: <strong>{z.draft.length}</strong>
          {z.draft.length < 3 && ' (mínimo 3)'}
        </p>
        <div className="row">
          <button className="btn" onClick={z.cancelDrawing}>
            Cancelar
          </button>
          <button className="btn" disabled={z.draft.length === 0} onClick={z.undoVertex}>
            Deshacer
          </button>
          <button className="btn primary" disabled={z.draft.length < 3} onClick={z.finishDrawing}>
            Terminar
          </button>
        </div>
      </>
    )
  }

  if (z.mode === 'naming') {
    const save = () => {
      z.saveDraft(name)
      setName('')
    }
    return (
      <>
        <label className="field field-block">
          Nombre de la zona
          <input
            type="text"
            autoFocus
            maxLength={40}
            placeholder="Ej. Invernadero 3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save()
            }}
          />
        </label>
        <div className="row">
          <button className="btn" onClick={z.backToDrawing}>
            Volver
          </button>
          <button className="btn primary" disabled={!name.trim()} onClick={save}>
            Guardar zona
          </button>
        </div>
      </>
    )
  }

  // mode === 'list'
  return (
    <>
      <WithHint
        hint={
          <>
            Las zonas son áreas que dibujas en el mapa y guardas con un nombre. Mientras navegas, un
            aviso te dice por qué zona estás pasando. Se guardan solo en este dispositivo y
            navegador.
          </>
        }
      >
        <h3 className="panel-title">Zonas guardadas ({z.zones.length})</h3>
      </WithHint>

      {z.error && <ErrorNote>{z.error}</ErrorNote>}

      {z.zones.length === 0 ? (
        <p className="panel-note">Aún no hay zonas.</p>
      ) : (
        <ul className="zone-list">
          {z.zones.map((zone) => (
            <li key={zone.id}>
              <span className="zone-name">{zone.name}</span>
              <button
                className="btn small"
                onClick={() => map?.fitBounds(ringBounds(zone.ring), { padding: 80, maxZoom: 19, duration: 600 })}
              >
                Ver
              </button>
              <button
                className="btn small danger"
                onClick={() => {
                  if (confirm(`¿Borrar la zona "${zone.name}"?`)) z.deleteZone(zone.id)
                }}
              >
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="row">
        <button className="btn" onClick={z.close}>
          Volver
        </button>
        <button className="btn primary" onClick={z.startDrawing}>
          Dibujar zona
        </button>
      </div>
    </>
  )
}
