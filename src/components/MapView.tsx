import type { StyleSpecification } from 'maplibre-gl'
import { useEffect, useMemo, useRef } from 'react'
import { Layer, Map, Marker, Source, useMap } from 'react-map-gl/maplibre'
import { useNav } from '../store/navStore'

export const MAP_ID = 'main'

const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}

export function MapView() {
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
  const setFollow = useNav((s) => s.setFollow)

  return (
    <Map
      id={MAP_ID}
      initialViewState={{ longitude: 0, latitude: 20, zoom: 2 }}
      mapStyle={OSM_STYLE}
      maxZoom={20}
      style={{ position: 'absolute', inset: 0 }}
      onDragStart={() => {
        if (phase === 'navigating' && !correcting) setFollow(false)
      }}
    >
      <CameraController />
      <Trail />
      <PointMarkers />
      <GpsMarker />
      <PositionMarker />
    </Map>
  )
}

/** Mueve la cámara según la fase: GPS al fijar A, seguimiento al navegar, encuadre al terminar. */
function CameraController() {
  const { current: map } = useMap()
  const phase = useNav((s) => s.phase)
  const gps = useNav((s) => s.gps)
  const position = useNav((s) => s.estimate?.position)
  const heading = useNav((s) => s.heading)
  const follow = useNav((s) => s.follow)
  const headingUp = useNav((s) => s.headingUp)
  const trail = useNav((s) => s.trail)
  const correcting = useNav((s) => s.correcting)
  const centeredOnGps = useRef(false)

  // Al elegir el punto A, centrar una vez en el GPS si hay señal.
  useEffect(() => {
    if (phase !== 'placing-a') {
      centeredOnGps.current = false
      return
    }
    if (!map || !gps || centeredOnGps.current) return
    centeredOnGps.current = true
    map.flyTo({ center: gps.position, zoom: Math.max(map.getZoom(), 18) })
  }, [map, phase, gps])

  // Seguimiento durante la navegación. El rumbo solo cuenta si "rumbo arriba"
  // está activo, para no mover la cámara con cada lectura de la brújula.
  const bearing = headingUp && heading != null ? Math.round(heading) : 0
  useEffect(() => {
    if (!map || phase !== 'navigating' || !follow || !position) return
    map.easeTo({ center: position, bearing, duration: 250 })
  }, [map, phase, follow, position, bearing])

  // Al empezar una corrección, centrar la mira en la posición estimada y acercar.
  useEffect(() => {
    if (!map || !correcting) return
    const { estimate } = useNav.getState()
    if (estimate) map.easeTo({ center: estimate.position, zoom: Math.max(map.getZoom(), 18), duration: 400 })
  }, [map, correcting])

  // Encuadrar el recorrido completo al terminar.
  useEffect(() => {
    if (!map || phase !== 'finished' || trail.length === 0) return
    const lngs = trail.map((p) => p[0])
    const lats = trail.map((p) => p[1])
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 80, maxZoom: 19, bearing: 0, duration: 800 },
    )
  }, [map, phase, trail])

  return null
}

function Trail() {
  const trail = useNav((s) => s.trail)
  const data = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: trail },
    }),
    [trail],
  )
  if (trail.length < 2) return null
  return (
    <Source id="trail" type="geojson" data={data}>
      <Layer
        id="trail-line"
        type="line"
        layout={{ 'line-join': 'round', 'line-cap': 'round' }}
        paint={{ 'line-color': '#0284c7', 'line-width': 5, 'line-opacity': 0.85 }}
      />
    </Source>
  )
}

function PointMarkers() {
  const pointA = useNav((s) => s.pointA)
  const pointB = useNav((s) => s.pointB)
  const fixes = useNav((s) => s.manualFixes)
  return (
    <>
      {fixes.map((p, i) => (
        <Marker key={i} longitude={p[0]} latitude={p[1]} anchor="center">
          <div className="pin pin-fix">{i + 1}</div>
        </Marker>
      ))}
      {pointA && (
        <Marker longitude={pointA[0]} latitude={pointA[1]} anchor="center">
          <div className="pin pin-a">A</div>
        </Marker>
      )}
      {pointB && (
        <Marker longitude={pointB[0]} latitude={pointB[1]} anchor="center">
          <div className="pin pin-b">B</div>
        </Marker>
      )}
    </>
  )
}

/** Posición GPS cruda, solo como referencia visual para comparar con los sensores. */
function GpsMarker() {
  const phase = useNav((s) => s.phase)
  const gps = useNav((s) => s.gps)
  if (!gps || (phase !== 'navigating' && phase !== 'placing-a')) return null
  return (
    <Marker longitude={gps.position[0]} latitude={gps.position[1]} anchor="center">
      <div className="gps-dot" title={`GPS ±${Math.round(gps.accuracy)} m`} />
    </Marker>
  )
}

function PositionMarker() {
  const phase = useNav((s) => s.phase)
  const position = useNav((s) => s.estimate?.position)
  const heading = useNav((s) => s.heading)
  const correcting = useNav((s) => s.correcting)
  if (phase !== 'navigating' || !position) return null
  return (
    <Marker
      longitude={position[0]}
      latitude={position[1]}
      anchor="center"
      rotation={heading ?? 0}
      rotationAlignment="map"
    >
      <div className={`${heading == null ? 'me me-no-heading' : 'me'} ${correcting ? 'me-faded' : ''}`} />
    </Marker>
  )
}
