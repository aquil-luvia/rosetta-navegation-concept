import type { StyleSpecification } from 'maplibre-gl'
import { useEffect, useMemo, useRef } from 'react'
import { Layer, Map, Marker, Source, useMap, type MapRef } from 'react-map-gl/maplibre'
import { getCurrentFix, loadLastView, LOCATE_MAX_DURATION_MS, LOCATE_ZOOM, saveLastView } from '../lib/location'
import type { LngLat } from '../nav/fusion'
import { useCalibration } from '../store/calibrationStore'
import { useKnownPoints } from '../store/knownPointStore'
import { useNav } from '../store/navStore'
import { usePhotos } from '../store/photoStore'
import { closedRing, useZones, zoneCenter, zonesAt } from '../store/zoneStore'

import { MAP_ID } from './mapId'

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
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
      // Tema oscuro de Rosetta: el mapa OSM en escala de grises e invertido
      // (brillo mínimo > máximo invierte la luminosidad).
      paint: {
        'raster-saturation': -1,
        'raster-brightness-min': 0.92,
        'raster-brightness-max': 0.08,
        'raster-contrast': 0.1,
      },
    },
  ],
}

export function MapView() {
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
  const setFollow = useNav((s) => s.setFollow)
  const drawing = useZones((s) => s.mode === 'drawing')
  const addVertex = useZones((s) => s.addVertex)
  const initialView = useMemo(() => loadLastView(), [])
  /** Si el usuario mueve el mapa antes de que llegue la ubicación, no se le quita. */
  const userMoved = useRef(false)

  return (
    <Map
      id={MAP_ID}
      initialViewState={initialView}
      mapStyle={OSM_STYLE}
      maxZoom={20}
      style={{ position: 'absolute', inset: 0 }}
      cursor={drawing ? 'crosshair' : undefined}
      onClick={(e) => {
        if (drawing) addVertex([e.lngLat.lng, e.lngLat.lat])
      }}
      onDragStart={() => {
        userMoved.current = true
        if (phase === 'navigating' && !correcting) setFollow(false)
      }}
      onMoveEnd={(e) => {
        const c = e.target.getCenter()
        saveLastView({ longitude: c.lng, latitude: c.lat, zoom: e.target.getZoom() })
      }}
    >
      <CameraController userMoved={userMoved} />
      {/* Las capas siempre están montadas (con datos vacíos si no hay nada) para
          que el orden de dibujo sea estable: zonas abajo, recorrido encima. */}
      <ZonesLayer />
      <DraftZoneLayer />
      <Trail />
      <ZoneLabels />
      <PointMarkers />
      <CalibrationMarkers />
      <KnownPointMarkers />
      <PhotoMarkers />
      <GpsMarker />
      <PositionMarker />
    </Map>
  )
}

/** Mueve la cámara según la fase: GPS al fijar A, seguimiento al navegar, encuadre al terminar. */
function CameraController({ userMoved }: { userMoved: React.RefObject<boolean> }) {
  const { current: map } = useMap()
  const phase = useNav((s) => s.phase)
  const gps = useNav((s) => s.gps)
  const position = useNav((s) => s.estimate?.position)
  const heading = useNav((s) => s.heading)
  const follow = useNav((s) => s.follow)
  const headingUp = useNav((s) => s.headingUp)
  const correcting = useNav((s) => s.correcting)
  const centeredOnGps = useRef(false)

  // Al abrir la app: centrar en tu ubicación. Si no hay ubicación, encuadrar el
  // último recorrido guardado (si lo hay).
  useEffect(() => {
    if (!map) return
    let cancelled = false
    getCurrentFix()
      .then((fix) => {
        if (cancelled) return
        useNav.getState().registerGps(fix)
        const { phase } = useNav.getState()
        if ((phase === 'idle' || phase === 'finished') && !userMoved.current) {
          map.flyTo({
            center: fix.position,
            zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
            maxDuration: LOCATE_MAX_DURATION_MS,
          })
        }
      })
      .catch(() => {
        if (cancelled || userMoved.current) return
        const { phase, trail } = useNav.getState()
        if (phase === 'finished' && trail.length > 0) fitTrail(map, trail)
      })
    return () => {
      cancelled = true
    }
  }, [map, userMoved])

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

  // Encuadrar el recorrido completo justo al terminarlo (no al abrir la app:
  // ahí manda tu ubicación).
  const previousPhase = useRef(phase)
  useEffect(() => {
    const was = previousPhase.current
    previousPhase.current = phase
    if (!map || phase !== 'finished' || was !== 'navigating') return
    fitTrail(map, useNav.getState().trail)
  }, [map, phase])

  return null
}

const EMPTY = { type: 'FeatureCollection' as const, features: [] }
/** Marcadores solo informativos: dejan pasar los toques a los que se pueden tocar debajo. */
const NO_POINTER = { pointerEvents: 'none' as const }
// Colores del mapa según Rosetta: neutros para lo observado, rojo solo para
// marcadores, selección y lo que se está dibujando.
const TRAIL_COLOR = '#fafafa'
const ZONE_COLOR = '#a3a3a3'
const SELECT_COLOR = '#ef5a5e'
/** Distancia mínima entre los puntos del rastro (si no, a 0.7 m por paso se ve como una línea). */
const BREADCRUMB_SPACING_M = 2

