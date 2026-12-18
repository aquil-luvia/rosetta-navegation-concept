# 5. Plan de trabajo y estado

Versión 1.1, 17/12/2026.

## Índice

1. [Etapas](#51-etapas)
2. [Historial de versiones](#52-historial-de-versiones)
3. [Hallazgos que originan los requisitos](#53-hallazgos-que-originan-los-requisitos)
4. [Estado al 17/12/2026](#54-estado-al-17122026)
5. [Pendientes abiertos](#55-pendientes-abiertos)
6. [Reglas de trabajo](#56-reglas-de-trabajo)

## 5.1 Etapas

Etapas de la propuesta de posicionamiento híbrido y su estado.

| Etapa | Objetivo | Contenido | Estado |
|---|---|---|---|
| 1. Instrumentación y diagnóstico | OBJ3 | Registro de lecturas de la señal (`gpsLog`) y de cada tramo (`segments`) | Registro implementado. Falta exportarlo y la vista de diagnóstico |
| 2. Corrección por anclajes | OBJ3 | Anclajes en el estado del motor, error por tramo | Implementado (v0.3.0 y v0.7.0) |
| 3. Fusión pasos + señal | OBJ2 | Kalman con evaluación de calidad, rechazo de saltos | Implementado (v0.7.0), pendiente de campo |
| 4. Calibración adaptativa | OBJ3, OBJ5 | Longitud de paso y sesgo de brújula aprendidos de los tramos | Calibración inicial por tramos implementada (v0.8.0). Falta el ajuste continuo durante la navegación |
| 5. Map matching y pruebas de campo | OBJ5 | Ruta conocida, detección de desvíos, varios teléfonos | Pendiente |

## 5.2 Historial de versiones

Horas en UTC.

| Versión | Commit | Fecha | Contenido |
|---|---|---|---|
| v0.1.0 | `60db20a` | 17/12/2026 20:13 | Mapa OSM, PWA, pasos y brújula, fusión con la señal, puntos A y B |
| v0.2.0 y v0.3.0 | `2d15a5d` | 17/12/2026 20:33 | Los sensores mandan y la señal solo corrige desvíos grandes. Correcciones manuales. Versión visible |
| v0.4.0 | `989aa5f` | 17/12/2026 20:52 | Zonas con aviso, ayudas "?", rastro con puntos |
| v0.4.1 | `172adc2` | 17/12/2026 21:00 | Worker de MapLibre: las capas no se dibujaban |
| v0.4.2 | `fedc800` | 17/12/2026 21:28 | Aviso de dirección de marcha, `.gitattributes` |
| v0.5.0 | `cd04ff4` | 17/12/2026 21:39 | Fotos geolocalizadas, `DataService` |
| v0.6.0 | `dbca6e8` | 17/12/2026 21:51 | Tema de Rosetta |
| v0.6.1 | `1185169` | 17/12/2026 22:04 | Centrado en la ubicación al abrir, *Mi ubicación*, `setPadding` |
| v0.7.0 | `4b23e03` | 18/12/2026 02:23 | Fusión Kalman con evaluación de calidad, medición de tramos, confianza |
| v0.8.0 | `b6ddac1` | 18/12/2026 02:50 | Puntos conocidos tocables, calibración por tramos opcional y borrable |

## 5.3 Hallazgos que originan los requisitos

| Hallazgo | Evidencia | Consecuencia |
|---|---|---|
| La señal arrastraba la posición sobre las casas | Campo, v0.1.0: caminando por la calle, el mapa mostraba la posición sobre las construcciones | Punto de partida conocido y PDR como fuente principal (OBJ1), correcciones manuales (RF20), correlación de errores (D07) |
| Las capas GeoJSON nunca se dibujaron en v0.1 a v0.4.0 | "Al dibujar las zonas no aparece nada, pero sí cuenta los puntos". Error `Worker failed to load` | D03 |
| Cada paso se cuenta hacia donde apunta el teléfono | Pregunta del responsable: caminar de lado avanza hacia el frente | D17, aviso en la interfaz |
| `setPadding` detenía las animaciones de cámara | *Mi ubicación* no movía el mapa. El seguimiento iba a saltos | D16 |
| Importaciones circulares entre componentes | Error en desarrollo: `MapView` no exporta `MAP_ID` | `mapId.ts` y `Wordmark.tsx` propios |
| El navegador de PC implementa `requestPermission` de sensores | Rechazo en el navegador automatizado sin permisos | Se mantiene la petición desde un toque (RF02) |
| La propuesta exige separar error de distancia y de rumbo | Propuesta, sección 6.2 | Medición vectorial de tramos (RF21) |
| ±1 m no es alcanzable con la señal del teléfono ni con anclajes marcados sobre OSM | SDD 2.6 | Pendientes 3 y 4 |
| El anillo de la señal tapaba el punto conocido justo cuando el usuario está sobre él | Prueba en navegador de la calibración | D24 |
| La navegación se usará en el mapa de Rosetta para que el operador verifique cuadrante por cuadrante | Responsable del proyecto, capturas del mapa de Rosetta (ortomosaico, GCP, cuadrantes) | La app privada de Rosetta usará este repositorio. Los GCP y esquinas de cuadrante son candidatos a puntos conocidos con coordenadas medidas (pendiente 3) |

## 5.4 Estado al 17/12/2026

| Componente | Estado | Evidencia |
|---|---|---|
| Navegación PDR desde punto conocido y correcciones | Implementado, probado en campo | CP19 |
| Zonas y aviso | Implementado, probado en campo | CP15, CP19 |
| Fotos | Implementado, cámara real sin probar | CP16 |
| Tema de Rosetta y centrado al abrir | Implementado | CP17, CP18 |
| Fusión v0.7.0 y medición de tramos | Implementado, pendiente de campo | CP03 a CP14 |
| Puntos conocidos y calibración por tramos | Implementado, pendiente de campo | CP21 a CP25 |
| Documentación | Versión 1.1 | Esta carpeta |
| Precisión de ±1 m | No alcanzada | SDD 2.6 |

## 5.5 Pendientes abiertos

| N.º | Pendiente | Motivo |
|---|---|---|
| 1 | Prueba de campo de v0.7.0 frente a v0.6.1 en la misma ruta | CP11. Decidir el motor |
| 2 | Ofrecer el modo barrera (v0.6.1) como alternativa en el interruptor si en campo funciona mejor | D06 |
| 3 | Cargar puntos conocidos con coordenadas medidas (GCP y esquinas de cuadrante de Rosetta) en lugar de definirlos con la mira sobre OSM. La selección tocando el punto ya existe (v0.8.0) | Requisito para ±1 m (SDD 2.6) |
| 4 | Soporte de receptor RTK externo: confiar en lecturas con `accuracy` menor de 1 m | Requisito para ±1 m continuo (SDD 2.6) |
| 5 | Exportar el recorrido (`segments`, `gpsLog`, rastro) como archivo | Ajustar los parámetros con datos de campo (etapa 1) |
| 6 | Ajuste continuo de la calibración con las correcciones durante la navegación | Etapa 4 (la calibración inicial ya existe) |
| 7 | Map matching con la ruta conocida y detección de desvíos | Etapa 5 |
| 8 | Deshacer una corrección mal marcada | Riesgo 3 de la propuesta |
| 9 | Recordar la longitud de paso manual en el dispositivo | Hoy vuelve a 0,70 m al abrir. La calibrada sí se guarda |
| 10 | Autoguardado del recorrido en curso | El sistema puede cerrar la app al abrir la cámara |
| 11 | Exportar e importar zonas en GeoJSON | Las zonas no pasan del PC al teléfono |
| 12 | Pedir almacenamiento persistente (`navigator.storage.persist`) | Evitar que el navegador borre fotos y recorridos |
| 13 | Compensar la inclinación del teléfono en el rumbo | D04 |
| 14 | Mapa base del ortomosaico de Rosetta en invernaderos | OSM no tiene camas ni naves |
| 15 | Implementación de `DataService` contra el backend de Rosetta | RNF03 |

## 5.6 Reglas de trabajo

1. Cada lanzamiento sube la versión visible (`src/version.ts`) y se comprueba en el teléfono con ⓘ antes de probar.
2. Los commits se hacen como Alan desde el contenedor `GIT-Container`, con el procedimiento 3.3.
3. Un cambio en el motor de posicionamiento se verifica por simulación antes de publicarlo y se compara en campo con la versión anterior.
4. Los parámetros del motor se cambian con datos de recorridos reales, no por intuición.
5. Documentación en español, formato IEEE, sin relleno.
