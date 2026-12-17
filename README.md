# Navegación Concept

PWA de navegación sobre OpenStreetMap usando los sensores del teléfono.
La web se puede abrir desde PC o móvil, pero la navegación solo se activa en móvil.

## Flujo

1. **Iniciar navegación**: pide permisos (en iOS es obligatorio un tap) y arranca los sensores.
2. **Fijar punto A**: mueve el mapa hasta dejar la mira sobre tu posición.
3. **Caminar**: la posición se estima por *dead reckoning* (pasos del acelerómetro + rumbo de la brújula) y el GPS la corrige cuando hay buena señal.
4. **Marcar punto B**: guarda el recorrido en el dispositivo (IndexedDB).

## Estructura

```
src/
  sensors/     APIs del navegador: brújula, detector de pasos, GPS, wake lock
  nav/         fusion.ts (dead reckoning + corrección GPS) y controller.ts (arranque/parada de sensores)
  store/       estado global (zustand)
  lib/         detección de capacidades/permisos y almacenamiento
  components/  mapa (maplibre + react-map-gl), HUD y panel de control
```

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
- Los tiles de `tile.openstreetmap.org` sirven para desarrollo. Para tener muchos usuarios o mapas offline hay que usar otro proveedor o tiles propios.
