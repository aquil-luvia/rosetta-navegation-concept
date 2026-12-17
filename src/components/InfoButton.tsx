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
            <button className="btn primary" onClick={() => setOpen(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  )
}
