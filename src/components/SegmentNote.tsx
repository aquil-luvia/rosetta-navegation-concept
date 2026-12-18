import { useNav } from '../store/navStore'

const fmt = (n: number, digits = 1) => n.toLocaleString('es', { maximumFractionDigits: digits, minimumFractionDigits: digits })

/** Resultado del último tramo: cuánto se habían desviado tus pasos al corregir. */
export function SegmentNote() {
  const last = useNav((s) => s.segments.at(-1))
  if (!last) return null
  const dist = last.distanceErrorPct
  const bearing = last.bearingErrorDegrees
  return (
    <div className="segment-note" role="status">
      <p className="segment-note-head">
        <span className="pill-neutral mono">Tramo {last.index}</span>
        Te habías desviado <strong className="mono">{fmt(last.positionErrorMeters)} m</strong>
      </p>
      {last.anomalous ? (
        <p className="segment-note-detail segment-note-warn">
          <span className="icon-warn" aria-hidden />
          Error demasiado grande para venir de tus pasos. Revisa que el punto esté bien marcado; este
          tramo no se usará para calibrar.
        </p>
      ) : last.calibrationAccepted && dist != null && bearing != null ? (
        <p className="segment-note-detail mono">
          Distancia {dist >= 0 ? '+' : ''}
          {fmt(dist, 0)} % · rumbo {fmt(Math.abs(bearing), 0)}°
          {Math.abs(bearing) >= 1 ? (bearing > 0 ? ' a la derecha' : ' a la izquierda') : ''} ·{' '}
          {fmt(last.referenceDistanceMeters, 0)} m
        </p>
      ) : (
        <p className="segment-note-detail">Tramo corto (menos de 15 m): no sirve para calibrar.</p>
      )}
    </div>
  )
}
