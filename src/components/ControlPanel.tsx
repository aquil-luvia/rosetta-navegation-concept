import { useEffect, useRef } from 'react'
import { useMap, type MapRef } from 'react-map-gl/maplibre'
import { disableSensors, enableSensors } from '../nav/controller'
import { useNav } from '../store/navStore'
import { useZones } from '../store/zoneStore'
import { usePhotos } from '../store/photoStore'
import { ErrorNote } from './ErrorNote'
import { MAP_ID } from './mapId'
import { PhotoButton } from './PhotoButton'
import { SegmentNote } from './SegmentNote'
import { WithHint } from './WithHint'
import { ZonePanel } from './ZonePanel'

export function ControlPanel({ navigationAvailable }: { navigationAvailable: boolean }) {
  const maps = useMap()
  const map = maps[MAP_ID]
  const nav = useNav()
  const zoneMode = useZones((s) => s.mode)
  const zoneCount = useZones((s) => s.zones.length)
  const openZones = useZones((s) => s.openList)
  const photoError = usePhotos((s) => s.error)
  const panelRef = usePanelHeight(map)

  const mapCenter = (): [number, number] | null => {
    if (!map) return null
    const c = map.getCenter()
    return [c.lng, c.lat]
  }

  const start = async () => {
    const ok = await enableSensors()
    if (ok) useNav.getState().startPlacingA()
  }

  const placeA = () => {
    const c = mapCenter()
    if (c) nav.placeA(c)
  }

  const confirmFix = () => {
    const c = mapCenter()
    if (c) nav.applyManualFix(c)
  }

  const finish = () => {
    nav.markB()
    disableSensors()
  }

  const cancel = () => {
    disableSensors()
    nav.reset()
  }

  // El panel de zonas ocupa todo el panel mientras está abierto.
  if (zoneMode !== 'closed') {
    return (
      <div className="panel" ref={panelRef}>
        <p className="eyebrow">Zonas</p>
        <ZonePanel />
      </div>
    )
  }

  const canEditZones = nav.phase === 'idle' || nav.phase === 'finished'
  const zonesButton = canEditZones && (
    <button className="btn zones" onClick={openZones}>
      Zonas ({zoneCount})
    </button>
  )

  return (
    <div className="panel" ref={panelRef}>
      <p className="eyebrow">{EYEBROW[nav.correcting ? 'correcting' : nav.phase]}</p>
      {nav.error && <ErrorNote>{nav.error}</ErrorNote>}
      {photoError && <ErrorNote>{photoError}</ErrorNote>}

      {!navigationAvailable && (
        <>
          <p className="panel-note">
            La navegación solo está disponible en el teléfono. Aquí puedes explorar el mapa, dibujar
            zonas y ver el último recorrido guardado en este dispositivo.
          </p>
          {zonesButton}
        </>
      )}

      {navigationAvailable && nav.phase === 'idle' && (
        <>
          <WithHint
            hint={
              <>
                Distancia que avanzas en cada paso. La app cuenta tus pasos con el acelerómetro y
                los multiplica por este valor. Si el recorrido se queda corto, súbelo; si se pasa,
                bájalo. Para medirla: camina 10 pasos normales, mide la distancia y divídela entre 10.
              </>
            }
          >
            <label className="field">
              Longitud de paso
              <input
                type="number"
                inputMode="decimal"
                min={0.3}
                max={1.2}
                step={0.05}
                value={nav.stepLength}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (v > 0) nav.setStepLength(v)
                }}
              />
              m
            </label>
          </WithHint>
          <GpsToggle />
          <div className="row">
            {zonesButton}
            <button className="btn primary" disabled={nav.sensorStatus === 'requesting'} onClick={start}>
              {nav.sensorStatus === 'requesting' ? 'Pidiendo permisos…' : 'Iniciar navegación'}
            </button>
          </div>
        </>
      )}

      {nav.phase === 'placing-a' && (
        <>
          <WithHint
            hint={
              <>
                El punto de partida es la referencia de toda la navegación: desde aquí se calcula
                cada paso. Elige un lugar que conozcas con exactitud (una esquina, una puerta, un
                poste) para que el error empiece en cero.
                <br />
                Cada paso se cuenta en la dirección a la que apunta la parte de arriba del teléfono:
                si caminas de lado o hacia atrás sin girarlo, el recorrido se dibujará hacia el frente.
              </>
            }
          >
            <p className="panel-note">
              Párate en un punto que conozcas y mueve el mapa hasta que la mira quede sobre él.
              Al caminar, sostén el teléfono apuntando hacia donde vas.
            </p>
          </WithHint>
          <div className="row">
            <button className="btn" onClick={cancel}>
              Cancelar
            </button>
            <button className="btn primary" onClick={placeA}>
              Marcar punto de partida
            </button>
          </div>
        </>
      )}

      {nav.phase === 'navigating' && nav.correcting && (
        <>
          <p className="panel-note">
            Mueve el mapa hasta que la mira quede sobre el punto conocido donde estás parado.
          </p>
          <div className="row">
            <button className="btn" onClick={nav.cancelCorrecting}>
              Cancelar
            </button>
            <button className="btn primary" onClick={confirmFix}>
              Corregir aquí
            </button>
          </div>
        </>
      )}

      {nav.phase === 'navigating' && !nav.correcting && (
        <>
          <SegmentNote />
          <WithHint
            hint={
              <>
                <strong>Seguir</strong>: el mapa se mueve contigo. Se apaga solo si arrastras el
                mapa. <strong>Rumbo arriba</strong>: el mapa gira para que lo que tienes delante
                quede arriba de la pantalla.
              </>
            }
          >
            <div className="row">
              <button className={`btn toggle ${nav.follow ? 'on' : ''}`} onClick={() => nav.setFollow(!nav.follow)}>
                Seguir
              </button>
              <button
                className={`btn toggle ${nav.headingUp ? 'on' : ''}`}
                onClick={() => nav.setHeadingUp(!nav.headingUp)}
              >
                Rumbo arriba
              </button>
            </div>
          </WithHint>
          <GpsToggle />
          <WithHint
            hint={
              <>
                <strong>Corregir</strong>: cuando pases por un punto que conozcas, márcalo para quitar
                el error acumulado. Tu posición vuelve a ese punto y el tramo recorrido desde la
                referencia anterior se endereza. Queda en el mapa como una píldora gris numerada, y
                verás cuánto se habían desviado tus pasos en distancia y rumbo.
                <br />
                <strong>Foto</strong>: abre la cámara del teléfono. La foto se guarda en tu posición,
                con la hora, hacia dónde mirabas y la zona en la que estás. Tómala parado: con la
                cámara abierta la app no cuenta pasos. Toca el pin de cámara en el mapa para verla.
              </>
            }
          >
            <div className="row">
              <button className="btn" onClick={nav.startCorrecting}>
                Corregir
              </button>
              <PhotoButton />
            </div>
          </WithHint>
          <div className="row">
            <button className="btn" onClick={cancel}>
              Cancelar
            </button>
            <button className="btn primary" onClick={finish}>
              Marcar punto B
            </button>
          </div>
        </>
      )}

      {nav.phase === 'finished' && navigationAvailable && (
        <div className="row">
          {zonesButton}
          <button className="btn primary" onClick={nav.reset}>
            Nuevo recorrido
          </button>
        </div>
      )}
    </div>
  )
}

