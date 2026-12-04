# Órbita — Gestión de estrategias

El dashboard actual muestra el flujograma a la izquierda y el cronograma a la derecha, en columnas de igual ancho. La tarjeta de cronograma integra las pestañas Cronograma y Entregables; el acceso Entregables del menú abre esa misma pestaña. El equipo mantiene su tarjeta. Documentación y Registros están agrupados como dos pestañas en una única tarjeta de Documentación del proyecto; ambos accesos del menú abren su pestaña correspondiente. Se retiraron las tarjetas superiores de indicadores y la tarjeta de visión compartida.

## Flujo Studio integrado

### Edición del cronograma estratégico

**Elemento superior** permite anidar fases, subfases y actividades con subtareas en varios niveles. El botón **＋** de una fila abre el formulario con ese superior preseleccionado. Hitos, decisiones y controles son elementos finales y no admiten hijos. Se excluyen el propio elemento y sus descendientes del selector; también se validan ciclos y cambios de área incompatibles. Los resúmenes calculan fechas y avance sobre las hojas para no contar dos veces el trabajo. Se mantiene la compatibilidad con las antiguas relaciones `phaseId`; las nuevas ediciones utilizan `parentId`. Pruebas: `node tests/schedule-nesting.cjs`.

Todos los selectores de fecha muestran y aceptan **dd/mm/aaaa**, con calendario en español y semana de lunes a domingo. El componente compartido de `src/ui/date-fields.js` conserva internamente los valores ISO para el cronograma, Documentación y Registros. Valida días existentes, años bisiestos y límites; sincroniza valores al abrir o reiniciar formularios. `date-format.js` separa las conversiones y `date-calendar.js` la selección de días. Prueba: `node tests/date-format.test.mjs`.

La numeración del cronograma es jerárquica: los elementos sin superior reciben códigos de primer nivel (`1`, `2`, `3`); cada nivel se muestra debajo de su superior con códigos como `2.1`, `2.1.1` o `2.1.1.1`. Se ordenan por fecha dentro de su nivel y se conserva el orden previo si coinciden. Los códigos se calculan sobre el plan completo antes de filtrar por área, por lo que un filtro no los renumera. Cambiar la fase o el orden temporal recalcula los códigos; los identificadores internos y las dependencias permanecen intactos. El CSV incluye los códigos y sigue el mismo orden. La regla está en `src/schedule/hierarchy.js`; comprobación: `node tests/schedule-hierarchy.cjs`.

**Añadir elemento** permite crear actividades, hitos, decisiones, controles y fases. Las actividades tienen duración; hitos, decisiones y controles se representan en una fecha puntual. Las fases y las actividades con subtareas resumen las fechas y el avance de todas sus hojas, que deben pertenecer a la misma área. Las actividades anteriores conservan sus fechas y se interpretan como actividades aunque no tengan un tipo guardado.

Activa **Editar cronograma** para abrir el panel con doble clic o el botón de lápiz de cada fila. Arrastra barras y marcadores para cambiar sus fechas; el asa del extremo derecho de una actividad cambia su duración. Arrastrar un resumen desplaza todas sus subtareas, incluidas las de niveles inferiores. **Deshacer ajuste** revierte el último arrastre si el plan no ha cambiado después. Eliminar un elemento conserva sus hijos y los sube un nivel, y retira sus dependencias; **Deshacer eliminación** permite recuperarlo mientras no haya otros cambios.

El panel permite configurar responsable, estado, prioridad, elemento superior, entregable y predecesoras. Las conexiones representan dependencias explícitas de fin a inicio; las decisiones permiten indicar una condición textual en cada conexión saliente. Se rechazan ciclos, dependencias incompatibles y fechas fuera del plan. No hay ejecución automática de ramas ni reprogramación en cascada: se avisa para que ajustes las fechas. El diagrama de Flujo Studio sigue siendo independiente del calendario.

Los elementos se guardan en `orbita-tasks-v1` y la exportación CSV incluye tipos, fechas, fases y dependencias. `src/schedule/elements.js` concentra reglas y compatibilidad; `figures.js`, las figuras y conexiones; `editor.js`, el formulario; `interactions.js`, el arrastre y su reversión; `elements.css`, la presentación. Verificación: `node tests/schedule-elements.cjs` y `node test-project.cjs`.

