# Publicar Atelier

Guía para poner la tienda en internet con Vercel + Supabase. Tiempo estimado: 30–40 minutos.

## 1. Antes de publicar (Supabase)
En Supabase > SQL Editor ejecuta, en este orden, lo que aún no hayas corrido:
1. `supabase/migrations/0002_looks.sql`
2. `supabase/migrations/0004_destacadas.sql`
3. `supabase/migrations/0005_inventario_y_pago.sql`

(0001 y 0003 ya están ejecutadas.)

Luego:
- Authentication > Users: confirma que tu usuario administrador existe y está en la tabla `admins`.
- Authentication > Providers > Email: desactiva "Allow new users to sign up" para que nadie más cree cuentas.
- Rota la clave secreta de Supabase (Project Settings > API Keys), porque se compartió en un chat.

## 2. Datos reales (en el código)
- `src/lib/marca.ts`: textos de Nosotros, contacto y **datos de pago** (`PAGO`). Al terminar pon `EJEMPLO = false`.
- Sube tus prendas reales desde `/admin` (las de ejemplo solo salen si el catálogo está vacío).

## 3. Subir el código a GitHub
La carpeta aún no es un repositorio. En PowerShell, dentro del proyecto:
```powershell
git init
git add .
git commit -m "Atelier: primera versión"
```
Crea un repositorio **privado** vacío en github.com y sigue las líneas que GitHub te muestra (`git remote add origin ...` y `git push -u origin main`).
`.env.local` no se sube (está en `.gitignore`). La carpeta `fotos-originales/` sí se sube: si no la quieres en GitHub, añade `fotos-originales/` al `.gitignore` antes del `git add`.

## 4. Vercel
1. Entra en vercel.com con tu cuenta de GitHub > Add New > Project > elige el repositorio.
2. Framework: Next.js (se detecta solo). No cambies el comando de build.
3. Environment Variables (Production):
   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | el mismo de `.env.local` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | el mismo de `.env.local` |
   | `NEXT_PUBLIC_SITE_URL` | `https://tu-dominio.com` (sin barra final) |
4. Deploy. Te da una URL tipo `atelier.vercel.app`.

## 5. Dominio propio
Vercel > Settings > Domains > añade tu dominio y copia los registros DNS que indica en tu proveedor. Después actualiza `NEXT_PUBLIC_SITE_URL` y vuelve a desplegar.

## 6. Supabase > URL permitidas
Authentication > URL Configuration:
- Site URL: `https://tu-dominio.com`
- Redirect URLs: `https://tu-dominio.com/**` y `https://*.vercel.app/**` (para las vistas previas).

## 7. Prueba final en producción
1. Abre la URL pública: showroom, runway, catálogo, tema claro/oscuro.
2. Entra en `/admin/login`, crea una prenda con unidades por talla.
3. Haz un pedido de prueba desde el celular (transferencia y contra entrega).
4. En el panel, marca el pedido como **Pagado** y comprueba que el stock bajó; luego **Cancelado** y que volvió.
5. Borra el pedido y la prenda de prueba.

## Después del lanzamiento
- Páginas legales (términos, privacidad, cambios y devoluciones).
- Imagen para compartir en redes propia (`/looks/look-1.png` es la actual).
- Avisos por correo de pedidos nuevos.

## Panel en su propio dominio (admin.tudominio.com)
El código ya está preparado (`src/proxy.ts`). No hace nada hasta que definas la variable, así que puedes seguir usando `/admin` mientras tanto.

1. Compra el dominio y, en Vercel > Settings > Domains, añade `tudominio.com` y `admin.tudominio.com`. Copia los registros DNS que Vercel indica en tu proveedor.
2. En Vercel > Environment Variables añade:
   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_ADMIN_HOST` | `admin.tudominio.com` |
   | `NEXT_PUBLIC_SITE_URL` | `https://tudominio.com` |
3. Redespliega (Deployments > Redeploy).
4. Supabase > Authentication > URL Configuration: añade `https://admin.tudominio.com/**` a Redirect URLs.

Resultado: `admin.tudominio.com` muestra el login y el panel; `tudominio.com/admin` responde 404. En tu computador (`localhost:3000/admin`) todo sigue igual.

## Entrar con Google
El código ya está listo; el botón "Continuar con Google" aparece solo cuando activas esta variable. Hasta entonces no se muestra, para que nadie vea un error.

1. **Google Cloud** (console.cloud.google.com): crea un proyecto > APIs y servicios > Pantalla de consentimiento OAuth (tipo "Externo", nombre de la app y tu correo) > Credenciales > Crear credenciales > ID de cliente de OAuth > "Aplicación web".
   - *Orígenes de JavaScript autorizados:* `https://atelier-two-murex.vercel.app` (y tu dominio cuando lo tengas) y `http://localhost:3000`.
   - *URI de redirección autorizados:* la URL de callback que Supabase te muestra en el paso 2 (tiene la forma `https://TU-PROYECTO.supabase.co/auth/v1/callback`).
   - Copia el **ID de cliente** y el **secreto de cliente**.
2. **Supabase** > Authentication > Sign In / Providers > Google: actívalo, pega el ID y el secreto, y guarda. Ahí mismo copia la "Callback URL" para el paso anterior.
3. **Supabase** > Authentication > URL Configuration: confirma que en Redirect URLs están `https://atelier-two-murex.vercel.app/**` y `http://localhost:3000/**`.
4. **Vercel** > Environment Variables: añade `NEXT_PUBLIC_GOOGLE_AUTH` = `true` y redespliega. Para probarlo en tu computador, añade la misma línea a `.env.local` y reinicia `npm run dev`.

Notas:
- El secreto de cliente de Google va solo en Supabase. **No lo pongas** en `.env.local`, en Vercel ni en el código.
- Mientras la app de Google esté en modo "Prueba", solo pueden entrar los correos que añadas como usuarios de prueba. Para abrirla a todos, publícala desde la pantalla de consentimiento.
- Ser administrador depende de la cuenta (tabla `admins`), no del método de acceso: si tu correo de admin entra con Google, Supabase lo une a tu cuenta existente.
