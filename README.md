# Caja Clara

App para tenderos (Expo SDK 58 + React Native + Expo Router): facturas, productos, proveedores e inventario.

- **Correo y contraseña** → Supabase Auth (JWT de Supabase)
- **Continuar con Google** → Clerk (JWT de sesión de Clerk)
- **Datos** → Supabase Postgres. Las políticas RLS usan el `sub` del JWT, sea de Supabase o de Clerk, así que cada tendero solo ve lo suyo.

> Una persona que se registra con correo y luego entra con Google (mismo email) queda como **dos cuentas distintas**, porque son dos sistemas de identidad.

## Probarla ya (modo demo)

Sin claves, la app arranca en **modo demo**: cualquier correo/contraseña sirve y los datos se guardan en el dispositivo.

```bash
npm install
npx expo start          # pulsa w (web), a (Android) o i (iOS) / escanea el QR con Expo Go
```

## Conectar Supabase y Clerk

1. Copia `.env.example` a `.env.local` y llena las claves.
2. **Supabase**
   - En *SQL Editor*, ejecuta todo [`supabase/schema.sql`](supabase/schema.sql) (tablas, RLS y las funciones `create_invoice` / `void_invoice`).
   - *Authentication → Sign In / Providers → Email*: decide si exiges confirmar el correo (la app muestra "Revisa tu correo" cuando hace falta).
3. **Clerk (Google)**
   - En Clerk: *Configure → SSO connections* → activa **Google**.
   - En Clerk: abre <https://dashboard.clerk.com/setup/supabase> y activa la integración con Supabase (añade el claim `role: authenticated` al token).
   - En Supabase: *Authentication → Sign In / Providers → Third-Party Auth* → **Add provider → Clerk** con el dominio de tu instancia de Clerk.
   - En Clerk: *Native applications* → añade la redirección `cajaclara://sso-callback` (y para web `http://localhost:8081/sso-callback`).
4. Reinicia con `npx expo start --clear`.

## Estructura

```
src/app/                 rutas (Expo Router)
  (auth)/                login (index) y registro
  bienvenida.tsx         configuración de la tienda tras crear la cuenta
  (app)/(tabs)/          Inicio, Facturas, Productos, Proveedores, Cuenta
  (app)/factura/         nueva y detalle (compartir / anular)
  (app)/producto/[id]    crear/editar (id = "nuevo" para crear)
  (app)/proveedor/[id]
src/lib/auth/            AuthProvider (Supabase + Clerk + demo)
src/lib/data/            repositorios Supabase y demo con la misma interfaz
supabase/schema.sql      esquema, RLS y funciones
```

## Notas

- Los precios se guardan **con IVA incluido** (0 %, 5 % o 19 %). La factura separa la base y el IVA.
- Numerar la factura, calcular totales y descontar stock pasa en una sola transacción SQL. Anular devuelve el stock.
- Google con Clerk usa el navegador del sistema (`useSSO`), así que funciona en Expo Go. Para el botón nativo de Google haría falta un development build.
- `npx tsc --noEmit` y `npx expo lint` deben pasar antes de subir cambios.
