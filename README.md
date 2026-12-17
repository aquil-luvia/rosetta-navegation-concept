# Navegación Concept

PWA de navegación sobre OpenStreetMap usando los sensores del teléfono.
La web se puede abrir desde PC o móvil, pero la navegación solo se activa en móvil.

## Tema

Sigue el sistema de diseño **Rosetta** (`../rosetta-design`: `DESIGN.md` y `rosetta-palette.json`). Los tokens están como variables CSS al principio de `src/index.css`; los colores de las capas del mapa, en `src/components/MapView.tsx`. Fuentes Inter y JetBrains Mono servidas desde la app (`@fontsource`), para que funcionen sin conexión.

## Flujo

1. **Iniciar navegación**: pide permisos (en iOS es obligatorio un tap) y arranca los sensores.
2. **Marcar punto de partida (A)**: colócate en un punto que conozcas con exactitud y deja la mira sobre él. Es la referencia de toda la navegación.
3. **Caminar**: la posición se estima por *dead reckoning* (pasos del acelerómetro + rumbo de la brújula). Los sensores mandan: el GPS solo actúa como barrera de seguridad y corrige con suavidad cuando la estimación es claramente incompatible con él (más allá de la incertidumbre de los sensores + un radio GPS ampliado de al menos 15 m, como mucho cada 5 s). Se puede apagar para navegar solo con sensores. El punto gris del mapa es el GPS crudo, como referencia.
4. **Corregir posición** (las veces que quieras): al pasar por un punto que conozcas, pulsa el botón, deja la mira sobre él y confirma. La posición vuelve a ±1 m y el tramo recorrido desde la última referencia se endereza para terminar en ese punto. Cada corrección queda marcada en el mapa con un número.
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
