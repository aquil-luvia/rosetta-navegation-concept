import distance from '@turf/distance'
import { confidenceOf } from '../nav/fusion'
import { MAX_GPS_ACCURACY_M } from '../nav/gpsQuality'
import { useNav } from '../store/navStore'
import { useCalibration } from '../store/calibrationStore'
import { usePhotos } from '../store/photoStore'

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']

function cardinal(deg: number): string {
  return CARDINALS[Math.round(deg / 45) % 8]
}

export function Hud() {
  const phase = useNav((s) => s.phase)
  const sensorStatus = useNav((s) => s.sensorStatus)
  const heading = useNav((s) => s.heading)
  const gps = useNav((s) => s.gps)
  const gpsError = useNav((s) => s.gpsError)
  const steps = useNav((s) => s.steps)
  const stepLength = useNav((s) => s.stepLength)
  const pointA = useNav((s) => s.pointA)
  const estimate = useNav((s) => s.estimate)
  const gpsCorrection = useNav((s) => s.gpsCorrection)
  const gpsUsed = useNav((s) => s.gpsUsed)
  const gpsReceived = useNav((s) => s.gpsReceived)
  const photoCount = usePhotos((s) => s.photos.length)
  const calSession = useCalibration((s) => s.session)

  if (sensorStatus !== 'active' && phase !== 'navigating') return null

  const fromA = pointA && estimate ? distance(pointA, estimate.position, { units: 'meters' }) : null
  const signalOk = !gpsError && gps != null && gps.accuracy <= MAX_GPS_ACCURACY_M
  const confidence = estimate ? confidenceOf(estimate) : null

  return (
    <div className="hud">
      <Stat label="Rumbo" value={heading == null ? '—' : `${Math.round(heading)}° ${cardinal(heading)}`} />
      <Stat
        label="Señal"
        value={gpsError ? 'sin señal' : gps ? `±${Math.round(gps.accuracy)} m` : 'buscando…'}
        tone={signalOk ? 'ok' : 'warn'}
      />
      {phase === 'calibrating' && calSession && (
        <>
          <Stat label="Puntos" value={String(calSession.points.length)} />
          <Stat label="Tramos" value={String(calSession.segments.length)} />
          <Stat label="Pasos" value={String(calSession.segment?.steps ?? 0)} />
        </>
      )}
      {phase === 'navigating' && (
        <>
          <Stat
            label="Confianza"
            value={confidence ?? '—'}
            tone={confidence === 'alta' ? 'ok' : confidence === 'baja' ? 'warn' : undefined}
          />
          <Stat label="Margen" value={estimate ? `±${estimate.uncertainty.toFixed(1)} m` : '—'} />
          <Stat label="Pasos" value={`${steps} · ${(steps * stepLength).toFixed(0)} m`} />
          <Stat label="Desde A" value={fromA == null ? '—' : `${fromA.toFixed(1)} m`} />
          <Stat label="Lecturas" value={gpsCorrection ? `${gpsUsed}/${gpsReceived}` : 'apagado'} />
          <Stat label="Fotos" value={String(photoCount)} />
        </>
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'warn' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {tone === 'warn' && <span className="icon-warn" aria-label="Aviso" />}
        {value}
      </span>
    </div>
  )
}
