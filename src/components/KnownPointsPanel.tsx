import { useState } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import { useKnownPoints } from '../store/knownPointStore'
import { ErrorNote } from './ErrorNote'
import { MAP_ID } from './mapId'
import { WithHint } from './WithHint'

export function KnownPointsPanel() {
  const k = useKnownPoints()
  const maps = useMap()
  const map = maps[MAP_ID]
  const [name, setName] = useState('')

  if (k.mode === 'adding') {
    const save = () => {
      if (!map) return
      const c = map.getCenter()
      k.add(name, [c.lng, c.lat])
      setName('')
    }
    return (
      <>
        <p className="panel-note">
          Coloca la mira exactamente sobre el punto. Acerca el mapa al máximo para afinar.
        </p>
        <label className="field field-block">
          Nombre (opcional)
          <input
            type="text"
            maxLength={40}
            placeholder={`P${k.points.length + 1}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="row">
          <button className="btn" onClick={k.cancelAdding}>
            Cancelar
          </button>
          <button className="btn primary" onClick={save}>
            Guardar aquí
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <WithHint
        hint={
          <>
            Puntos de coordenadas conocidas: esquinas, postes, extremos de cama, marcadores. Al
            marcar el punto de partida, corregir o calibrar, tócalos en el mapa y la app usa sus
            coordenadas exactas en lugar de la mira. Su exactitud es la del mapa donde los colocas.
          </>
        }
      >
        <h3 className="panel-title">Puntos conocidos ({k.points.length})</h3>
      </WithHint>

      {k.error && <ErrorNote>{k.error}</ErrorNote>}

      {k.points.length === 0 ? (
        <p className="panel-note">Aún no hay puntos.</p>
      ) : (
        <ul className="zone-list">
          {k.points.map((p) => (
            <li key={p.id}>
              <span className="zone-name mono">{p.name}</span>
              <button
                className="btn small"
                onClick={() => map?.flyTo({ center: p.position, zoom: Math.max(map.getZoom(), 18), duration: 600 })}
              >
                Ver
              </button>
              <button
                className="btn small danger"
                onClick={() => {
                  if (confirm(`¿Borrar el punto "${p.name}"?`)) k.remove(p.id)
                }}
              >
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="row">
        <button className="btn" onClick={k.close}>
          Volver
        </button>
        <button className="btn primary" onClick={k.startAdding}>
          Añadir punto
        </button>
      </div>
    </>
  )
}
