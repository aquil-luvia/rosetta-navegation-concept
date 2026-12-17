import { useEffect, useState } from 'react'
import { dataService } from '../services/dataService'
import { usePhotos } from '../store/photoStore'

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']

export function PhotoViewer() {
  const photo = usePhotos((s) => s.viewing)
  const close = usePhotos((s) => s.close)
  const remove = usePhotos((s) => s.remove)
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!photo) return
    let objectUrl: string | null = null
    let cancelled = false
    dataService
      .getPhotoBlob(photo.id)
      .then((blob) => {
        if (cancelled || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => setUrl(null))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [photo])

  if (!photo) return null
  const [lng, lat] = photo.position
  return (
    <div className="info-backdrop" onClick={close}>
      <div className="info-card photo-card" role="dialog" aria-label="Foto" onClick={(e) => e.stopPropagation()}>
        {url ? <img className="photo-img" src={url} alt="Foto del recorrido" /> : <div className="photo-img" />}
        <dl className="glossary photo-meta">
          <dt>Hora</dt>
          <dd>{new Date(photo.createdAt).toLocaleString()}</dd>
          <dt>Posición</dt>
          <dd>
            {lat.toFixed(6)}, {lng.toFixed(6)}
            {photo.uncertainty != null && ` (±${photo.uncertainty.toFixed(1)} m)`}
          </dd>
          {photo.heading != null && (
            <>
              <dt>Mirando hacia</dt>
              <dd>
                {Math.round(photo.heading)}° {CARDINALS[Math.round(photo.heading / 45) % 8]}
              </dd>
            </>
          )}
          {photo.zones.length > 0 && (
            <>
              <dt>Zona</dt>
              <dd>{photo.zones.join(', ')}</dd>
            </>
          )}
        </dl>
        <div className="row">
          <button
            className="btn danger"
            onClick={() => {
              if (confirm('¿Borrar esta foto?')) void remove(photo.id)
            }}
          >
            Borrar
          </button>
          <button className="btn primary" onClick={close}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
