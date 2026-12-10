# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript + Tailwind CSS (`web/`), Hono + TypeScript + Drizzle ORM + PostgreSQL + Better Auth (`api/`), ExcelJS client-side para generación de `.xlsx`. Despliegue objetivo: AWS Amplify Gen 3 (Basic Plan).

## Users

- **Coach / Preparador físico (`coach`, rol administrador):** Crea y mantiene la biblioteca centralizada de ejercicios, arma y edita rutinas multi-día (desde el celular o el escritorio), asigna rutinas por separado a cada jugador desde su biblioteca, exporta archivos Excel (`.xlsx`) listos para compartir y puede designar a otros usuarios registrados como `coach`.
- **Deportista / Jugador (`athlete`, rol por defecto):** Se registra de forma abierta con su email y consulta desde el celular —en el gimnasio— las rutinas asignadas a su cuenta, con lectura rápida de entrada en calor, anotaciones generales, días y ejercicios, más opción de descargar su rutina en Excel.

## Product Purpose

**Rutinas Rugby Provin** es la herramienta de gestión de entrenamientos de gimnasio del **Club Atlético Provincial (CAP)**. Centraliza la biblioteca de ejercicios del staff, permite armar y asignar rutinas personalizadas en minutos sin alterar rutinas históricas, ofrece a los jugadores una vista **mobile-first** clara para entrenar con el celular en el gimnasio y genera automáticamente archivos Excel (`.xlsx`) reales y 100% editables.

## Positioning

A diferencia de planillas manuales o formularios rígidos, **Rutinas Rugby Provin** une tres capacidades en una sola herramienta con identidad del club:

1. **Velocidad tipo planilla con estructura real:** edición directa con guardado automático, drag & drop y reemplazo dinámico de ejercicios en un toque conservando series, repeticiones, descansos y cargas.
2. **Búsqueda instantánea sin fricción:** todos los selectores desplegables (ejercicios, grupos musculares, categorías y jugadores) funcionan como **combobox buscables por texto**.
3. **Inmutabilidad histórica + doble salida:** editar un ejercicio en la biblioteca nunca altera rutinas anteriores; cada rutina vive lista para el celular del jugador y para exportarse a `.xlsx` editable sin retoques manuales.

## Operating Context

- **Enfoque mobile-first en toda la aplicación:** tanto el portal del deportista como las pantallas del coach se diseñan primero para celular (uso real en gimnasio y cancha, objetivos táctiles grandes, cero sobrecarga) y escalan progresivamente a escritorio para edición rápida en tabla.
- **Idioma:** Español.
- **Uso:** No comercial (gestión interna de entrenamientos del club).
- **Registro y permisos:** Registro abierto con email (rol `athlete` por defecto). El primer usuario/admin actúa como `coach`, y cualquier `coach` puede asignar rutinas individuales a jugadores y promover a otros usuarios al rol `coach`.
- **Patrones UX adoptados de plataformas de entrenamiento (TeamBuildr, TrueCoach, TrainHeroic):**
  - **Grilla híbrida en escritorio / tarjetas editables en móvil:** navegación ágil por teclado (`Tab`/`Enter`) en escritorio y bloques limpios de una columna en celular.
  - **Combobox buscable en todos los desplegables:** filtrar escribiendo al instante en lugar de scrollear listas largas.
  - **Reemplazo contextual en el lugar:** tocar el nombre de un ejercicio abre el combobox buscable y lo sustituye manteniendo los parámetros ya cargados.
  - **Sesión activa enfocada para el deportista:** al abrir la app en el gimnasio, el jugador ve directamente su rutina y pestañas por día sin ruido administrativo, con tipografía legible y cifras tabulares para series, repeticiones, descanso y peso.
  - **Actualización optimista con autoguardado visible:** los cambios se guardan sin botones de confirmación redundantes y muestran estado claro (`Guardando...` / `Guardado` / `Error`).

## Capabilities and Constraints

