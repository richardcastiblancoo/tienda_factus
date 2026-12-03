# Tienda Factus

App para tenderos (Expo SDK 58 + React Native + Expo Router): facturas, productos, proveedores e inventario.

- **Correo y contraseña** → Supabase Auth (JWT de Supabase)
- **Continuar con Google** y **Continuar con Apple** → Clerk (JWT de sesión de Clerk)
- **Datos** → Supabase Postgres. Las políticas RLS usan el `sub` del JWT, sea de Supabase o de Clerk, así que cada tendero solo ve lo suyo.

> Una persona que se registra con correo y luego entra con Google o Apple (mismo email) queda como **dos cuentas distintas**, porque son dos sistemas de identidad.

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
   - En Clerk: *Native applications* → añade la redirección `tiendafactus://sso-callback` (y para web `http://localhost:8081/sso-callback`). En Expo Go la redirección es `exp://<IP-de-tu-PC>:<puerto>/--/sso-callback`.
   - Copia la *Publishable key* de Clerk en `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
4. **Clerk (Apple)**
   - En Clerk: *Configure → SSO connections → Add connection → For all users → Apple* y activa *Enable for sign-up and sign-in*. En la instancia de desarrollo Clerk pone credenciales compartidas: funciona en web, Android y Expo Go (por el navegador) sin cuenta de Apple Developer.
   - **iPhone con la hoja nativa de Apple (Face ID):** solo en un build propio (`eas build` o `npx expo run:ios`), no en Expo Go. Hace falta una cuenta de Apple Developer y, en Clerk, *Native applications → iOS* con tu **App ID Prefix (Team ID)** y el **Bundle ID** (`com.tiendafactus.app` en `app.json`; cámbialo antes del primer build si usarás otro).
   - **Producción:** Clerk pide credenciales propias de Apple (Services ID, Team ID, Key ID y la llave privada `.p8`).
5. Reinicia con `npx expo start --clear`.

## Seguridad del inicio de sesión

- **Contraseñas fuertes al registrarse:** mínimo 8 caracteres, letras y números, que no sea común (`123456…`, `tienda2024`, `colombia`…) ni contenga tu nombre o correo. Hay medidor de seguridad y botón para ver/ocultar. La misma regla se revisa otra vez antes de llamar a Supabase.
- **Freno a intentos fallidos:** después de 5 contraseñas equivocadas el login se bloquea 30 s en ese dispositivo, y cada fallo extra duplica la espera (máx. 15 min). Sobrevive a recargar la página o cerrar la app. Supabase además limita los intentos en el servidor.
- **Sesión cifrada en el teléfono:** los tokens de Supabase se guardan cifrados con AES-256-GCM; la llave vive en el Keychain (iPhone) o Keystore (Android). Las sesiones viejas en texto plano se cifran solas. Clerk guarda su sesión en `expo-secure-store`.
- **Mensajes genéricos:** el login responde "Correo o contraseña incorrectos" sin decir cuál de los dos falló, y los errores internos no se muestran tal cual.
- **Recomendado en Supabase** (*Authentication → Sign In / Providers → Email*): sube la longitud mínima a 8 con letras y dígitos, y activa *Leaked password protection* (revisa contraseñas filtradas; requiere plan Pro). Así la regla también aplica si alguien llama a la API directamente.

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
- Apple usa la hoja nativa de iOS en un build propio y el navegador en web, Android y Expo Go.
- En Expo Go para Android, si cierras la ventana de Google o Apple sin entrar, aparece el inicio de Expo Go: toca *Tienda Factus* en el historial. Pasa porque `expo-web-browser` vuelve abriendo la pantalla principal del paquete, que en Expo Go es el propio Expo Go; en un build propio vuelve directo a la app.
- La ilustración del login está en [`assets/illustrations/login-tienda.svg`](assets/illustrations/login-tienda.svg) (fuente editable) y se usa como `assets/images/login-tienda.png` (2x).
- `npx tsc --noEmit` y `npx expo lint` deben pasar antes de subir cambios.

## Publicar la web en Vercel

La web se compila en tu PC (las claves de `.env.local` quedan incluidas en el JavaScript, como en cualquier app web) y se sube ya construida:

```bash
npx vercel@latest login                      # una sola vez
npx vercel@latest link --yes --project tienda-factus
npx expo export --platform web               # genera dist/ con las claves de .env.local
# Copia dist/ a .vercel/output/static y deja .vercel/output/config.json (rutas SPA + caché)
npx vercel@latest deploy --prebuilt --prod
```

> En Windows `vercel build` falla al crear enlaces simbólicos (EPERM); por eso se arma `.vercel/output` a mano.
> Los despliegues automáticos desde GitHub están desactivados en `vercel.json` (`git.deploymentEnabled: false`)
> para que un push no publique una versión sin claves.

- `vercel.json` redirige todas las rutas a `index.html` (app de una sola página) y cachea `/_expo/static`.
- SEO: `public/index.html` (título, descripción, Open Graph, Twitter, datos estructurados), `public/manifest.json`, `robots.txt` y `sitemap.xml`. Si cambias de dominio, actualiza las URLs `https://tienda-factus.vercel.app` en esos archivos.
- Agentes de IA: `public/llms.txt` (resumen en Markdown) y `public/.well-known/ard.json` (manifiesto ARD, enlazado desde `robots.txt` con `Agentmap:`).
- Rendimiento: el HTML trae un esqueleto (logo y descripción) que se ve antes de que cargue el JavaScript; Clerk se carga sin su interfaz (`prefetchUI={false}`); el escáner y el selector de fotos se descargan solo cuando se usan; `/assets` y `/_expo/static` tienen caché de un año.
- Si prefieres que Vercel compile desde GitHub, agrega en el proyecto las variables `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` y `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.

## Ícono

`assets/icon.svg` es el diseño original (tienda con toldo + factura). Los PNG de `assets/` y `public/icons/` se generan a partir de él.
