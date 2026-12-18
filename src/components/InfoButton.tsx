import { useState } from 'react'
import { createPortal } from 'react-dom'
import { APP_VERSION, APP_VERSION_NOTES } from '../version'
import { Wordmark } from './Wordmark'

export function InfoButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="key-icon" aria-label="Información y versión" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 11v6M12 7.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div className="info-backdrop" onClick={() => setOpen(false)}>
            <div className="info-card" role="dialog" aria-label="Información" onClick={(e) => e.stopPropagation()}>
              <div className="info-head">
                <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
                <div>
                  <Wordmark />
                  <p className="info-version">
                    Navegación · <strong>v{APP_VERSION}</strong>
                  </p>
                </div>
              </div>
              <p className="panel-note">{APP_VERSION_NOTES}</p>
              <p className="eyebrow">Qué ves en pantalla</p>
              <dl className="glossary">
                <dt>Rumbo</dt>
                <dd>
                  Hacia dónde apunta la parte de arriba del teléfono, según la brújula. Cada paso se
                  cuenta en esa dirección: sostén el teléfono apuntando hacia donde caminas.
                </dd>
                <dt>Señal</dt>
                <dd>Precisión de la ubicación del teléfono. En ámbar, con icono: demasiado débil para usarla.</dd>
                <dt>Pasos</dt>
                <dd>Pasos detectados y distancia recorrida (pasos × longitud de paso).</dd>
                <dt>Desde A</dt>
                <dd>Distancia en línea recta desde el punto de partida.</dd>
                <dt>Confianza</dt>
                <dd>
                  Qué tan fiable es tu posición: alta (verde, menos de 3 m), media (menos de 8 m) o
                  baja (ámbar con icono). Con confianza baja, corrige en el próximo punto que conozcas.
                </dd>
                <dt>Margen</dt>
                <dd>Margen de error de tu posición. Crece al caminar, baja con buena señal y vuelve a ±1 m al corregir.</dd>
                <dt>Lecturas</dt>
                <dd>
                  Lecturas de la señal usadas / recibidas. Se descartan las imprecisas, viejas, con saltos
                  imposibles o que contradicen a tus pasos, y se ignoran mientras estás quieto.
                </dd>
                <dt>Fotos</dt>
                <dd>Fotos tomadas en este recorrido.</dd>
                <dt>En el mapa</dt>
                <dd>
                  Flecha roja: tú. A y B: inicio y final. Puntos claros: tu rastro. Píldoras grises
                  numeradas: tus correcciones. Anillo gris: ubicación del teléfono.
                  Contornos: zonas guardadas (en rojo, la zona en la que estás). Pin oscuro: foto.
                </dd>
              </dl>
              <button className="btn primary" onClick={() => setOpen(false)}>
                Cerrar
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