El espacio de edición incluye biblioteca por categorías plegables, estilos rápidos, minimapa y paneles que puedes ocultar. La barra Organizar permite alinear, distribuir e igualar tamaños. También puedes agrupar/desagrupar figuras y cambiar su orden visual. Copiar y pegar funcionan dentro del editor con Ctrl+C / Ctrl+V; Ctrl+G agrupa y Ctrl+Mayús+G desagrupa. Las flechas del teclado mueven la selección un píxel, o diez con Mayús. La cuadrícula y el ajuste se pueden desactivar.

Los grupos se conservan en JSON. `arrangement.js` contiene las operaciones de alineación y copia; `editor/commands.js` gestiona acciones e historial; `editor/workspace.js` la barra y el navegador; `editor/editor.css` centraliza los estilos. Verificación: `node tests/editor-arrangement.test.mjs`.

El botón **Editar en Flujo Studio** abre el editor original en una ventana del dashboard. Permite crear y mover figuras, conectar desde los bordes o con el modo Conectar, editar texto con doble clic, cambiar tamaños, seleccionar varias figuras, alinear, deshacer/rehacer, validar decisiones e importar/exportar JSON o SVG. La vista de consulta del dashboard es estática y no selecciona actividades.

La implementación está en `src/flow-studio/`: `editor/` conserva el editor reutilizado; `model.js` valida el modelo y define la plantilla y las rutas; `preview.js` dibuja la vista de consulta; `integration.js` comunica ambos documentos mediante mensajes con comprobación de origen y ventana emisora. `editor/bridge.js` mantiene las rutas compartidas y notifica cambios. Los atajos del editor quedan aislados dentro de su documento.

Se propone una plantilla con las actividades de las tres áreas y validaciones ilustrativas Sí/No. El diagrama se guarda automáticamente en la clave local `orbita-flow-studio-v1`, separada del editor anterior y de las actividades del cronograma. Su edición no reprograma actividades ni modifica entregables. Puedes importar un JSON del Flujo Studio anterior desde **Abrir**. Para comprobar modelos y conexiones: `node tests/flow-studio.test.mjs`.

### Conectores, carriles y biblioteca ampliada

Las conexiones nuevas y los extremos que se arrastran encajan únicamente en los doce puntos visibles: tres por lado (25 %, 50 % y 75 %). La previsualización de llegada y la conexión final usan el mismo punto más cercano. Esto se aplica también al modo Conectar por clics. El inspector limita la posición a esos tres puntos. Los anclajes se conservan al mover o redimensionar figuras; los diagramas anteriores mantienen sus anclajes guardados hasta editar el extremo.

El texto de las conexiones se puede arrastrar libremente, situar por porcentaje de recorrido y desplazar en X/Y. **Centrar texto** restablece su posición sin borrar la ruta. La posición sobre las curvas se calcula sobre su geometría. Los cruces entre segmentos rectos muestran un puente en una de las flechas; los extremos compartidos no generan puentes. Esto se conserva en la vista del dashboard y SVG. Los cruces con curvas no generan puentes.

`curves.js` calcula curvas y muestras para etiquetas; `crossings.js` dibuja puentes sin modificar el modelo. Pruebas de anclajes, persistencia, validación, etiquetas y cruces: `node tests/connector-interaction.test.mjs`.

Las conexiones ortogonales se editan por tramos: cada segmento tiene un control central y se mueve perpendicularmente, conservando sus extremos. Arrastrar el primer o último tramo mantiene la conexión con la figura. Mayús + arrastrar, doble clic en un control o **Añadir desvío** crea lados adicionales de forma intencional. Mover de nuevo ese tramo no acumula codos. Las líneas libres y curvas mantienen sus controles de puntos. `segments.js` contiene la transformación pura; `waypoints.js` simplifica redundancias. Pruebas: `node tests/segments.test.mjs` y `node tests/waypoints.test.mjs`.