/** Distancia aproximada en metros (equirectangular): suficiente a escala de calle. */
function approxMeters(a: LngLat, b: LngLat): number {
  const R = 6371000
  const rad = Math.PI / 180
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad)
  const y = (b[1] - a[1]) * rad
  return Math.hypot(x, y) * R
}

function Trail() {
  const trail = useNav((s) => s.trail)
  const line = useMemo(
    () =>
      trail.length < 2
        ? EMPTY
        : {
            type: 'Feature' as const,
            properties: {},
            geometry: { type: 'LineString' as const, coordinates: trail },
          },
    [trail],
  )
  const dots = useMemo(() => {
    const kept: LngLat[] = []
    for (const p of trail) {
      if (kept.length === 0 || approxMeters(kept[kept.length - 1], p) >= BREADCRUMB_SPACING_M) kept.push(p)
    }
    return {
      type: 'FeatureCollection' as const,
      features: kept.map((p) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: p },
      })),
    }
  }, [trail])
  return (
    <>
      <Source id="trail" type="geojson" data={line}>
        <Layer
          id="trail-line"
          type="line"
          layout={{ 'line-join': 'round', 'line-cap': 'round' }}
          paint={{ 'line-color': TRAIL_COLOR, 'line-width': 2, 'line-opacity': 0.35 }}
        />
      </Source>
      <Source id="trail-dots" type="geojson" data={dots}>
        <Layer
          id="trail-dots"
          type="circle"
          paint={{
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 2, 19, 5],
            'circle-color': '#d4d4d4',
            'circle-stroke-color': '#000000',
            'circle-stroke-width': 1,
          }}
        />
      </Source>
    </>
  )
}

function ZonesLayer() {
  const zones = useZones((s) => s.zones)
  const phase = useNav((s) => s.phase)
  const position = useNav((s) => s.estimate?.position)
  // La zona en la que estás se marca como seleccionada (contorno rojo).
  const activeIds = useMemo(
    () => (phase === 'navigating' && position ? zonesAt(position, zones).map((z) => z.id) : []),
    [phase, position, zones],
  )
  const data = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: zones.map((z) => ({
        type: 'Feature' as const,
        properties: { id: z.id, name: z.name },
        geometry: { type: 'Polygon' as const, coordinates: [closedRing(z.ring)] },
      })),
    }),
    [zones],
  )
  return (
    <Source id="zones" type="geojson" data={data}>
      <Layer id="zones-fill" type="fill" paint={{ 'fill-color': '#fafafa', 'fill-opacity': 0.05 }} />
      <Layer id="zones-line" type="line" paint={{ 'line-color': ZONE_COLOR, 'line-width': 1.5, 'line-opacity': 0.7 }} />
      <Layer
        id="zones-active"
        type="line"
        filter={['in', ['get', 'id'], ['literal', activeIds]]}
        paint={{ 'line-color': SELECT_COLOR, 'line-width': 2.5 }}
      />
    </Source>
  )
}

/** Polígono que se está dibujando: relleno (≥3 vértices), borde y vértices. */
function DraftZoneLayer() {
  const draft = useZones((s) => s.draft)
  const data = useMemo(() => {
    const features = []
    if (draft.length >= 3) {
      features.push({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Polygon' as const, coordinates: [closedRing(draft)] },
      })
    }
    if (draft.length >= 2) {
      features.push({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'LineString' as const, coordinates: draft.length >= 3 ? closedRing(draft) : draft },
      })
    }
    for (const p of draft) {
      features.push({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: p } })
    }
    return { type: 'FeatureCollection' as const, features }
  }, [draft])
  return (
    <Source id="draft-zone" type="geojson" data={data}>
      <Layer
        id="draft-fill"
        type="fill"
        filter={['==', ['geometry-type'], 'Polygon']}
        paint={{ 'fill-color': SELECT_COLOR, 'fill-opacity': 0.08 }}
      />
      <Layer
        id="draft-line"
        type="line"
        filter={['==', ['geometry-type'], 'LineString']}
        paint={{ 'line-color': SELECT_COLOR, 'line-width': 2 }}
      />
      <Layer
        id="draft-points"
        type="circle"
        filter={['==', ['geometry-type'], 'Point']}
        paint={{ 'circle-radius': 6, 'circle-color': '#c81d23', 'circle-stroke-color': '#fafafa', 'circle-stroke-width': 2 }}
      />
    </Source>
  )
}

