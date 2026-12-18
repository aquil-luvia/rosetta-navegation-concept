# 4. Plan y casos de prueba

Norma de referencia: IEEE 829. Versión 1.0, 17/12/2026.

## Índice

1. [Alcance y entorno](#41-alcance-y-entorno)
2. [Estrategia](#42-estrategia)
3. [Casos de prueba](#43-casos-de-prueba)
4. [Criterios de aprobación](#44-criterios-de-aprobación)
5. [Resultados](#45-resultados)

## 4.1 Alcance y entorno

| Elemento | Valor |
|---|---|
| Elementos bajo prueba | Motor de posicionamiento (`src/nav/`), flujos de la interfaz, PWA publicada |
| Simulación | Scripts de TypeScript ejecutados con `tsx` sobre las funciones de `src/nav/`, fuera del repositorio |
| Navegador | Microsoft Edge controlado con `playwright-core`, en modo teléfono (pantalla táctil, 400 × 820), con ubicación simulada y eventos de movimiento y orientación sintéticos. Scripts fuera del repositorio |
| Campo | Teléfono del responsable del proyecto con la versión publicada en GitHub Pages |

El repositorio no incluye pruebas automatizadas. Los casos de simulación y navegador se ejecutaron durante el desarrollo y sus resultados se registran en la sección 4.5.

## 4.2 Estrategia

| Tipo | Descripción |
|---|---|
| Simulación | Recorridos sintéticos con errores conocidos (longitud de paso, sesgo de brújula, sesgo y ruido de la señal, saltos). Se compara el error final de PDR solo con el de la fusión. Generador pseudoaleatorio con semilla fija |
| Navegador | Flujos completos de la interfaz con capturas de pantalla: zonas, fotos, centrado, tema, correcciones |
| Campo | Recorridos reales con puntos conocidos según el procedimiento 3.5 |

## 4.3 Casos de prueba

### 4.3.1 Plataforma

| ID | Prueba | Requisito | Tipo | Resultado esperado |
|---|---|---|---|---|
| CP01 | Abrir en PC | RF01 | Navegador | Panel de solo-teléfono. Sin datos de movimiento en 3 s, navegación desactivada |
| CP02 | Versión en ⓘ tras publicar | RF05 | Campo | Coincide con `APP_VERSION` |

### 4.3.2 Fusión y evaluación de la señal

Escenarios de simulación de unos 200 m al norte salvo indicación.

| ID | Prueba | Requisito | Tipo | Resultado esperado |
|---|---|---|---|---|
| CP03 | Campo abierto: paso real 0,75 m, configurado 0,70 m, brújula +3°, señal sin sesgo (precisión 5 m) | RF12 | Simulación | Error de la fusión claramente menor que el de PDR solo |
| CP04 | Calle con edificios: mismos errores de pasos, señal sesgada 8 m al este (precisión 6 m) | RF12 | Simulación | Fusión mejor que PDR solo |
| CP05 | Salto falso de 80 m a los 30 s | RF13 | Simulación | Un rechazo `salto`. La siguiente lectura buena se usa |
| CP06 | Quieto 60 s con la señal deambulando (sesgo 10 m) | RF13 | Simulación | Todas las lecturas `quieto`. La posición no se mueve |
| CP07 | Señal con precisión 40 m | RF13 | Simulación | Todas las lecturas `precision` |
| CP08 | Brújula desviada 20°, señal buena | RF12 | Simulación | La señal recupera la mayor parte del error |
| CP09 | Recorrido en L (norte y luego este) | RF12 | Simulación | Fusión mejor que PDR solo |
| CP10 | HUD durante la navegación | RF17 | Navegador | Confianza, margen, pasos, lecturas y fotos visibles |
| CP11 | Recorrido real con la combinación encendida y apagada | RF12, RF14 | Campo | Comparar la desviación de cada tramo |

### 4.3.3 Anclajes y tramos

| ID | Prueba | Requisito | Tipo | Resultado esperado |
|---|---|---|---|---|
| CP12 | 134 pasos al norte: real 0,75 m, configurado 0,70 m, brújula +3° | RF21 | Simulación | Distancia −6,7 %, rumbo +3,0°, calibra |
| CP13 | Corrección a 113 m tras 1 m caminado | RF22 | Navegador | Tramo anómalo con aviso, no calibra |
| CP14 | Tramo de menos de 15 m | RF22 | Simulación | Sin errores de distancia ni rumbo, no calibra |

### 4.3.4 Zonas, fotos e interfaz

| ID | Prueba | Requisito | Tipo | Resultado esperado |
|---|---|---|---|---|
| CP15 | Dibujar 4 vértices, nombrar y guardar | RF30 | Navegador | Polígono visible al dibujar, guardado con nombre en `localStorage` |
| CP16 | Tomar foto (imagen de prueba en lugar de la cámara) y abrirla | RF32, RF33 | Navegador | Pin en el mapa, contador de fotos, visor con hora, posición y rumbo |
| CP17 | Abrir con ubicación simulada, arrastrar el mapa y pulsar *Mi ubicación* | RF04 | Navegador | Centrado en la ubicación a zoom 17 al abrir y tras el botón |
| CP18 | Revisión visual del tema en las cinco fases | RF40 a RF42 | Navegador | Paleta, relieve, tipografía y textos de Rosetta. Diálogo de información por encima del panel |
| CP19 | Navegar, corregir en puntos conocidos y ver el rastro | RF10, RF20 | Campo | La corrección lleva la posición al punto y endereza el tramo |
| CP20 | Recorrido con anclajes de coordenadas conocidas medidas con referencia externa | RNF05 | Campo | Error en cada anclaje ≤ 1 m |

## 4.4 Criterios de aprobación

1. Simulación: la fusión mejora a PDR solo en CP03, CP04, CP08 y CP09, y CP05 a CP07 y CP12 dan el resultado esperado.
2. Navegador: sin errores de página en ningún flujo.
3. Campo: la versión no empeora a la anterior en la misma ruta (CP11).

## 4.5 Resultados

| Fecha | Versión | Casos | Resultado |
|---|---|---|---|
| 17/12/2026 | v0.3.0 | CP19 | Campo: la corrección funciona bien |
| 17/12/2026 | v0.4.1 | CP15 | Navegador, local y publicada: aprobado. Antes fallaba en el teléfono: las capas no se dibujaban (D03) |
| 17/12/2026 | v0.4.1 | CP19 | Campo: rastro, correcciones y zonas, aprobado |
| 17/12/2026 | v0.5.0 | CP16 | Navegador: aprobado. Cámara real sin probar |
| 17/12/2026 | v0.6.0 | CP18 | Navegador: aprobado tras corregir el diálogo de información, que quedaba debajo del panel |
| 17/12/2026 | v0.6.1 | CP17 | Navegador: aprobado tras corregir D16 |
| 17/12/2026 | v0.6.1 | CP19 | Campo: el motor de barrera funcionaba bien |
| 17/12/2026 | v0.7.0 | CP03 a CP09, CP12, CP14 | Simulación: aprobado. Tabla de abajo |
| 17/12/2026 | v0.7.0 | CP10, CP13 | Navegador: aprobado |
| | v0.7.0 | CP11, CP20 | Pendiente |

Simulación v0.7.0, error final de posición:

| Caso | Recorrido real | PDR solo | Fusión | Lecturas |
|---|---|---|---|---|
| CP03 Campo abierto | 211 m | 18,3 m | 5,1 m | 70 usadas, 70 por frecuencia |
| CP04 Calle con edificios | 211 m | 18,3 m | 11,4 m | 70 usadas, 70 por frecuencia |
| CP05 Salto de 80 m | 85 m | 0,3 m | 0,4 m | 1 `salto` |
| CP06 Quieto | 0 m | 0 m | 0 m | 60 `quieto` |
| CP07 Señal de 40 m | 85 m | 0,3 m | 0,3 m | 60 `precision` |
| CP08 Brújula +20° | 197 m | 69,1 m | 14,8 m | 70 usadas |
| CP09 Recorrido en L | 107 m | 9,3 m | 5,0 m | 50 usadas |

En CP04 la fusión mejora a PDR solo pero queda por encima del sesgo de la señal (8 m): el filtro no puede distinguir qué fuente está sesgada. Los anclajes son la única referencia que lo resuelve.