- Las flechas admiten ángulos rectos, líneas libres y curvas. Al seleccionar una conexión aparecen puntos morados para modificar su recorrido y extremos blancos para reconectar. El inspector permite añadir/quitar puntos, ajustar coordenadas X/Y, elegir puertos de entrada/salida, mover etiquetas, cambiar color, grosor, trazo y puntas. Restablecer recorrido recupera la ruta automática.
- La biblioteca tiene 17 elementos, incluidos subprocesos, preparación, operación manual, espera, entrada/salida, conectores, anotaciones, varios documentos, carriles horizontales/verticales y secciones. Se pueden buscar figuras y cambiar el tipo desde el inspector.
- Los carriles y secciones se dibujan detrás de las conexiones y las actividades. Al mover un carril se desplazan sus actividades y los puntos manuales de las conexiones internas. Separar por áreas crea carriles para las actividades reconocidas de Calidad, Digital y Marketing. Eliminar un contenedor conserva sus actividades; las figuras se pueden editar y redimensionar por separado.
- El selector de elementos del inspector permite localizar conexiones y figuras con precisión incluso con poco zoom. Los modelos anteriores siguen siendo compatibles. JSON conserva los estilos, puntos y contenedores; SVG exporta el diagrama sin tiradores, incluyendo rutas que salgan del área ocupada por las figuras.

`shapes.js` centraliza las figuras y `routing.js` los puertos, rutas y límites del diagrama, compartidos por editor, vista de consulta y exportación. Las extensiones del editor están separadas en `palette.js`, `connectors.js`, `containers.js` y `advanced.js`. La descarga se realiza desde el dashboard tras verificar el origen y la ventana emisora del editor.

Documentación y Registros permiten adjuntar archivos de hasta 25 MB o enlaces HTTP/HTTPS, con título, descripción, área y fecha. Incluyen búsqueda, filtros, descarga y retirada con opción de deshacer. Los archivos se almacenan en IndexedDB de este navegador, separados de los datos del cronograma. No se sincronizan con otros equipos ni se suben a GitHub; al borrar el almacenamiento del navegador se pierden las copias locales. Los enlaces abren la fuente original y mantienen sus permisos de acceso. Para verificar la validación de enlaces: `node tests/resources-store.test.mjs`.

Dashboard local con cronograma, entregables, procesos y organigrama. Datos de ejemplo inspirados en el esquema proporcionado.

Ejecutar `npm start` y abrir http://localhost:5000. Requiere Node.js; no necesita instalar dependencias.

Permite filtrar áreas, crear actividades, consultar detalles, actualizar estados y exportar CSV. Los cambios se conservan en localStorage del navegador. El cronograma usa diciembre 2025 a julio 2026 como período ilustrativo. No incluye backend de datos ni sincronización entre usuarios.

Diseño actualizado a partir de la referencia visual de Mooncamp: indicadores con gráficos, resultados por área y barras de avance de entregables. Es una aplicación independiente, sin conexión con Mooncamp.

El avance asigna 0% a pendientes, 50% a actividades en curso y 100% a completadas, con el mismo peso por actividad. El gráfico distribuye el estado actual según el mes de inicio y lo compara con la finalización planificada; no representa un historial de mediciones. Los indicadores se recalculan al filtrar o cambiar estados.

El backlog permite alternar lista/tablero, buscar entregables o responsables, ordenar por prioridad/inicio/nombre y actualizar estados mediante selector o arrastre entre columnas. La prioridad se edita desde el detalle de cada actividad. Los entregables existentes reciben una prioridad inicial de ejemplo sin eliminar sus datos.

El flujograma muestra las secuencias por área, inicio/fin y validaciones de ejemplo con retornos a la última actividad. Esas decisiones son propuestas ilustrativas, no reglas confirmadas del proceso. La vista ampliada adapta el diagrama al ancho disponible. Las actividades del diagrama abren el mismo detalle que el backlog y el cronograma.

El cronograma tipo Project muestra una fila por actividad, tabla fija de nombre/duración/inicio, barras con avance y conectores de secuencia propuesta. Sus escalas mensual, semanal y diaria usan días calendario reales; Ajustar permite ver el período completo. El período ilustrativo abarca del 1 de diciembre de 2025 al 31 de julio de 2026, con 243 días. Los meses fraccionarios se convierten en días del mes correspondiente, redondeando al día más cercano. Las fechas exactas pueden editarse desde el detalle; el fin mostrado está incluido en la duración. No implementa un motor de reprogramación automática ni calendario de días laborables.

El flujograma incluye ajuste automático al contenedor y controles de zoom. Para verificar fechas, conversiones y proporcionalidad de barras en las cuatro escalas: `node test-project.cjs`.