/** Nombres de las zonas (HTML, porque el estilo raster no tiene fuentes para etiquetas). */
function ZoneLabels() {
  const zones = useZones((s) => s.zones)
  return (
    <>
      {zones.map((z) => {
        const c = zoneCenter(z.ring)
        return (
          // pointer-events: none para que la etiqueta no tape los toques al dibujar.
          <Marker key={z.id} longitude={c[0]} latitude={c[1]} anchor="center" style={{ pointerEvents: 'none' }}>
            <div className="zone-label">{z.name}</div>
          </Marker>
        )
      })}
    </>
  )
}

function PhotoMarkers() {
  const photos = usePhotos((s) => s.photos)
  const open = usePhotos((s) => s.open)
  return (
    <>
      {photos.map((p) => (
        <Marker key={p.id} longitude={p.position[0]} latitude={p.position[1]} anchor="bottom">
          <button className="photo-pin" aria-label="Ver foto" onClick={() => open(p)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
              <path
                fill="currentColor"
                d="M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4H9Zm3 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"
              />
            </svg>
          </button>
        </Marker>
      ))}
    </>
  )
}

/**
 * Puntos conocidos. Se pueden tocar al marcar el punto de partida, al corregir
 * y al calibrar: la app usa sus coordenadas exactas en lugar de la mira.
 */
function KnownPointMarkers() {
  const points = useKnownPoints((s) => s.points)
  const phase = useNav((s) => s.phase)
  const correcting = useNav((s) => s.correcting)
  const calibrating = useCalibration((s) => s.session != null && s.fit == null)
  const selectable = phase === 'placing-a' || correcting || (phase === 'calibrating' && calibrating)

  const choose = (position: LngLat) => {
    const nav = useNav.getState()
    if (nav.phase === 'placing-a') nav.placeA(position)
    else if (nav.correcting) nav.applyManualFix(position)
    else if (nav.phase === 'calibrating') useCalibration.getState().mark(position)
  }

  return (
    <>
      {points.map((p) => (
        <Marker key={p.id} longitude={p.position[0]} latitude={p.position[1]} anchor="center">
          <button
            className={`known-point ${selectable ? 'selectable' : ''}`}
            aria-label={selectable ? `Usar el punto ${p.name}` : `Punto ${p.name}`}
            disabled={!selectable}
            onClick={() => choose(p.position)}
          >
            <span className="known-point-mark" aria-hidden />
            <span className="known-point-name">{p.name}</span>
          </button>
        </Marker>
      ))}
    </>
  )
}

/** Durante la calibración: puntos marcados, tramos y posición según los pasos. */
function CalibrationMarkers() {
  const session = useCalibration((s) => s.session)
  const heading = useNav((s) => s.rawHeading)
  const phase = useNav((s) => s.phase)
  if (phase !== 'calibrating' || !session) return null
  return (
    <>
      {session.points.map((p, i) => (
        <Marker key={i} longitude={p[0]} latitude={p[1]} anchor="center" style={NO_POINTER}>
          <div className="pin pin-fix">C{i + 1}</div>
        </Marker>
      ))}
      {session.estimate && session.points.length > 0 && (
        <Marker
          longitude={session.estimate[0]}
          latitude={session.estimate[1]}
          anchor="center"
          rotation={heading ?? 0}
          rotationAlignment="map"
          style={NO_POINTER}
        >
          <div className={heading == null ? 'me me-no-heading' : 'me'} />
        </Marker>
      )}
    </>
  )
}

function PointMarkers() {
  const pointA = useNav((s) => s.pointA)
  const pointB = useNav((s) => s.pointB)
  const fixes = useNav((s) => s.manualFixes)
  return (
    <>
      {fixes.map((p, i) => (
        <Marker key={i} longitude={p[0]} latitude={p[1]} anchor="center" style={NO_POINTER}>
          <div className="pin pin-fix">{i + 1}</div>
        </Marker>
      ))}
      {pointA && (
        <Marker longitude={pointA[0]} latitude={pointA[1]} anchor="center" style={NO_POINTER}>
          <div className="pin pin-a">A</div>
        </Marker>
      )}
      {pointB && (
        <Marker longitude={pointB[0]} latitude={pointB[1]} anchor="center" style={NO_POINTER}>
          <div className="pin pin-b">B</div>
        </Marker>
      )}
    </>
  )
}

/** Posición GPS cruda, solo como referencia visual para comparar con los sensores. */
/** Ubicación del teléfono: "estás aquí" antes de navegar y referencia durante el recorrido. */
function GpsMarker() {
  const gps = useNav((s) => s.gps)
  if (!gps) return null
  return (
    <Marker longitude={gps.position[0]} latitude={gps.position[1]} anchor="center" style={NO_POINTER}>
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
      style={NO_POINTER}
    >
      <div className={`${heading == null ? 'me me-no-heading' : 'me'} ${correcting ? 'me-faded' : ''}`} />
    </Marker>
  )
}

function fitTrail(map: MapRef, trail: LngLat[]) {
  if (trail.length === 0) return
  const lngs = trail.map((p) => p[0])
  const lats = trail.map((p) => p[1])
  map.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    { padding: 80, maxZoom: 19, bearing: 0, duration: 800 },
  )
}