function GpsToggle() {
  const gpsCorrection = useNav((s) => s.gpsCorrection)
  const setGpsCorrection = useNav((s) => s.setGpsCorrection)
  return (
    <WithHint
      hint={
        <>
          Encendido: tu posición combina tus pasos con la señal del teléfono. Cada lectura se
          revisa antes de usarla (precisión, antigüedad, saltos imposibles, si estás quieto) y
          pesa más cuanto mejor es. Si la señal contradice a tus pasos se descarta, salvo que lo
          haga varias veces seguidas: entonces se asume que tus pasos se desviaron. Apagado: solo
          tus pasos y la brújula. El anillo gris del mapa es la señal sin procesar.
        </>
      }
    >
      <label className="switch">
        <input type="checkbox" checked={gpsCorrection} onChange={(e) => setGpsCorrection(e.target.checked)} />
        <span>
          Combinar con la señal
          <small>{gpsCorrection ? 'pasos + señal, según su calidad' : 'solo tus pasos y la brújula'}</small>
        </span>
      </label>
    </WithHint>
  )
}

const EYEBROW: Record<string, string> = {
  idle: 'Navegación',
  'placing-a': 'Punto de partida',
  navigating: 'En recorrido',
  correcting: 'Corregir posición',
  finished: 'Recorrido terminado',
}

/**
 * Publica el alto del panel en --panel-h (para colocar avisos y la atribución
 * encima) y ajusta el padding del mapa: así el "centro" del mapa, donde se
 * sigue tu posición y donde está la mira, es el centro de la parte visible.
 */
function usePanelHeight(map: MapRef | undefined) {
  const ref = useRef<HTMLDivElement>(null)
  const applied = useRef({ top: -1, bottom: -1 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const panel = el.offsetHeight
      const topbar = document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 46
      // setPadding detiene cualquier animación de cámara en curso: solo se
      // aplica cuando las medidas cambian de verdad, no en cada render.
      if (applied.current.top === topbar && applied.current.bottom === panel) return
      applied.current = { top: topbar, bottom: panel }
      const root = document.documentElement.style
      root.setProperty('--panel-h', `${panel}px`)
      root.setProperty('--topbar-px', `${topbar}px`)
      map?.getMap().setPadding({ top: topbar, bottom: panel, left: 0, right: 0 })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  })
  return ref
}