- **Módulo 1 — Biblioteca de ejercicios:** Alta, baja y edición con campos: nombre (único sin distinguir mayúsculas/minúsculas), grupo muscular principal y secundario, categoría, equipamiento, descripción/instrucciones, observaciones y URL de imagen/video para futuras versiones. Grupos musculares base: Pecho, Espalda, Hombros, Bíceps, Tríceps, Cuádriceps, Isquiotibiales, Glúteos, Gemelos, Abdominales, Zona media, Cuerpo completo. Búsqueda por texto, filtros por combobox y orden alfabético.
- **Módulo 2 — Creador de rutinas:** Nombre, deportista/usuario asignado (combobox buscable), objetivo, fecha, observaciones generales, cantidad ilimitada de días con nombre personalizado, duplicación de días y rutinas completas, plantillas reutilizables y autoguardado.
- **Módulo 3 — Editor de sesiones:** Columnas `Ejercicio | Objetivo | Series | Repeticiones | Descanso | Peso | Observaciones` más indicaciones especiales; combobox buscable para agregar y reemplazar ejercicios sin perder parámetros; drag & drop para reordenar días y ejercicios; edición inline con autoguardado.
- **Entrada en calor y anotaciones generales:** Dos bloques multilínea editables al inicio de cada rutina, visibles en la vista móvil y exportados automáticamente al Excel.
- **Módulo 4 — Exportación automática a Excel:** Botón `"EXPORTAR A EXCEL"` que genera un archivo `.xlsx` real y completamente editable (celdas reales, ajuste de texto, alturas calculadas, bordes y configuración lista para imprimir).
- **Restricciones del MVP:** Sin botones decorativos ni funciones simuladas. Funciones futuras (seguimiento histórico de cargas, videos embebidos, estadísticas, PDF, app nativa) quedan fuera del MVP pero contempladas en el modelo de datos.
- **Identidad del Excel exportado (`.xlsx`):** Por ahora mantiene la paleta azul profesional del documento original (azul oscuro para encabezados principales, azul intermedio para títulos de días, celeste/gris claro para separadores y blanco para celdas de contenido).

## Brand Commitments

- **Institución y nombre:** **Rutinas Rugby Provin** — **Club Atlético Provincial (CAP)**.
- **Identidad visual vinculante (referencia oficial del club):**
  - **Rojo institucional CAP:** `#DA251D` (escudo) / rojo vibrante en barra institucional superior con tipografía blanca en mayúsculas bold (`CLUB ATLÉTICO PROVINCIAL`).
  - **Blanco puro (`#FFFFFF`)** como superficie principal limpia y barra de navegación secundaria.
  - **Negro / carbón (`#111111`)** para texto principal e ítems de navegación de alto contraste.
- **Escudo oficial:** Vectorizado en SVG listo para usar en `assets/cap-logo.svg`.

## Evidence on Hand

- `assets/cap-logo.svg` — Escudo oficial del Club Atlético Provincial vectorizado a SVG a partir del PNG provisto.
- Referencia visual provista del encabezado oficial del sitio del Club Atlético Provincial (barra superior roja + sub-barra blanca + escudo circular).
- Especificación funcional completa del proyecto provista por el usuario.
- No existen fotografías reales del gimnasio ni testimonios en el repositorio; futuras vistas no deben inventarlos.

## Product Principles

1. **Mobile-first sin sacrificar potencia en escritorio:** Todo funciona cómodo con una mano en el celular; en pantalla grande se despliega la densidad de tabla que acelera el trabajo del coach.
2. **Cero fricción en selección (combobox siempre):** Ningún desplegable obliga a scrollear a ciegas; buscar escribiendo es el comportamiento base.
3. **Historial protegido por diseño:** La biblioteca alimenta rutinas, pero cada sesión guarda su snapshot para que editar la biblioteca nunca altere rutinas ya entregadas.
4. **Identidad auténtica del club:** La interfaz se siente propia del Club Atlético Provincial (rojo CAP, blanco limpio, negro sobrio y escudo oficial), sin recargar ni perder legibilidad operativa.
5. **Funcionalidad real y entregable terminado:** Sin controles decorativos; cada cambio persiste en PostgreSQL y el `.xlsx` sale listo para entregar o imprimir.

## Accessibility & Inclusion

- Contraste mínimo WCAG AA (`>= 4.5:1`) en todo texto operativo (rojo CAP reservado para encabezados, acentos y botones con texto blanco verificado; cuerpo sobre blanco con tinta oscura).
- Objetivos táctiles mínimos de `44×44 px` en controles móviles para uso cómodo durante el entrenamiento.
- Todos los comboboxes operables con teclado (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) y lectura clara para lectores de pantalla.
