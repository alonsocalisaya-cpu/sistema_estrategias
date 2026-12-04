# Acceso local a PostgreSQL

La aplicación aún no usa PostgreSQL. Estos pasos preparan una cuenta local para conectar Órbita y ejecutar migraciones posteriormente.

1. En pgAdmin, conectado al servidor local como administrador, abre **Login/Group Roles → Create → Login/Group Role**. Crea `orbita_app` con una contraseña elegida por ti. En **Privileges**, activa **Can login?**; deja desactivados superusuario, creación de roles y creación de bases. No copies la contraseña en el chat ni en el repositorio.
2. Abre Query Tool conectado a `orbita` como administrador y ejecuta:

   ```sql
   GRANT CONNECT, CREATE ON DATABASE orbita TO orbita_app;
   ```

   El permiso CREATE permite que la cuenta cree el esquema de Órbita durante las migraciones. No concede acceso a la base `fondoempleo`.
3. En PowerShell, ejecuta `& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -h 127.0.0.1 -p 5432 -U orbita_app -d orbita -W`. Introduce la contraseña cuando la solicite; no se mostrará. Al entrar, escribe `\q` para salir. Esta prueba no guarda la contraseña.

Si la conexión funciona, avisa para continuar con la configuración segura y la aplicación de migraciones. No incluyas la contraseña en el mensaje.
