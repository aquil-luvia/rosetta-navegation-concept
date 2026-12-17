import { useState, type ReactNode } from 'react'

/** Envuelve un control y le añade un botón "?" que muestra una explicación debajo. */
export function WithHint({ hint, children }: { hint: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="with-hint">
      <div className="with-hint-row">
        <div className="with-hint-control">{children}</div>
        <button
          type="button"
          className={`hint-btn ${open ? 'on' : ''}`}
          aria-label="Qué es esto"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          ?
        </button>
      </div>
      {open && <p className="hint-text">{hint}</p>}
    </div>
  )
}
