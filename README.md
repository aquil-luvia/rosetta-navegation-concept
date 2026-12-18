# Navegación Concept

Documentación técnica: [docs/README.md](docs/README.md).

PWA de navegación sobre OpenStreetMap usando los sensores del teléfono.
La web se puede abrir desde PC o móvil, pero la navegación solo se activa en móvil.

## Tema

Sigue el sistema de diseño **Rosetta** (`../rosetta-design`: `DESIGN.md` y `rosetta-palette.json`). Los tokens están como variables CSS al principio de `src/index.css`; los colores de las capas del mapa, en `src/components/MapView.tsx`. Fuentes Inter y JetBrains Mono servidas desde la app (`@fontsource`), para que funcionen sin conexión.

## Flujo

1. **Iniciar navegación**: pide permisos (en iOS es obligatorio un tap) y arranca los sensores.
2. **Marcar punto de partida (A)**: colócate en un punto que conozcas con exactitud y deja la mira sobre él. Es la referencia de toda la navegación.
3. **Caminar**: la posición sale de un **filtro de Kalman 2D** (metros Este-Norte) que combina los pasos (PDR: acelerómetro + brújula) con la señal del teléfono. Cada lectura de la señal se evalúa antes de usarse (`src/nav/gpsQuality.ts`): precisión, antigüedad, saltos imposibles caminando, si estás quieto y compatibilidad estadística con los pasos. Su peso depende de su precisión y se reduce porque los errores consecutivos están correlacionados (rebotes en edificios). Se puede apagar para navegar solo con pasos. El anillo gris es la señal sin procesar.
4. **Corregir posición** (anclajes, las veces que quieras): al pasar por un punto que conozcas, pulsa *Corregir*, deja la mira sobre él y confirma. La posición vuelve a ±1 m, el tramo desde la referencia anterior se endereza y se **mide el tramo**: error de posición, de distancia (%) y de rumbo (°) de los pasos, comparando el desplazamiento PDR puro con el real entre anclajes (`src/nav/segments.ts`). Los tramos cortos (<15 m) o anómalos (probable punto mal marcado) no cuentan para calibrar.
5. **Zonas**: desde el botón *Zonas* (en PC o antes/después de navegar) se dibujan polígonos tocando el mapa y se guardan con un nombre en `localStorage`. Al navegar por dentro de una, aparece el aviso *"Estás pasando por la zona X"* y el teléfono vibra al entrar.
6. **Tomar foto**: abre la cámara nativa del teléfono. La foto se reduce a ~1600 px y se guarda con la posición estimada, la incertidumbre, el rumbo, la hora y la zona. Aparece en el mapa como un icono de cámara.
7. **Marcar punto B**: guarda el recorrido en el dispositivo (IndexedDB).

## Estructura

```
src/
  sensors/     APIs del navegador: brújula, detector de pasos, GPS, wake lock
  nav/         fusion.ts (dead reckoning + corrección GPS) y controller.ts (arranque/parada de sensores)
  store/       estado global (zustand)
  services/    capa de datos (DataService): hoy implementación local, mañana el backend
  lib/         detección de capacidades/permisos y compresión de imágenes
  components/  mapa (maplibre + react-map-gl), HUD y panel de control
```

## Motor de posicionamiento

Basado en `propuesta_posicionamiento_hibrido_rosetta.md`. Hecho: etapas 1–3 (registro, anclajes con medición de tramos, fusión Kalman con evaluación de calidad) e indicador de confianza (alta/media/baja). Pendiente: calibración adaptativa (etapa 4) y map matching (etapa 5).

Cada recorrido guardado incluye `segments` (medición de cada tramo) y `gpsLog` (cada lectura de la señal y qué se hizo con ella), para ajustar los parámetros con datos de campo. Los parámetros están al principio de `src/nav/fusion.ts` y `src/nav/gpsQuality.ts`.

## Datos y backend

Todo acceso a datos pasa por `src/services/dataService.ts` (interfaz `DataService`). Hoy la implementación es local y simula el backend:

| Dato | Dónde |
|---|---|
| Zonas | `localStorage` |
| Recorridos | IndexedDB |
| Fotos | IndexedDB (metadatos y binarios en almacenes separados) |

Para conectar el backend, basta con escribir una implementación HTTP de `DataService` y asignarla en `dataService`. Los modelos están en `src/services/types.ts`.

## Desarrollo

```bash
npm install
npm run dev      # mapa en el PC
npm run build    # compila a dist/
```

Los sensores exigen HTTPS, así que la navegación se prueba en el teléfono con la versión publicada en GitHub Pages.

## Despliegue

`.github/workflows/deploy.yml` publica en GitHub Pages en cada push a `main`.
En el repositorio: **Settings → Pages → Source: GitHub Actions**.

## Limitaciones conocidas

- Una PWA no recibe sensores con la pantalla bloqueada o en segundo plano (por eso se usa Wake Lock).
- El rumbo es correcto con el teléfono más o menos horizontal; falta compensar la inclinación.
- Cada paso se cuenta en la dirección a la que apunta el teléfono: si se camina de lado o hacia atrás sin girarlo, el recorrido se dibuja hacia el frente.
- Los tiles de `tile.openstreetmap.org` sirven para desarrollo. Para tener muchos usuarios o mapas offline hay que usar otro proveedor o tiles propios.
