import { useState } from 'react'
import { APP_VERSION, APP_VERSION_NOTES } from '../version'

export function InfoButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="info-btn" aria-label="Información" onClick={() => setOpen(true)}>
        i
      </button>
      {open && (
        <div className="info-backdrop" onClick={() => setOpen(false)}>
          <div className="info-card" role="dialog" aria-label="Información" onClick={(e) => e.stopPropagation()}>
            <h2>Navegación Concept</h2>
            <p className="info-version">v{APP_VERSION}</p>
            <p className="panel-note">{APP_VERSION_NOTES}</p>
            <dl className="glossary">
              <dt>Rumbo</dt>
              <dd>
                Hacia dónde apunta la parte de arriba del teléfono, según la brújula. Cada paso se
                cuenta en esa dirección: sostén el teléfono apuntando hacia donde caminas.
              </dd>
              <dt>GPS ±m</dt>
              <dd>Precisión que reporta el GPS. En amarillo: demasiado mala para usarla.</dd>
              <dt>Pasos</dt>
              <dd>Pasos detectados y distancia recorrida (pasos × longitud de paso).</dd>
              <dt>Desde A</dt>
              <dd>Distancia en línea recta desde el punto de partida.</dd>
              <dt>Incert.</dt>
              <dd>Margen de error estimado de tu posición. Crece al caminar y vuelve a ±1 m al corregir.</dd>
              <dt>Correc. GPS</dt>
              <dd>Veces que el GPS tuvo que corregir a los sensores en este recorrido.</dd>
              <dt>Puntos</dt>
              <dd>Correcciones manuales que has marcado.</dd>
              <dt>Fotos</dt>
              <dd>Fotos tomadas en este recorrido.</dd>
              <dt>En el mapa</dt>
              <dd>
                Puntos azules: tu rastro. Naranjas numerados: correcciones. Gris: GPS sin procesar.
                Morado: zonas guardadas. Icono de cámara: fotos (tócalo para verla).
              </dd>
            </dl>
            <button className="btn primary" onClick={() => setOpen(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  )
}
