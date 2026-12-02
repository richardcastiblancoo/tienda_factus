// Las variables EXPO_PUBLIC_* se incrustan al compilar: hay que leerlas una por una
// (sin desestructurar process.env) para que Expo pueda reemplazarlas.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';

export const env = {
  supabaseUrl,
  supabaseKey,
  clerkPublishableKey,
  /** Sin Supabase la app funciona en modo demo, con los datos guardados en el dispositivo. */
  isDemo: !supabaseUrl || !supabaseKey,
  /** Clerk (Google) solo se activa cuando hay Supabase y clave de Clerk. */
  clerkEnabled: clerkPublishableKey.length > 0 && !(!supabaseUrl || !supabaseKey),
};
