import { useState } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import { getCurrentFix, LOCATE_MAX_DURATION_MS, LOCATE_ZOOM } from '../lib/location'
import { useNav } from '../store/navStore'
import { MAP_ID } from './mapId'

/** Centra el mapa en tu ubicación actual. */
export function LocateButton() {
  const maps = useMap()
  const map = maps[MAP_ID]
  const [busy, setBusy] = useState(false)

  const locate = async () => {
    setBusy(true)
    try {
      const fix = await getCurrentFix()
      useNav.getState().registerGps(fix)
      // Durante la navegación se centra en la posición estimada, no en la del teléfono.
      const { phase, estimate, setFollow } = useNav.getState()
      if (phase === 'navigating' && estimate) {
        setFollow(true)
      } else {
        map?.flyTo({
          center: fix.position,
          zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
          maxDuration: LOCATE_MAX_DURATION_MS,
        })
      }
    } catch (err) {
      useNav.setState({ error: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button className={`key-icon ${busy ? 'busy' : ''}`} aria-label="Mi ubicación" disabled={busy} onClick={locate}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </button>
  )
}
