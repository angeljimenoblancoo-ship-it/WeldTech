# WeldTech · configuración de Supabase

El proyecto de Supabase (por ejemplo `tu-project-id`) se configura en tu organización de Supabase. Aplica las migraciones en `supabase/migrations/` en orden cronológico.

## Aplicación local

La raíz del proyecto contiene `.env.local` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. El archivo se ignora en Git. Para reconstruir el archivo en otra computadora, copia `.env.example` como `.env.local` y obtén ambos valores de **Project Settings → API**. Reinicia Vite después de modificar variables.

Estas variables se entregan al navegador y deben ser únicamente la URL (`https://tu-project-id.supabase.co`) y la clave publicable de ejemplo (`sb_publishable_tu-clave-aqui`). Nunca pongas `service_role`, `sb_secret_...` ni la contraseña de la base de datos en una variable `VITE_*`.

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

## Fuentes y recomendaciones

Admin permite guardar los datos con estado `draft` y registrar una ficha de fabricante. El borrador no se muestra en la consulta pública. Revisa cuidadosamente la fuente, fabricante, revisión, consumible y condiciones; solo después pulsa **Publicar verificada**. Esa acción debe realizarla una persona competente. Los valores deben corresponder al producto y alcance exactos del trabajo. Una recomendación no reemplaza un WPS aprobado.

La matriz de las tablas 4–7 del documento `diseño de la pagina web.docx` está cargada con estado `project_reference`. La interfaz la identifica como una propuesta del proyecto pendiente de validación, separada de las filas `verified`. Incluye los rangos por espesor y posición para E6011, E7018 y ER70S-6 en diámetros 0.8 y 1.0 mm. La mezcla M21 80% Ar / 20% CO₂ se muestra como referencia para GMAW y debe confirmarse con la ficha exacta del alambre y el procedimiento.

## Publicar en Vercel

Al importar el repositorio del proyecto en Vercel, define estas variables en **Project Settings → Environment Variables** para Preview y Production:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Vercel detecta Vite. El comando de compilación es `npm run build` y la carpeta de salida es `dist`. No publiques `.env.local`; solo utiliza variables de entorno del proyecto.

## Alcance y seguridad

- El público consulta catálogos activos, recomendaciones `verified` y referencias `project_reference`, que la interfaz marca como preliminares.
- Solo usuarios con sesión y el claim confiable `app_metadata.role = admin` pueden administrar filas.
- Los borradores no aparecen en resultados.
- Las tablas expuestas tienen RLS activado y los grants están limitados a los roles necesarios.
- La base incluye catálogos de SMAW y GMAW, ASTM A36, consumibles, posiciones, juntas y la matriz inicial del documento del proyecto.
