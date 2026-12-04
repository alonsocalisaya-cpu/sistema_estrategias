# Estructura inicial de Órbita

`001_cronograma_flujograma.sql` crea únicamente el esquema y tablas de proyectos, cronograma y flujogramas. Ejecútalo una sola vez en Query Tool conectado a `orbita`; la transacción comprueba el nombre de la base y revierte todo si hay un error. Revisa antes los objetos existentes para evitar conflictos.

Las fechas de elementos puntuales se guardan con inicio y fin iguales. Los resúmenes se calculan desde sus descendientes en la aplicación. Las relaciones usan claves compuestas para evitar referencias entre proyectos. El JSON del flujograma conserva el modelo completo del editor.

El portafolio abre cada proyecto con su propio cronograma y flujograma. Los elementos y sus dependencias se guardan en las tablas del cronograma y el modelo del diagrama se guarda en `flujogramas`; las operaciones de guardado se realizan en una transacción. El ejemplo anterior permanece separado en el navegador y no se migra automáticamente. No contiene credenciales ni crea usuarios.

`003_areas_proyecto.sql` agrega las áreas y sus colores por proyecto e incorpora las áreas utilizadas por actividades existentes. El valor «Sin área» está disponible sin crear un registro de área. Al cambiar el nombre o eliminar un área, sus actividades se actualizan en la misma transacción.
