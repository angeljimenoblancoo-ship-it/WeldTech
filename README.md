# WeldTech

Plataforma web de consulta técnica y apoyo operativo para talleres de soldadura industrial, orientada a operarios, practicantes y supervisores que trabajan con procesos **SMAW** y **GMAW**.

Permite consultar parámetros de referencia respaldados por fuentes técnicas y fichas de fabricantes, revisar normas AWS/ASTM, identificar defectos visuales en campo y registrar la trazabilidad de trabajos del taller.

## Qué incluye

### Consulta técnica y referencia
- **Parámetros de soldadura:** búsqueda guiada por proceso (`SMAW` y `GMAW`), material base (`ASTM A36` y `ASTM A500`), espesor, tipo de junta (filete), posición (`1F`–`4F`) y consumible (`E6011`, `E7018`, `ER70S-6`), mostrando recomendaciones verificadas, matriz de referencia del proyecto o fichas de fabricante, además de medidas de seguridad por proceso.
- **Biblioteca de normas:** accesos a referencias oficiales de `AWS D1.1`, `AWS D1.3`, `ASTM A500`, `AWS A5.1` y `AWS A5.18`, junto con alcance para tubería estructural delgada.
- **Guía visual de inspección:** catálogo de bolsillo con fotografías y esquemas de defectos comunes (porosidad, socavado, falta de fusión, grieta, penetración incompleta, solapamiento, salpicadura excesiva y refuerzo excesivo), posibles causas y qué revisar.
- **Asistente informativo (WeldBot):** guía interactiva contextual sobre procesos, consumibles, filtros, seguridad y normas sin inventar amperajes.

### Taller y administración
- **Trazabilidad del taller:** registro de trabajos realizados (cliente, componente, operario, proceso, parámetros reales y resultado) con historial consultable y exportación a **Excel (`.xls`)** y **PDF (impresión)**.
- **Panel de administración:** inicio de sesión restringido para crear borradores con fuente técnica, revisar y publicar recomendaciones verificadas, consultar y eliminar registros.

## Tecnologías
- React, Vite, JavaScript y CSS responsivo
- `lucide-react` para iconografía
- Supabase (PostgreSQL, Auth y Row Level Security)

## Seguridad
- Las credenciales privadas no se almacenan en el repositorio; el frontend usa únicamente `VITE_SUPABASE_URL` y la clave publicable `VITE_SUPABASE_PUBLISHABLE_KEY` mediante variables de entorno (`.env.local` ignorado por Git).
- Todas las tablas expuestas en `supabase/migrations/` tienen **Row Level Security (RLS)** habilitado.
- El panel administrativo y el historial del taller (`weld_job_records`) requieren sesión autenticada con el claim confiable `app_metadata.role = 'admin'`.

## Autor
Angel Marcelo Jimeno Blanco  
Estudiante de Ingeniería de Sistemas, UPSJB (Chincha)

---

## Guía técnica

### Abrir en Visual Studio Code

1. Abre esta carpeta en VS Code.
2. En PowerShell, usa `npm.cmd install` y luego `npm.cmd run dev`. El sufijo `.cmd` evita el bloqueo de `npm.ps1` sin cambiar la política de ejecución del sistema.
3. Abre la dirección local que indique Vite.

También puedes ejecutar `INICIAR WELDTECH.bat` desde el Explorador de archivos para instalar dependencias e iniciar la página.

### Flujo de fuentes y publicación

- Navegación por **Inicio**, **Parámetros**, **Normas**, **Inspección** y **Taller**, más el acceso separado a **Admin**.
- Filtros conectados a los catálogos de Supabase (`weld_processes`, `weld_materials`, `weld_consumables`, `weld_positions`, `weld_joint_types`).
- El panel Admin permite cargar una ficha como borrador (`draft`) y que una persona calificada revise la fuente antes de confirmar su publicación verificada (`verified`). Las referencias cargadas desde el documento base se muestran identificadas como propuesta preliminar (`project_reference`). El sistema no sustituye un WPS aprobado ni el criterio profesional.

### Supabase y despliegue

El esquema y las migraciones están en `supabase/migrations/`; la guía completa de conexión, asignación de rol administrador y despliegue en Vercel está en `supabase/SETUP.md`. La URL y la clave publicable se configuran en `.env.local` (ignorado por Git) tomando como plantilla `.env.example`. No uses una clave `service_role` en el frontend.

La interfaz usa `@supabase/supabase-js` con la clave publicable y RLS. El acceso Admin exige que Supabase Auth entregue el claim confiable `app_metadata.role = admin`. Para publicar en Vercel, define `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en las variables de entorno del proyecto.
