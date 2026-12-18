# 1. Especificación de requisitos de software (SRS)

Norma de referencia: IEEE 29148. Versión 1.1, 17/12/2026.

## Índice

1. [Introducción](#11-introducción)
2. [Objetivos](#12-objetivos)
3. [Requisitos funcionales](#13-requisitos-funcionales)
4. [Requisitos no funcionales](#14-requisitos-no-funcionales)
5. [Restricciones](#15-restricciones)
6. [Matriz de trazabilidad](#16-matriz-de-trazabilidad)

## 1.1 Introducción

### 1.1.1 Propósito

Especificar, de forma verificable, lo que debe cumplir la navegación en campo de Rosetta: cómo se estima la posición del usuario a pie, cómo se corrige y qué información registra para mejorar la estimación.

### 1.1.2 Alcance

| Incluido | Excluido |
|---|---|
| PWA accesible desde PC y teléfono, con navegación solo en teléfono | Navegación con la pantalla apagada o la app en segundo plano |
| Estimación de posición por pasos y brújula (PDR) desde un punto conocido | Navegación con instrucciones de ruta (giro a giro) |
| Fusión de PDR y señal con evaluación de calidad de cada lectura | Calibración adaptativa continua durante la navegación (etapa 4 de la propuesta) |
| Anclajes marcados por el usuario y medición del error de cada tramo | Map matching con la ruta conocida (etapa 5) |
| Puntos conocidos y calibración inicial por tramos, opcional y borrable | |
| Zonas dibujadas por el usuario con aviso al pasar por ellas | Backend de Rosetta (los datos se guardan en el dispositivo) |
| Fotos geolocalizadas con la cámara nativa | Exportación de recorridos y zonas |
| Tema visual de Rosetta | Modo claro |

### 1.1.3 Definiciones

| Término | Definición |
|---|---|
| PDR | Estimación del desplazamiento por pasos detectados × longitud de paso, en la dirección del rumbo |
| Señal | Posición entregada por `navigator.geolocation`, con su precisión (`accuracy`) en metros |
| Fusión | Combinación de PDR y señal en un filtro de Kalman, con el peso de cada fuente según su incertidumbre |
| Anclaje | Punto conocido que el usuario confirma con la mira: el punto de partida (A) y cada corrección |
| Tramo | Recorrido entre dos anclajes consecutivos |
| Margen | Incertidumbre 1σ de la posición estimada, en el peor eje, en metros |
| Confianza | Clasificación del margen: alta (< 3 m), media (< 8 m), baja (≥ 8 m) |
| Recorrido | Sesión de navegación desde el punto A hasta el punto B |
| Zona | Polígono con nombre dibujado por el usuario |
| Punto conocido | Punto con coordenadas guardadas que se toca en el mapa para usarlo como anclaje |
| Calibración por tramos | Estimación de la longitud de paso efectiva y del sesgo de la brújula a partir de varios tramos entre puntos conocidos |
| Residuo | Error que queda tras aplicar la calibración, relativo a la distancia de los tramos |

### 1.1.4 Referencias

| Documento | Ubicación |
|---|---|
| Propuesta técnica de posicionamiento híbrido y calibración adaptativa | `propuesta_posicionamiento_hibrido_rosetta.md` (entregada por el responsable del proyecto) |
| Marco de diseño de Rosetta | `rosetta/rosetta-design/DESIGN.md`, `rosetta-palette.json` |
| Documentación de la base de Rosetta | `rosetta/rosetta-database-migrations/docs/` |
| Repositorio | `github.com/aquil-luvia/rosetta-navegation-concept` |
| Aplicación publicada | `https://aquil-luvia.github.io/rosetta-navegation-concept/` |

## 1.2 Objetivos

| ID | Objetivo |
|---|---|
| OBJ1 | Navegar a pie desde un punto conocido usando los sensores del teléfono, para no depender de una señal de ubicación degradada |
| OBJ2 | Combinar los pasos con la señal según la calidad de cada lectura, sin que ninguna fuente se imponga ciegamente |
| OBJ3 | Usar los puntos conocidos que marca el usuario para eliminar la deriva acumulada y medir el error de cada tramo |
| OBJ4 | Registrar zonas y fotos geolocalizadas durante el recorrido |
| OBJ5 | Alcanzar una precisión de ±1 m en la posición estimada |
| OBJ6 | Integrarse en Rosetta: tema visual, modelos de datos y una capa de datos sustituible por el backend |

## 1.3 Requisitos funcionales

### 1.3.1 Acceso y plataforma (OBJ1, OBJ6)

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF01 | La web se abre en PC y teléfono. La navegación solo se habilita si el dispositivo entrega datos reales de movimiento | En PC el panel indica que la navegación es solo para teléfono. Si en 3 s no llega ningún dato del acelerómetro, se desactiva |
| RF02 | Los permisos de movimiento y orientación se piden desde un toque del usuario | En iOS aparece el diálogo de permisos al pulsar *Iniciar navegación* |
| RF03 | La aplicación es instalable como PWA y funciona sin conexión con lo ya cargado | Manifiesto válido, service worker con precache de la app y caché de los tiles vistos |
| RF04 | Al abrir, el mapa se centra en la ubicación del usuario a zoom 17. Un botón vuelve a centrar en ella | Ubicación simulada: el mapa queda centrado en ella al abrir y tras pulsar *Mi ubicación* |
| RF05 | La versión de la aplicación es visible | El diálogo de información muestra `APP_VERSION` |

### 1.3.2 Navegación (OBJ1, OBJ2)

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF10 | El recorrido empieza en un punto de partida que el usuario coloca con una mira en el centro de la parte visible del mapa | El punto A queda exactamente bajo la mira |
| RF11 | Cada paso detectado avanza la posición la longitud de paso configurada en la dirección del rumbo | Un paso con rumbo 90° desplaza la posición 0,7 m al este con la longitud por defecto |
| RF12 | La posición combina PDR y señal en un filtro de Kalman 2D en metros | Con buena señal, el error final es menor que el de PDR solo (CP03) |
| RF13 | Cada lectura de la señal se evalúa antes de usarse: precisión, antigüedad, salto imposible caminando, usuario quieto, frecuencia y compatibilidad estadística con el PDR | Cada regla rechaza o ignora la lectura según SDD 2.5.2 (CP05 a CP08) |
| RF14 | El usuario puede apagar la combinación con la señal y navegar solo con pasos y brújula | Con el interruptor apagado no se usa ninguna lectura |
| RF15 | El mapa sigue la posición y puede girar para que el rumbo quede arriba | *Seguir* se apaga al arrastrar el mapa. *Rumbo arriba* gira el mapa |
| RF16 | El recorrido termina al marcar el punto B y se guarda en el dispositivo | Al reabrir se dibuja el último recorrido |
| RF17 | Se muestra la confianza de la posición: alta, media o baja | Calculada del margen del filtro (SDD 2.5.6) |
| RF18 | La pantalla se mantiene encendida durante la navegación | Wake Lock activo mientras los sensores están encendidos |

### 1.3.3 Anclajes y medición de tramos (OBJ3)

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF20 | El usuario corrige su posición marcando con la mira un punto conocido. La posición pasa a ese punto con margen ±1 m y el tramo desde el anclaje anterior se endereza para terminar en él | El último punto del rastro coincide con el anclaje y el primero del tramo no se mueve |
| RF21 | Cada corrección mide el tramo: error de posición, error de distancia (%) y error de rumbo (°) del PDR puro frente al desplazamiento real entre anclajes | Paso real 0,75 m, configurado 0,70 m y brújula +3°: −6,7 % y +3,0° (CP12) |
| RF22 | Un tramo de menos de 15 m, o con error de distancia mayor del 50 % o de rumbo mayor de 45°, no cuenta para calibrar. El anómalo se avisa | CP13, CP14 |
| RF23 | Cada recorrido guarda la medición de sus tramos (`segments`) y cada lectura de la señal con la decisión tomada (`gpsLog`) | Presentes en el recorrido guardado |
| RF24 | Tras una corrección, la señal no puede modificar la posición durante 2 s | La primera lectura posterior se ignora por frecuencia |
| RF25 | El usuario define puntos conocidos colocando la mira y les pone nombre. Se pueden ver y borrar | Guardados en `localStorage` con sus coordenadas |
| RF26 | Al marcar el punto de partida, corregir o calibrar, tocar un punto conocido usa sus coordenadas exactas en lugar de la mira | El anclaje coincide con el punto. Los marcadores informativos no tapan el toque |
| RF27 | Calibración por tramos opcional: el usuario marca puntos conocidos sucesivos caminando entre ellos. Con 2 o más tramos aptos se calculan la longitud de paso efectiva, el sesgo de la brújula, el residuo y una calidad (buena, dudosa, mala) con sus motivos | Paso real 0,75 m, configurado 0,70 m, brújula +4°, puntos exactos: 0,750 m y +3,97° (CP21) |
| RF28 | El usuario guarda o descarta la calibración. Guardada, se aplica a la navegación: sustituye la longitud de paso manual y corrige el rumbo | Con la calibración en uso, el campo de longitud de paso muestra el valor calibrado y no se edita |
| RF29 | La calibración se apaga con un interruptor o se borra, y la navegación vuelve a la longitud de paso manual sin corrección de rumbo | `enabled = false` y, al borrar, la clave desaparece (CP24) |

### 1.3.4 Zonas y fotos (OBJ4)

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF30 | El usuario dibuja zonas tocando el mapa (mínimo 3 vértices), les pone nombre y las guarda | La zona se dibuja mientras se crea y queda en `localStorage` |
| RF31 | Al navegar dentro de una zona aparece "Estás pasando por la zona X" y su contorno se marca. El teléfono vibra al entrar donde el sistema lo permite | Aviso visible con la posición estimada dentro del polígono |
| RF32 | El usuario toma fotos con la cámara nativa durante el recorrido. Cada foto guarda posición estimada, margen, rumbo, hora y zona | La foto aparece en el mapa y en el visor con sus datos |
| RF33 | Las fotos se pueden ver y borrar | Visor con *Borrar* |

### 1.3.5 Interfaz (OBJ6)

| ID | Requisito |
|---|---|
| RF40 | La interfaz sigue el marco de diseño de Rosetta: paleta, relieve, tipografía, icono y voz |
| RF41 | Cada control tiene una ayuda "?" con su explicación |
| RF42 | El diálogo de información incluye un glosario de los datos de la pantalla y de los elementos del mapa |

## 1.4 Requisitos no funcionales

| ID | Requisito |
|---|---|
| RNF01 | Se sirve por HTTPS: los sensores, la cámara y la ubicación lo exigen |
| RNF02 | La aplicación, sus fuentes y el worker del mapa funcionan sin conexión una vez cargados |
| RNF03 | Todo acceso a datos pasa por `DataService`. Sustituir el almacenamiento local por el backend no cambia el resto de la aplicación |
| RNF04 | El rumbo actualiza el estado como máximo cada 80 ms, o cada 500 ms si no cambia más de 1°, para no recalcular la interfaz con cada lectura de la brújula |
| RNF05 | Precisión objetivo: ±1 m. Análisis de lo alcanzable en el SDD, sección 2.6 |
| RNF06 | Los datos del usuario no salen del dispositivo mientras no exista el backend |
| RNF07 | Navegadores objetivo: Chrome en Android y Safari en iOS |
| RNF08 | Los textos de la interfaz siguen la voz de Rosetta: segunda persona, sin términos internos como "corrección GPS" |

## 1.5 Restricciones

| ID | Restricción |
|---|---|
| R1 | Una PWA deja de recibir datos de sensores con la pantalla bloqueada o en segundo plano |
| R2 | El navegador no expone las medidas crudas del GNSS: solo posición y precisión estimada |
| R3 | La política de `tile.openstreetmap.org` prohíbe descargar zonas en masa para uso sin conexión. Solo se cachean los tiles vistos |
| R4 | iOS no permite vibrar desde la web |
| R5 | Publicación en GitHub Pages bajo `/rosetta-navegation-concept/`. Los commits se hacen desde el contenedor `GIT-Container` |
| R6 | En iOS, el icono y el nombre de una PWA instalada no se actualizan sin reinstalar, y reinstalar borra los datos locales |

## 1.6 Matriz de trazabilidad

| Objetivo | Requisitos | Componente | Pruebas | Versión | Estado |
|---|---|---|---|---|---|
| OBJ1 | RF01 RF02 RF18 | `lib/capabilities.ts`, `nav/controller.ts`, `sensors/wakeLock.ts` | CP01 | v0.1.0 | Implementado |
| OBJ1 | RF03 RF05 | `vite.config.ts`, `version.ts` | CP02 | v0.3.0 | Implementado |
| OBJ1 | RF04 | `lib/location.ts`, `components/LocateButton.tsx` | CP17 | v0.6.1 | Implementado |
| OBJ1 | RF10 RF11 RF15 RF16 | `sensors/steps.ts`, `sensors/heading.ts`, `nav/fusion.ts`, `store/navStore.ts` | CP19 | v0.1.0 | Implementado |
| OBJ2 | RF12 RF13 RF14 RF17 | `nav/fusion.ts`, `nav/gpsQuality.ts` | CP03 a CP11 | v0.7.0 | Implementado, pendiente de prueba de campo |
| OBJ3 | RF20 | `nav/fusion.ts` (`warpTrail`, `anchorAt`) | CP19 | v0.3.0 | Implementado y probado en campo |
| OBJ3 | RF21 RF22 RF23 RF24 | `nav/segments.ts`, `store/navStore.ts` | CP12 a CP14 | v0.7.0 | Implementado, pendiente de prueba de campo |
| OBJ3 OBJ5 | RF25 RF26 | `store/knownPointStore.ts`, `components/KnownPointsPanel.tsx`, `MapView.tsx` | CP25, CP26 | v0.8.0 | Implementado, pendiente de prueba de campo |
| OBJ3 OBJ5 | RF27 RF28 RF29 | `nav/calibration.ts`, `store/calibrationStore.ts`, `components/CalibrationPanel.tsx` | CP21 a CP24 | v0.8.0 | Implementado, pendiente de prueba de campo |
| OBJ4 | RF30 RF31 | `store/zoneStore.ts`, `components/ZonePanel.tsx`, `ZoneBanner.tsx` | CP15 | v0.4.1 | Implementado |
| OBJ4 | RF32 RF33 | `store/photoStore.ts`, `lib/image.ts`, `components/Photo*.tsx` | CP16 | v0.5.0 | Implementado, cámara real sin probar |
| OBJ5 | RNF05 | Motor de posicionamiento, anclajes | CP20 | | No alcanzado con el teléfono solo (SDD 2.6) |
| OBJ6 | RF40 RF41 RF42 RNF03 RNF08 | `index.css`, `services/dataService.ts`, componentes | CP18 | v0.6.0 | Implementado |
