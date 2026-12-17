import distance from '@turf/distance'
import { MAX_GPS_ACCURACY_M } from '../nav/fusion'
import { useNav } from '../store/navStore'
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
  const gpsCorrections = useNav((s) => s.gpsCorrections)
  const manualFixes = useNav((s) => s.manualFixes)
  const photoCount = usePhotos((s) => s.photos.length)

  if (sensorStatus !== 'active' && phase !== 'navigating') return null

  const fromA = pointA && estimate ? distance(pointA, estimate.position, { units: 'meters' }) : null
  const signalOk = !gpsError && gps != null && gps.accuracy <= MAX_GPS_ACCURACY_M

  return (
    <div className="hud">
      <Stat label="Rumbo" value={heading == null ? '—' : `${Math.round(heading)}° ${cardinal(heading)}`} />
      <Stat
        label="Señal"
        value={gpsError ? 'sin señal' : gps ? `±${Math.round(gps.accuracy)} m` : 'buscando…'}
        tone={signalOk ? 'ok' : 'warn'}
      />
      {phase === 'navigating' && (
        <>
          <Stat label="Pasos" value={`${steps} · ${(steps * stepLength).toFixed(0)} m`} />
          <Stat label="Desde A" value={fromA == null ? '—' : `${fromA.toFixed(1)} m`} />
          <Stat label="Margen" value={estimate ? `±${estimate.uncertainty.toFixed(1)} m` : '—'} />
          <Stat label="Ajustes" value={gpsCorrection ? String(gpsCorrections) : 'apagado'} />
          <Stat label="Puntos" value={String(manualFixes.length)} />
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
