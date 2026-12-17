import { useEffect, useMemo, useRef } from 'react'
import { useNav } from '../store/navStore'
import { useZones, zonesAt } from '../store/zoneStore'

/** Aviso "Estás pasando por la zona X" mientras se navega. Vibra al entrar en una zona nueva. */
export function ZoneBanner() {
  const phase = useNav((s) => s.phase)
  const position = useNav((s) => s.estimate?.position)
  const zones = useZones((s) => s.zones)
  const current = useMemo(
    () => (phase === 'navigating' && position ? zonesAt(position, zones) : []),
    [phase, position, zones],
  )

  const previousIds = useRef<Set<string>>(new Set())
  useEffect(() => {
    const ids = new Set(current.map((z) => z.id))
    const entered = [...ids].some((id) => !previousIds.current.has(id))
    if (entered) navigator.vibrate?.(200)
    previousIds.current = ids
  }, [current])

  if (current.length === 0) return null
  return (
    <div className="zone-banner" role="status">
      <p className="eyebrow">Estás pasando por la zona</p>
      <p className="zone-banner-name">{current.map((z) => z.name).join(', ')}</p>
    </div>
  )
}
