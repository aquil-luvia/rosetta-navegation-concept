# 2. Descripción de diseño de software (SDD)

Norma de referencia: IEEE 1016. Versión 1.1, 17/12/2026. Requisitos en el [SRS](01_SRS_especificacion_requisitos.md).

## Índice

1. [Introducción](#21-introducción)
2. [Componentes y responsabilidades](#22-componentes-y-responsabilidades)
3. [Modelo de datos](#23-modelo-de-datos)
4. [Flujo de navegación](#24-flujo-de-navegación)
5. [Motor de posicionamiento](#25-motor-de-posicionamiento)
6. [Precisión alcanzable](#26-precisión-alcanzable)
7. [Interfaz y mapa](#27-interfaz-y-mapa)
8. [Registro de decisiones](#28-registro-de-decisiones)

## 2.1 Introducción

Describe cómo se implementan los requisitos RF01 a RF42: la estructura del proyecto, los datos que se guardan, el motor que estima la posición y sus parámetros, y las decisiones tomadas hasta la versión 0.8.0.

## 2.2 Componentes y responsabilidades

### 2.2.1 Estructura del proyecto

```
src/
  sensors/     heading.ts (brújula), steps.ts (pasos), gps.ts (señal), wakeLock.ts
  nav/         geo.ts (plano Este-Norte), fusion.ts (filtro de Kalman, anclajes),
               gpsQuality.ts (evaluación de cada lectura), segments.ts (medición de tramos),
               calibration.ts (ajuste de la calibración), controller.ts (sensores)
  store/       navStore.ts (recorrido), zoneStore.ts (zonas), photoStore.ts (fotos),
               knownPointStore.ts (puntos conocidos), calibrationStore.ts (calibración)
  services/    dataService.ts (acceso a datos), types.ts (modelos)
  lib/         capabilities.ts, location.ts, image.ts
  components/  mapa, panel, HUD, zonas, fotos, información
  version.ts   versión visible
docs/          esta documentación
```

React 19, TypeScript, Vite 8, `maplibre-gl` 6 con `react-map-gl` 8, `zustand`, `idb-keyval`, `@turf/*`, `vite-plugin-pwa`.

### 2.2.2 Responsabilidades

| Componente | Responsabilidad |
|---|---|
| `sensors/` | Traducir los eventos del navegador a datos limpios: rumbo suavizado, paso detectado, lectura de señal. No conocen el estado de la navegación |
| `nav/controller.ts` | Pedir permisos, arrancar y parar los sensores, limitar la frecuencia del rumbo, comprobar que llegan datos reales (3 s) |
| `nav/fusion.ts`, `gpsQuality.ts`, `segments.ts`, `geo.ts` | Funciones puras del motor de posicionamiento. Sin estado global ni acceso al navegador |
| `store/navStore.ts` | Estado del recorrido. Único punto que aplica pasos, lecturas y anclajes al motor |
| `services/dataService.ts` | Única puerta de lectura y escritura de datos (RNF03) |
| `components/` | Presentación. Leen el estado y llaman acciones; no calculan posición |

## 2.3 Modelo de datos

### 2.3.1 Almacenamiento local

| Dato | Lugar | Clave |
|---|---|---|
| Zonas | `localStorage` | `navegacion-concept:zones` |
| Puntos conocidos | `localStorage` | `navegacion-concept:known-points` |
| Perfil de calibración | `localStorage` | `navegacion-concept:calibration` |
| Última vista del mapa | `localStorage` | `navegacion-concept:view` |
| Recorridos | IndexedDB (almacén por defecto de `idb-keyval`) | `sessions` (lista) |
| Metadatos de fotos | IndexedDB `navegacion-concept-photo-meta` | id de la foto |
| Imágenes de fotos | IndexedDB `navegacion-concept-photo-blobs` | id de la foto |

La longitud de paso manual no se guarda: vuelve a 0,70 m al abrir. La calibrada se guarda en el perfil.

### 2.3.2 Modelos (`services/types.ts`)

| Modelo | Campos principales |
|---|---|
| `SavedSession` | `id`, `createdAt`, `pointA`, `pointB`, `trail`, `steps`, `fixes`, `segments`, `gpsLog`, `stepLength` |
| `SegmentResult` | `index`, `from`, `to`, `steps`, `walkedMeters`, `referenceDistanceMeters`, `pdrDistanceMeters`, `referenceBearingDegrees`, `pdrBearingDegrees`, `distanceErrorPct`, `bearingErrorDegrees`, `positionErrorMeters`, `uncertaintyBeforeMeters`, `gpsUpdates`, `anomalous`, `calibrationAccepted` |
| `GpsLogEntry` | `t`, `position`, `accuracy`, `decision` (`use`, `reject`, `skip`), `reason` |
| `Zone` | `id`, `name`, `ring` (vértices sin cerrar), `createdAt` |
| `PhotoMeta` | `id`, `tripId`, `createdAt`, `position`, `uncertainty`, `heading`, `zones`, `width`, `height` |
| `KnownPoint` | `id`, `name`, `position`, `createdAt` |
| `CalibrationProfile` | `enabled`, `stepLength`, `headingBias`, `scale`, `residualPct`, `segments`, `totalDistanceM`, `quality`, `createdAt` |

Las coordenadas son `[longitud, latitud]`. El `gpsLog` se limita a 4.000 lecturas por recorrido.

## 2.4 Flujo de navegación

| Fase | Entrada | Salida |
|---|---|---|
| `idle` | Abrir la app | *Iniciar navegación*: permisos y sensores |
| `placing-a` | Sensores activos | *Marcar punto de partida*: anclaje A, tramo 1 |
| `navigating` | Pasos y lecturas de la señal | *Corregir* (sub-estado `correcting`) o *Marcar punto B* |
| `finished` | Punto B marcado o recorrido guardado cargado | *Nuevo recorrido* |
| `calibrating` | *Calibrar (opcional)*: permisos y sensores | Marcar puntos sucesivos, *Terminar*, *Guardar calibración* o *Descartar* |

En `placing-a`, en la corrección y en `calibrating`, los puntos conocidos se pueden tocar: el anclaje toma sus coordenadas. Los marcadores informativos (señal, flecha, A, B, correcciones) no reciben toques para no taparlos (D24).

## 2.5 Motor de posicionamiento

Implementa las etapas 1 a 3 de la propuesta de posicionamiento híbrido. Todo el cálculo se hace en un plano Este-Norte local en metros (`geo.ts`) alrededor de la posición estimada. Ninguna fuente se impone: el peso de cada una sale de su incertidumbre.

### 2.5.1 Detección de pasos y rumbo

| Elemento | Método | Parámetros |
|---|---|---|
| Paso | Pico de la magnitud de `accelerationIncludingGravity` sobre una línea base lenta, con histéresis | Umbral 1,2 m/s², rearme 0,3 m/s², mínimo 280 ms entre pasos, filtros 0,3 y 0,02 |
| Rumbo | `webkitCompassHeading` (iOS) o `360 − alpha` de `deviceorientationabsolute` (Android), más el ángulo de pantalla | Media circular con factor 0,2 |

El rumbo es el de la parte superior del teléfono, correcto con el teléfono más o menos horizontal. Cada paso se cuenta en esa dirección (D17).

### 2.5.2 Evaluación de calidad de la señal (`gpsQuality.ts`)

Cada lectura se evalúa en este orden. La primera regla que se cumple decide.

| Orden | Regla | Decisión |
|:--:|---|---|
| 1 | `accuracy` mayor de 30 m | Rechazo `precision` |
| 2 | Lectura con más de 5 s | Rechazo `antigua` |
| 3 | Salto desde la última lectura válida, descontadas ambas precisiones, mayor de 4 m/s | Rechazo `salto`. No pasa a ser la referencia (D10) |
| 4 | Sin pasos en los últimos 3 s | Se ignora: `quieto` |
| 5 | Menos de 2 s desde la última lectura usada | Se ignora: `frecuencia` |
| 6 | Distancia de Mahalanobis² mayor de 13,8 (99,9 %, 2 g.l.) | Rechazo `incompatible`. A la quinta seguida se usa con la incertidumbre ampliada: `reubicado` (D11) |
| 7 | En otro caso | Se usa: `ok` |

### 2.5.3 Filtro de Kalman (`fusion.ts`)

Estado: posición `[e, n]` y covarianza 2×2 `P`.

**Predicción por paso** de longitud `L` y rumbo `h`, con `u` el vector a lo largo del paso, `v` el vector lateral y `d` la distancia PDR desde el último anclaje:

```
posición += L · u
qa = 0,05² · ((d+L)² − d²) + (0,05 · L)²     a lo largo (longitud de paso)
qc = 0,06² · ((d+L)² − d²) + (0,05 · L)²     de lado (sesgo de brújula)
P  += qa · u·uᵀ + qc · v·vᵀ
```

La deriva crece de forma lineal con la distancia, como un sesgo, no con la raíz como un ruido (D08).

**Corrección con una lectura** usada, de precisión `a` y con `Δt` segundos desde la anterior usada:

```
σ = max(a, 4 m) · 1,5 · √(max(1, 20 s / Δt))
R = σ² · I
K = P · (P + R)⁻¹
posición += K · y          (y: vector estimación → lectura)
P = (I − K) · P
```

El factor 1,5 compensa que la precisión informada es optimista. La raíz reduce el peso porque los errores de lecturas consecutivas están correlacionados durante unos 20 s (D07).

### 2.5.4 Anclajes

Un anclaje (punto A o corrección) fija la posición con `P = 1 m² · I`, reinicia `d` y cierra el tramo. El rastro desde el anclaje anterior se deforma de forma lineal para terminar en el nuevo: el primer punto no se mueve y el último absorbe todo el error (`warpTrail`).

### 2.5.5 Medición de tramos (`segments.ts`)

Durante el tramo se acumula el desplazamiento PDR puro (sin la señal). Al cerrarlo se compara con el vector real entre anclajes:

| Medida | Cálculo |
|---|---|
| Error de distancia | `(|PDR| − |real|) / |real|` en %. Positivo: los pasos sobreestiman |
| Error de rumbo | Ángulo de PDR − ángulo real. Positivo: los pasos giran a la derecha |
| Error de posición | Distancia entre la posición fusionada justo antes y el anclaje |

Un tramo menor de 15 m no calibra. Uno con más del 50 % o más de 45° es anómalo: probablemente el punto se marcó mal (D13).

### 2.5.6 Confianza

Margen = √(mayor valor propio de `P`). Confianza alta si es menor de 3 m, media si es menor de 8 m, baja en otro caso.

### 2.5.7 Calibración por tramos (`calibration.ts`)

Mientras se calibra, cada paso se mide con el rumbo sin corregir y la longitud de paso manual `L₀`, para medir el error real de los sensores. Cada par de puntos sucesivos cierra un tramo con la medición de 2.5.5. Con los tramos aptos (≥ 15 m, no anómalos), vectores PDR `pᵢ` y reales `rᵢ`, se ajusta la similitud 2D que mejor lleva unos a otros:

```
min Σ | rᵢ − s · R(θ) · pᵢ |²
a = Σ pᵢ · rᵢ      b = Σ pᵢ × rᵢ      θ = atan2(b, a)      s = √(a² + b²) / Σ |pᵢ|²
paso efectivo = L₀ · s          sesgo de brújula = θ (positivo: marca a la derecha)
residuo = √(Σ |rᵢ − s·R(θ)·pᵢ|²) / √(Σ |rᵢ|²)
```

Los tramos largos pesan más de forma natural. Calidad:

| Calidad | Condición |
|---|---|
| Mala | Escala fuera de 0,7 a 1,4, sesgo mayor de 25° o residuo mayor del 8 % |
| Dudosa | Residuo mayor del 3 %, menos de 3 tramos, todos en la misma dirección (sin dos tramos que difieran 60° o más) o menos de 100 m en total |
| Buena | En otro caso |

Al aplicar el perfil, `navStore` guarda el rumbo crudo y el corregido (`rumbo − sesgo`), y usa el paso calibrado en lugar del manual. La flecha, los pasos, las fotos y los tramos usan el rumbo corregido.

### 2.5.8 Parámetros

| Parámetro | Valor | Archivo |
|---|---|---|
| `ANCHOR_SIGMA_M` | 1 m | `fusion.ts` |
| `DRIFT_ALONG` / `DRIFT_CROSS` | 0,05 / 0,06 | `fusion.ts` |
| `STEP_NOISE` | 0,05 | `fusion.ts` |
| `GPS_MIN_SIGMA_M` / `GPS_ACCURACY_INFLATION` | 4 m / 1,5 | `fusion.ts` |
| `GPS_CORRELATION_TIME_S` | 20 s | `fusion.ts` |
| `MAX_GPS_ACCURACY_M` / `MAX_AGE_MS` | 30 m / 5 s | `gpsQuality.ts` |
| `MAX_WALK_SPEED_MS` / `STILL_AFTER_MS` | 4 m/s / 3 s | `gpsQuality.ts` |
| `MIN_UPDATE_INTERVAL_MS` / `GATE_D2` / `REANCHOR_STREAK` | 2 s / 13,8 / 5 | `gpsQuality.ts` |
| `MIN_CALIBRATION_DISTANCE_M` | 15 m | `segments.ts` |
| `ANOMALY_DISTANCE_PCT` / `ANOMALY_BEARING_DEG` | 50 % / 45° | `segments.ts` |
| `SCALE_MIN` / `SCALE_MAX` / `MAX_BIAS_DEG` | 0,7 / 1,4 / 25° | `calibration.ts` |
| `GOOD_RESIDUAL_PCT` / `BAD_RESIDUAL_PCT` | 3 % / 8 % | `calibration.ts` |
| `RECOMMENDED_TOTAL_M` / `DISTINCT_DIRECTION_DEG` | 100 m / 60° | `calibration.ts` |

Los valores son iniciales y no están validados en campo. Se ajustan con los `segments` y el `gpsLog` de recorridos reales.

## 2.6 Precisión alcanzable

Objetivo: ±1 m (OBJ5, RNF05). El error de la posición tiene tres fuentes.

| Fuente | Error típico | Efecto sobre ±1 m |
|---|---|---|
| Señal del teléfono | 3 a 5 m a cielo abierto, peor junto a edificios y bajo plástico. Errores correlacionados de varios metros | Por sí sola no llega a ±1 m. En la fusión aporta corrección absoluta, no precisión métrica |
| Deriva del PDR | ~5 % de la distancia a lo largo y ~6 % de lado (parámetros iniciales) | Añade ~1 m de error lateral cada ~16 m caminados desde el anclaje |
| Exactitud del anclaje | La del mapa base sobre el que se marca: OpenStreetMap tiene errores de 1 a 5 m respecto del terreno | Un anclaje marcado sobre OSM no garantiza ±1 m aunque el usuario esté exactamente en el punto |

Conclusiones:

| Configuración | Precisión esperada |
|---|---|
| Teléfono, sin anclajes | 3 a 10 m o más, creciente con la distancia |
| Teléfono, anclajes marcados sobre OpenStreetMap | Limitada por la exactitud de OSM en cada punto (1 a 5 m) |
| Teléfono, anclajes con coordenadas medidas (σ ≈ 0,3 m), a no más de ~15 m entre sí | ±1 m: √(0,3² + (0,06 · 15)²) ≈ 0,95 m al final de cada tramo. Con calibración adaptativa (etapa 4), si la deriva baja al 2 %, el espaciado podría llegar a ~45 m (sin validar) |
| Receptor GNSS RTK externo | Centimétrico de forma continua con solución fija a cielo abierto. Bajo plástico puede degradarse |

Para alcanzar ±1 m hacen falta al menos una de estas dos vías:

1. **Anclajes con coordenadas medidas**: puntos físicos (marcadores GCP de Rosetta, extremos de cama, postes) cuyas coordenadas vengan de un levantamiento o del ortomosaico georreferenciado, no de tocar el mapa OSM. Desde v0.8.0 se confirman tocando el punto conocido (RF26), pero los puntos aún se definen colocando la mira sobre OSM: falta cargarlos con coordenadas medidas. Separación de unos 15 m.
2. **Receptor RTK externo**: en Android entra como ubicación simulada desde la app del receptor; en iOS, por accesorio certificado. El navegador lo recibe por la misma API de ubicación, sin cambios de lectura. Requiere que el motor confíe en lecturas con `accuracy` menor de 1 m: hoy el mínimo de 4 m, el factor 1,5 y la corrección por correlación desperdiciarían esa precisión.

Ninguna de las dos está completa (pendientes 3 y 4 del [plan de trabajo](05_plan_trabajo.md#55-pendientes-abiertos)).

La calibración por tramos (2.5.7) reduce la deriva, pero su exactitud depende de la de los puntos: en simulación, con puntos de ±0,3 m recupera el paso con 5 mm de error y el sesgo con 0,2°; con puntos de ±2 m (OSM) el sesgo sale 1,7° desviado y la calidad baja a dudosa (CP21 a CP23).

## 2.7 Interfaz y mapa

| Elemento | Diseño |
|---|---|
| Mapa base | OSM ráster en escala de grises e invertido (`raster-saturation` −1, brillo mínimo 0,92 y máximo 0,08) |
| Centro del mapa | El padding del mapa es igual a la barra superior y al panel inferior, así la mira y el seguimiento quedan en el centro de la parte visible. Solo se reaplica cuando cambian las medidas (D16) |
| Colores en el mapa | Rojo solo para tu posición, A, B, lo que se dibuja y la zona en la que estás. Rastro claro con puntos cada 2 m, correcciones como píldoras grises numeradas, señal sin procesar como anillo gris |
| Capas | Siempre montadas, con datos vacíos si no hay nada, para que el orden sea estable: zonas, borrador, rastro |
| Tema | Tokens de `rosetta-palette.json` como variables CSS en `index.css`. Inter y JetBrains Mono servidas desde la app |

## 2.8 Registro de decisiones

| ID | Decisión | Motivo |
|---|---|---|
| D01 | La navegación se habilita si llegan datos reales del acelerómetro, no por User-Agent | Los navegadores de PC exponen las APIs pero no emiten datos |
| D02 | MapLibre con OSM ráster | Rotación del mapa por rumbo nativa. Sin coste de proveedor en desarrollo |
| D03 | El worker de MapLibre se publica como asset y se registra con `setWorkerUrl` | Al empaquetar, MapLibre no lo encontraba y no se dibujaba ninguna capa GeoJSON (v0.4.1) |
| D04 | Rumbo de la parte superior del teléfono, sin compensar inclinación | Suficiente con el teléfono horizontal. La compensación queda pendiente |
| D05 | Pasos por picos de aceleración con histéresis | Funciona en el navegador sin librerías |
| D06 | El motor pasó por tres modelos: Kalman que usaba cada lectura (v0.1), barrera de seguridad que solo corregía desvíos grandes (v0.2 a v0.6.1) y Kalman con evaluación de calidad (v0.7.0) | En v0.1 la señal arrastraba la posición sobre las casas. La barrera funcionó bien en campo. v0.7.0 sigue la propuesta de posicionamiento híbrido y está pendiente de comparar en campo con la barrera |
| D07 | El peso de la señal se reduce por la correlación de sus errores (20 s) | Usar cada lectura como independiente reproduce el problema de v0.1 |
| D08 | La deriva del PDR crece lineal con la distancia desde el anclaje, separada a lo largo y de lado | Los errores de longitud de paso y de brújula son sesgos |
| D09 | Quieto, la señal se ignora | La señal deambula sin movimiento real |
| D10 | Un salto rechazado no pasa a ser la referencia | Si no, la siguiente lectura buena se rechazaba también |
| D11 | Cinco lecturas incompatibles seguidas reubican la posición | Distingue un salto aislado de una deriva real del PDR |
| D12 | El anclaje fija σ = 1 m y endereza el tramo de forma lineal | Reparte la deriva a lo largo del tramo sin saltos en el rastro |
| D13 | Tramos cortos o anómalos no calibran | Riesgos 3 y 4 de la propuesta: anclaje incorrecto y tramo sin información suficiente |
| D14 | Fotos reducidas a 1.600 px, JPEG 0,8, metadatos e imagen en almacenes separados | De 3–6 MB a 200–400 KB. Listar fotos no carga las imágenes |
| D15 | `DataService` como única puerta de datos | El backend se conecta sin tocar el resto (RNF03) |
| D16 | `setPadding` del mapa solo cuando cambian las medidas | Aplicarlo en cada render detenía las animaciones de cámara (v0.6.1) |
| D17 | Cada paso se cuenta hacia donde apunta el teléfono, con aviso en la interfaz | Detectar la dirección real de marcha en el navegador no es fiable. Decisión del responsable del proyecto |
| D18 | Tema de Rosetta. "Corrección GPS" pasa a "Combinar con la señal", "GPS" a "Señal" | Marco de diseño de Rosetta, secciones 2 y 9 |
| D19 | Fuentes con `@fontsource` y worker en el precache | La PWA funciona sin conexión (RNF02) |
| D20 | Publicación con GitHub Actions en cada push a `main`, `base` `/rosetta-navegation-concept/` | Nombre del repositorio en GitHub Pages |
| D21 | Calibración inicial por tramos, opcional, con interruptor y borrado | Decisión del responsable del proyecto: un paso opcional que se descarta si no conviene |
| D22 | Ajuste de escala y rotación sobre vectores, no solo distancias | Separa el error de longitud de paso del de brújula (propuesta, 6.2) |
| D23 | Mientras se calibra se usan el rumbo crudo y el paso manual | Medir el error real de los sensores, no el de una calibración anterior |
| D24 | Puntos conocidos tocables y marcadores informativos sin eventos de puntero | El anillo de la señal tapaba el punto justo cuando el usuario está sobre él |
