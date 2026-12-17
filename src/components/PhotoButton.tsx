import { useRef } from 'react'
import { usePhotos } from '../store/photoStore'

/**
 * Abre la cámara nativa del teléfono (input con `capture`). La foto se ubica en
 * la posición estimada al volver de la cámara.
 */
export function PhotoButton() {
  const input = useRef<HTMLInputElement>(null)
  const saving = usePhotos((s) => s.saving)
  const capture = usePhotos((s) => s.capture)
  return (
    <>
      <button className="btn photo" disabled={saving} onClick={() => input.current?.click()}>
        {saving ? 'Guardando foto…' : 'Tomar foto'}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // permite volver a elegir otra foto
          if (file) void capture(file)
        }}
      />
    </>
  )
}
