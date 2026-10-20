# WeldTech · configuración de Supabase

El proyecto `bltmsoetoxtfrffsgdje` ya está creado en la organización Marce. La región es São Paulo. Las migraciones `20261020175005_initial_weldtech_schema.sql` y `20261020175255_optimize_rls_and_fk_indexes.sql` están aplicadas.

## Aplicación local

La raíz del proyecto contiene `.env.local` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. El archivo se ignora en Git. Para reconstruir el archivo en otra computadora, copia `.env.example` como `.env.local` y obtén ambos valores de **Project Settings → API**. Reinicia Vite después de modificar variables.

Estas variables se entregan al navegador y deben ser únicamente la URL y la clave publicable `sb_publishable_...`. Nunca pongas `service_role`, `sb_secret_...` ni la contraseña de la base de datos en una variable `VITE_*`.

## Dar acceso al primer administrador

1. En Supabase, abre **Authentication → Users → Add user** y crea la cuenta con el correo del administrador.
2. Abre **SQL Editor** con una cuenta propietaria y asigna el rol confiable a ese correo, sustituyéndolo por el correo real:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'admin@tu-dominio.com';
   ```

3. En WeldTech, pulsa **Admin** e inicia sesión con esa cuenta. Cierra y abre la sesión después de modificar los claims para recibir un token actualizado.

No asignes el rol con `user_metadata`: el usuario puede editar ese campo. Tampoco añadas una clave secreta al frontend. RLS permite operaciones administrativas solo si el token contiene `app_metadata.role = admin`.

## Publicar recomendaciones

Admin permite guardar los datos con estado `draft` y registrar una ficha de fabricante. El borrador no se muestra en la consulta pública. Revisa cuidadosamente la fuente, fabricante, revisión, consumible y condiciones; solo después pulsa **Publicar verificada**. Esa acción debe realizarla una persona competente. Los valores deben corresponder al producto y alcance exactos del trabajo. Una recomendación no reemplaza un WPS aprobado.

## Publicar en Vercel

Al importar el repositorio del proyecto en Vercel, define estas variables en **Project Settings → Environment Variables** para Preview y Production:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Vercel detecta Vite. El comando de compilación es `npm run build` y la carpeta de salida es `dist`. No publiques `.env.local`; solo utiliza variables de entorno del proyecto.

## Alcance y seguridad

- El público consulta catálogos activos y recomendaciones cuyo estado sea `verified`.
- Solo usuarios con sesión y el claim confiable `app_metadata.role = admin` pueden administrar filas.
- Los borradores no aparecen en resultados.
- Las tablas expuestas tienen RLS activado y los grants están limitados a los roles necesarios.
- La base tiene catálogos de SMAW y GMAW, acero ASTM A36, consumibles, posiciones y juntas. No tiene fuentes cargadas ni recomendaciones verificadas todavía; los resultados públicos permanecerán vacíos hasta registrar y validar los primeros datos.
