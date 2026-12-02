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
   - En *SQL Editor*, ejecuta todo [`supabase/schema.sql`](supabase/schema.sql): tablas, RLS, las funciones `create_invoice` / `void_invoice`, la tabla `profiles` y el bucket `avatars` para las fotos de perfil. (En el proyecto `tienda_factus` ya está aplicado como la migración `caja_clara_schema`.)
   - *Authentication → Sign In / Providers → Email*: decide si exiges confirmar el correo (la app muestra "Revisa tu correo" cuando hace falta).
3. **Clerk (Google)**
   - En Clerk: *Configure → SSO connections* → activa **Google**.
   - En Clerk: abre <https://dashboard.clerk.com/setup/supabase> y activa la integración con Supabase (añade el claim `role: authenticated` al token).
   - En Supabase: *Authentication → Sign In / Providers → Third-Party Auth* → **Add provider → Clerk** con el dominio de tu instancia de Clerk.
   - En Clerk: *Native applications* → añade la redirección `cajaclara://sso-callback` (y para web `http://localhost:8081/sso-callback`). En Expo Go la redirección es `exp://<IP-de-tu-PC>:<puerto>/--/sso-callback`.
   - Copia la *Publishable key* de Clerk en `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
4. Reinicia con `npx expo start --clear`.

## Facturar con código de barras

- **En el celular:** en *Nueva factura* toca el botón de escanear (o el del campo *Código de barras* en un producto). La cámara lee EAN-13/8, UPC, Code 128/39 y QR, vibra al leer y puedes escanear varios productos seguidos.
- **En el computador:** el campo *Código de barras* funciona con lectores USB/Bluetooth (escriben el código y Enter) o a mano.
- Si el código no existe, la app ofrece **Crear producto** con el código ya puesto.
- Extras al facturar: cantidad editable (sirve para productos por peso), **vueltas** al pagar en efectivo y botón **Imprimir** (web, formato tirilla 80 mm).

## Apariencia y diseño

- Tema **claro, oscuro o del sistema** (botón de sol/luna y *Cuenta → Apariencia*); se recuerda en el dispositivo.
- **Web responsiva:** en computador hay barra lateral, inicio a varias columnas, listas en cuadrícula y *Nueva factura* en dos columnas.
- Animaciones con Reanimated: entradas suaves, botones que reaccionan al toque, números que cuentan y avisos animados.

## Perfil y foto

- Al entrar, la app crea o actualiza tu fila en `profiles` (nombre, correo, proveedor y la foto de Google que entrega Clerk).
- En **Cuenta** o **Mi perfil** tocas la foto para subir otra: se guarda en Storage (`avatars/<tu-id>/avatar.jpg`) y solo tú puedes escribir en tu carpeta.
- Foto que se muestra: la que subiste → la de Google → tus iniciales.

## Estructura

```
src/app/                 rutas (Expo Router)
  (auth)/                login (index) y registro
  bienvenida.tsx         configuración de la tienda tras crear la cuenta
  (app)/(tabs)/          Inicio, Facturas, Productos, Proveedores, Cuenta
  (app)/factura/         nueva y detalle (compartir / anular)
  (app)/producto/[id]    crear/editar (id = "nuevo" para crear)
  (app)/proveedor/[id]
  (app)/perfil.tsx       nombre y foto del tendero
src/components/Avatar.tsx, ProfileHeader.tsx   foto y datos del usuario
src/lib/auth/            AuthProvider (Supabase + Clerk + demo)
src/lib/data/            repositorios Supabase y demo con la misma interfaz
supabase/schema.sql      esquema, RLS y funciones
```

## Notas

- Los precios se guardan **con IVA incluido** (0 %, 5 % o 19 %). La factura separa la base y el IVA.
- Numerar la factura, calcular totales y descontar stock pasa en una sola transacción SQL. Anular devuelve el stock.
- Google con Clerk usa el navegador del sistema (`useSSO`), así que funciona en Expo Go. Para el botón nativo de Google haría falta un development build.
- `npx tsc --noEmit` y `npx expo lint` deben pasar antes de subir cambios.
