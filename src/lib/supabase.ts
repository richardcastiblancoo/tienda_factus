import './polyfills';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { authStorage } from './auth/authStorage';
import { env } from './env';

/**
 * Dos clientes:
 * - `supabaseAuth`: Supabase Auth (registro e inicio de sesión con correo y contraseña).
 * - `db`: lee y escribe datos. En cada petición manda el JWT de quien esté conectado:
 *   el de Supabase (correo) o el de Clerk (Google). Las políticas RLS usan su `sub`.
 *
 * Se separan porque supabase-js no deja usar `supabase.auth` cuando se pasa `accessToken`.
 */

type TokenGetter = () => Promise<string | null>;
let currentTokenGetter: TokenGetter = async () => null;

/** El AuthProvider indica de dónde sale el JWT del usuario actual. */
export function setAccessTokenGetter(getter: TokenGetter) {
  currentTokenGetter = getter;
}

function makeAuthClient(): SupabaseClient | null {
  if (env.isDemo) return null;
  const client = createClient(env.supabaseUrl, env.supabaseKey, {
    auth: {
      // En el teléfono, la sesión se guarda cifrada con una llave del almacén seguro del sistema.
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      // supabase-js 2.120 ya coordina la renovación del token sin la opción `lock` (está obsoleta).
      detectSessionInUrl: false,
    },
  });

  // En el teléfono, renovar el token solo mientras la app está en primer plano.
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }
  return client;
}

function makeDbClient(): SupabaseClient | null {
  if (env.isDemo) return null;
  return createClient(env.supabaseUrl, env.supabaseKey, {
    accessToken: () => currentTokenGetter(),
  });
}

export const supabaseAuth = makeAuthClient();
export const db = makeDbClient();
