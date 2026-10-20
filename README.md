# WeldTech

Plataforma web para consultar catálogos técnicos, referencias normativas y recomendaciones de soldadura respaldadas por fuentes.

## Abrir en Visual Studio Code

1. Abre esta carpeta en VS Code.
2. En PowerShell, usa `npm.cmd install` y luego `npm.cmd run dev`. El sufijo `.cmd` evita el bloqueo de `npm.ps1` sin cambiar la política de ejecución del sistema.
3. Abre la dirección local que indique Vite.

También puedes ejecutar `INICIAR WELDTECH.bat` desde el Explorador de archivos para instalar dependencias e iniciar la página.

## Funciones

- Navegación: Inicio, Parámetros y Normas.
- Navegación por Inicio, Parámetros y Normas, más el acceso separado a Admin.
- Filtros conectados a los catálogos de Supabase.
- Búsqueda de recomendaciones verificadas por proceso, material, espesor, junta, posición y consumible.
- Panel Admin con inicio de sesión, alta de borradores con fuente, publicación confirmada, consulta y eliminación de recomendaciones.
- Biblioteca de normas con enlaces a publicaciones oficiales AWS.
- Asistente informativo WeldBot y estilos adaptables a escritorio y móvil.

La base actualmente no contiene recomendaciones de soldadura verificadas. Por eso WeldTech no muestra amperajes ni voltajes estimados. El panel permite cargar una ficha y preparar el borrador; una persona calificada debe revisar la fuente y confirmar su publicación antes de que aparezca al público. El sistema no sustituye un WPS aprobado ni el criterio profesional.

## Supabase

El proyecto WeldTech ya está creado en Supabase y ambas migraciones están aplicadas. El esquema está en `supabase/migrations/`; la guía de conexión, administración y despliegue está en `supabase/SETUP.md`. La URL y la clave publicable están en `.env.local`, ignorado por Git. No uses una clave `service_role` en el frontend.

La interfaz usa `@supabase/supabase-js` con la clave publicable y RLS. El acceso Admin exige que Supabase Auth entregue el claim confiable `app_metadata.role = admin`. Vercel aún debe vincularse a una cuenta/repositorio y recibir las dos variables de entorno.
