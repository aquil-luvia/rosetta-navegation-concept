# Rosetta Navegación: documentación técnica

Rosetta Navegación es la pieza de navegación en campo de Rosetta (Rose Operations and Spatial Environment Twin Tracking App). Es una PWA que estima la posición del usuario a pie combinando los pasos y la brújula del teléfono con la señal de ubicación, corregida con puntos conocidos que marca el propio usuario. Esta carpeta documenta sus requisitos, su diseño, cómo se publica y se prueba, y el estado del trabajo.

## Índice

| N.º | Documento | Norma de referencia | Contenido |
|:--:|---|---|---|
| 1 | [Especificación de requisitos (SRS)](01_SRS_especificacion_requisitos.md) | IEEE 29148 | Objetivos, requisitos funcionales y no funcionales, restricciones, matriz de trazabilidad |
| 2 | [Descripción de diseño (SDD)](02_SDD_descripcion_diseno.md) | IEEE 1016 | Componentes, modelo de datos, motor de posicionamiento, precisión alcanzable, decisiones |
| 3 | [Procedimiento de ejecución](03_procedimiento_ejecucion.md) | | Desarrollo, publicación de una versión, instalación en el teléfono, prueba de campo y vuelta atrás |
| 4 | [Plan y casos de prueba](04_plan_pruebas.md) | IEEE 829 | Entorno, estrategia, casos de prueba y resultados |
| 5 | [Plan de trabajo y estado](05_plan_trabajo.md) | | Etapas, historial de versiones, hallazgos, estado y pendientes |

## Convenciones

| Prefijo | Significado | Ejemplo |
|---|---|---|
| OBJ | Objetivo del proyecto | OBJ2 |
| RF | Requisito funcional | RF13 |
| RNF | Requisito no funcional | RNF05 |
| R | Restricción | R1 |
| D | Decisión de diseño | D07 |
| CP | Caso de prueba | CP12 |

Las horas del historial de versiones se expresan en UTC. Los nombres de archivos, constantes, campos y claves de almacenamiento se escriben tal como existen en el código. "Señal" es la ubicación que entrega el navegador (GPS del teléfono); "PDR" (*Pedestrian Dead Reckoning*) es la estimación por pasos y brújula.

## Estado del documento

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0 | 17/12/2026 | Versión inicial: aplicación hasta v0.7.0 (fusión pasos + señal, anclajes con medición de tramos) y análisis de la precisión de ±1 m |
| 1.1 | 17/12/2026 | v0.8.0: puntos conocidos y calibración por tramos (RF25 a RF29, SDD 2.5.7, D21 a D24, CP21 a CP26) |
