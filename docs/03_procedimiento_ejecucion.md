# 3. Procedimiento de ejecución

Versión 1.1, 17/12/2026. Diseño en el [SDD](02_SDD_descripcion_diseno.md).

## Índice

1. [Entorno](#31-entorno)
2. [Desarrollo local](#32-desarrollo-local)
3. [Publicar una versión](#33-publicar-una-versión)
4. [Instalar y actualizar en el teléfono](#34-instalar-y-actualizar-en-el-teléfono)
5. [Prueba de campo](#35-prueba-de-campo)
6. [Calibración por tramos](#36-calibración-por-tramos)
7. [Volver a una versión anterior](#37-volver-a-una-versión-anterior)

## 3.1 Entorno

| Elemento | Valor |
|---|---|
| Node y npm | Node 22, npm 11 |
| Proyecto | `IANKHA_DEV/rosetta/navegacion-concept` |
| Repositorio | `github.com/aquil-luvia/rosetta-navegation-concept`, rama `main` |
| Git | Contenedor `D:\Trabajo_IANK\Docker containers\GIT-Container` (servicio `git-luvia`). Monta `D:/Trabajo_IANK` en `/app` y la sesión de `gh` en `gh-config` |
| Autor de los commits | Alan, `aquil@luviafarms.com` (configurado en el repositorio) |
| Publicación | GitHub Pages con GitHub Actions (`.github/workflows/deploy.yml`) |

## 3.2 Desarrollo local

```
npm install
npm run dev       # servidor de desarrollo
npm run build     # comprobación de tipos y compilación a dist/
npm run lint      # oxlint
npm run preview   # sirve dist/
```

Los sensores, la cámara y la ubicación exigen HTTPS. En el servidor local por HTTP solo se prueba el mapa, las zonas y la interfaz de PC. La navegación se prueba en el teléfono con la versión publicada.

## 3.3 Publicar una versión

| Paso | Acción | Verificación |
|:--:|---|---|
| 1 | Subir `APP_VERSION` y `APP_VERSION_NOTES` en `src/version.ts` y `version` en `package.json`. Ejecutar `npm install --package-lock-only` | La misma versión en los tres archivos |
| 2 | `npm run build` y `npm run lint` | Sin errores |
| 3 | Commit y push desde el contenedor (abajo) | `git log` muestra el commit en `main` |
| 4 | Esperar la Action *Deploy to GitHub Pages* | Trabajos `build` y `deploy` en verde |
| 5 | Abrir la app en el teléfono y tocar ⓘ | Muestra la versión nueva |

```
cd "D:/Trabajo_IANK/Docker containers/GIT-Container"
docker compose run --rm git-luvia sh -c '
  cd /app/Development/IANKHA_DEV/rosetta/navegacion-concept
  git config --global --add safe.directory "$(pwd)"
  gh auth setup-git
  git add -A
  git commit -m "vX.Y.Z: descripción"
  git push
  gh run watch $(gh run list -L 1 --json databaseId --jq ".[0].databaseId") --exit-status
'
```

## 3.4 Instalar y actualizar en el teléfono

1. Abrir `https://aquil-luvia.github.io/rosetta-navegation-concept/` e instalar desde el menú del navegador (*Añadir a pantalla de inicio*).
2. Conceder ubicación, y movimiento y orientación al pulsar *Iniciar navegación*.
3. Para actualizar, no desinstalar: cerrar la app por completo y volver a abrirla. A veces hace falta repetirlo una vez. Comprobar la versión en ⓘ.
4. No desinstalar para cambiar el icono o el nombre: en iOS se pierden las zonas, recorridos y fotos (R6).

## 3.5 Prueba de campo

| Paso | Acción | Qué registrar |
|:--:|---|---|
| 1 | Medir la longitud de paso: 10 pasos normales, medir la distancia, dividir entre 10. Escribirla antes de iniciar | Valor usado |
| 2 | Elegir una ruta con puntos conocidos (esquinas, postes, puertas) separados 15 a 50 m | Puntos y su separación |
| 3 | Pararse en el primer punto, *Iniciar navegación*, colocar la mira y *Marcar punto de partida*. Zoom 18 o más | |
| 4 | Caminar con el teléfono horizontal, apuntando hacia donde se camina | Confianza, margen y lecturas en el HUD |
| 5 | En cada punto conocido: *Corregir*, colocar la mira y *Corregir aquí* | Resultado del tramo: desviación, distancia % y rumbo ° |
| 6 | Repetir la misma ruta con *Combinar con la señal* apagado | Comparar las desviaciones de cada tramo |
| 7 | *Marcar punto B* al terminar | El recorrido guarda `segments` y `gpsLog` |

Criterio: si el error de distancia de los tramos tiene siempre el mismo signo y valor parecido, la longitud de paso está mal y se corrige con `nueva = actual × (1 − error/100)`. Si lo constante es el rumbo, es un sesgo de brújula.

## 3.6 Calibración por tramos

Opcional. Se hace una vez por teléfono y persona, y se repite si cambia la forma de caminar o de llevar el teléfono.

| Paso | Acción | Verificación |
|:--:|---|---|
| 1 | Definir de 3 a 10 puntos conocidos con *Puntos* → *Añadir punto*, a zoom máximo. Mejor si sus coordenadas son medidas (GCP, ortomosaico) | Aparecen como miras circulares con su nombre |
| 2 | Elegir un circuito de 100 m o más, tramos de 30 m o más y al menos dos direcciones distintas, lejos de estructuras metálicas | |
| 3 | *Calibrar (opcional)*. Pararse en el primer punto y tocarlo | Punto C1 en el mapa |
| 4 | Caminar en línea recta al siguiente punto, al ritmo y con el teléfono como al navegar, y tocarlo. Repetir | Cada tramo muestra su distancia y sus errores |
| 5 | *Terminar*. Revisar paso, brújula, residuo, calidad y avisos | Calidad buena o, si es dudosa, entender el motivo |
| 6 | *Guardar calibración* o *Descartar* | Con la calibración guardada, el campo de longitud de paso muestra el valor calibrado |
| 7 | Para dejar de usarla: apagar *Usar calibración*. Para eliminarla: *Borrar* | La navegación vuelve a la longitud de paso manual |

## 3.7 Volver a una versión anterior

Cada versión es un commit en `main`. Para publicar otra vez una versión anterior sin perder el historial, revertir los commits posteriores desde el contenedor y subir:

```
git revert --no-edit <commit-de-la-versión>..HEAD   # revierte todo lo posterior a esa versión
git push
```

Ejemplo, volver a v0.6.1: `git revert --no-edit 1185169..HEAD`.

| Versión | Commit | Motor de posicionamiento |
|---|---|---|
| v0.6.1 | `1185169` | Barrera de seguridad: la señal solo corrige desvíos grandes |
| v0.7.0 | `4b23e03` | Kalman con evaluación de calidad y medición de tramos |

Si en campo la barrera de v0.6.1 funciona mejor que la fusión de v0.7.0, se puede volver a ella. La alternativa, sin perder la medición de tramos, es ofrecer ambos modos en el interruptor (pendiente 2 del [plan de trabajo](05_plan_trabajo.md#55-pendientes-abiertos)).
