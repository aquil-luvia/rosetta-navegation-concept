import { useMap } from 'react-map-gl/maplibre'
import { disableSensors } from '../nav/controller'
import { useCalibration } from '../store/calibrationStore'
import { useNav } from '../store/navStore'
import { ErrorNote } from './ErrorNote'
import { MAP_ID } from './mapId'
import { WithHint } from './WithHint'

/** Número con `d` decimales, sin "-0" cuando redondea a cero. */
const fmt = (n: number, d = 1) => {
  const v = Math.abs(n) < 0.5 * 10 ** -d ? 0 : n
  return v.toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d })
}

/** Panel mientras se calibra por tramos (fase `calibrating`). */
export function CalibrationPanel() {
  const maps = useMap()
  const map = maps[MAP_ID]
  const session = useCalibration((s) => s.session)
  const fit = useCalibration((s) => s.fit)
  const error = useCalibration((s) => s.error)
  const cal = useCalibration.getState()

  const exit = () => {
    cal.discard()
    disableSensors()
    useNav.getState().reset()
  }

  if (fit) {
    const bias = fit.headingBias
    return (
      <>
        <div className="calib-result">
          <p className="calib-quality">
            Calidad <span className={`pill-quality q-${fit.quality}`}>{fit.quality}</span>
          </p>
          <dl className="calib-grid mono">
            <dt>Paso</dt>
            <dd>
              {fmt(fit.stepLength, 2)} m <small>({fit.scale >= 1 ? '+' : ''}{fmt((fit.scale - 1) * 100, 1)} %)</small>
            </dd>
            <dt>Brújula</dt>
            <dd>
              {fmt(Math.abs(bias), 1)}° {Math.abs(bias) >= 0.5 ? (bias > 0 ? 'a la derecha' : 'a la izquierda') : ''}
            </dd>
            <dt>Residuo</dt>
            <dd>
              {fmt(fit.residualPct, 1)} % · {fmt(fit.residualRmsM, 1)} m/tramo
            </dd>
            <dt>Tramos</dt>
            <dd>
              {fit.used} · {fmt(fit.totalDistanceM, 0)} m
            </dd>
          </dl>
          {fit.notes.map((n) => (
            <p key={n} className="segment-note-detail segment-note-warn">
              <span className="icon-warn" aria-hidden />
              {n}
            </p>
          ))}
        </div>
        <div className="row">
          <button className="btn" onClick={exit}>
            Descartar
          </button>
          <button
            className="btn primary"
            onClick={() => {
              cal.save()
              disableSensors()
              useNav.getState().reset()
            }}
          >
            Guardar calibración
          </button>
        </div>
      </>
    )
  }

  const points = session?.points.length ?? 0
  const segments = session?.segments ?? []
  const last = segments.at(-1)
  const steps = session?.segment?.steps ?? 0

  const markCrosshair = () => {
    if (!map) return
    const c = map.getCenter()
    cal.mark([c.lng, c.lat])
  }

  return (
    <>
      {error && <ErrorNote>{error}</ErrorNote>}
      <WithHint
        hint={
          <>
            Marca un punto conocido, camina en línea recta hasta otro y márcalo; repite. Con varios
            tramos la app calcula tu longitud de paso real y cuánto se desvía la brújula. Para que
            sirva: tramos de 30 m o más, 3 a 9 tramos, al menos dos direcciones distintas, ritmo
            normal y el teléfono como lo llevas al navegar. Lejos de estructuras metálicas.
          </>
        }
      >
        <p className="panel-note">
          {points === 0
            ? 'Toca el primer punto conocido en el mapa, o colócate y usa la mira.'
            : `Camina al siguiente punto y márcalo. Punto ${points} · ${steps} pasos en este tramo.`}
        </p>
      </WithHint>

      {last && (
        <p className="segment-note-detail mono">
          Tramo {last.index}: {fmt(last.referenceDistanceMeters, 0)} m
          {last.anomalous
            ? ' · anómalo, no cuenta'
            : last.distanceErrorPct != null && last.bearingErrorDegrees != null
              ? ` · distancia ${last.distanceErrorPct >= 0 ? '+' : ''}${fmt(last.distanceErrorPct, 0)} % · rumbo ${fmt(last.bearingErrorDegrees, 0)}°`
              : ' · corto, no cuenta'}
        </p>
      )}

      <div className="row">
        <button className="btn" onClick={markCrosshair}>
          Marcar en la mira
        </button>
        <button className="btn primary" disabled={segments.length < 2} onClick={cal.finish}>
          Terminar ({segments.length})
        </button>
      </div>
      <button className="btn" onClick={exit}>
        Cancelar calibración
      </button>
    </>
  )
}

/** Estado de la calibración en reposo: usarla, borrarla o calibrar. */
export function CalibrationCard({ onCalibrate }: { onCalibrate: () => void }) {
  const profile = useCalibration((s) => s.profile)
  const setEnabled = useCalibration((s) => s.setEnabled)
  const remove = useCalibration((s) => s.remove)

  if (!profile) {
    return (
      <WithHint
        hint={
          <>
            Opcional. Caminas entre 3 a 10 puntos conocidos y la app calcula tu longitud de paso real
            y el desvío de la brújula. Puedes apagarla o borrarla cuando quieras.
          </>
        }
      >
        <button className="btn" onClick={onCalibrate}>
          Calibrar (opcional)
        </button>
      </WithHint>
    )
  }

  const bias = Math.abs(profile.headingBias) < 0.05 ? 0 : profile.headingBias
  return (
    <div className="calib-card">
      <label className="switch">
        <input type="checkbox" checked={profile.enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <span>
          Usar calibración <span className={`pill-quality q-${profile.quality}`}>{profile.quality}</span>
          <small className="mono">
            paso {fmt(profile.stepLength, 2)} m · brújula {bias >= 0 ? '+' : ''}
            {fmt(bias, 1)}° · {profile.segments} tramos
          </small>
        </span>
      </label>
      <div className="row">
        <button className="btn small" onClick={onCalibrate}>
          Recalibrar
        </button>
        <button
          className="btn small danger"
          onClick={() => {
            if (confirm('¿Borrar la calibración? Volverás a la longitud de paso manual.')) remove()
          }}
        >
          Borrar
        </button>
      </div>
    </div>
  )
}
