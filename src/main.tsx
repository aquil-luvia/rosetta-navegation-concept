import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import App from './App.tsx'

// maplibre busca su worker junto a su propio archivo, pero al empaquetar con Vite
// ya no está ahí y las capas GeoJSON (zonas, recorrido) no se dibujan.
// Con `?url` Vite publica el worker como asset y le pasamos su URL real.
setWorkerUrl(maplibreWorkerUrl)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
