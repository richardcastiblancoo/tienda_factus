import { isClerkAPIResponseError, useAuth, useSSO, useUser } from '@clerk/expo';
import { useSignInWithApple } from '@clerk/expo/apple';
import { isRunningInExpoGo } from 'expo';
import * as AuthSession from 'expo-auth-session';
import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

import { AuthError, authError } from './errors';
import type { ClerkActions, ClerkSnapshot, SocialProvider } from './types';

type Props = {
  onChange: (snapshot: ClerkSnapshot) => void;
  actionsRef: RefObject<ClerkActions | null>;
};

const LABEL: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

// Apple nativo (la hoja del sistema con Face ID) solo en un build de iOS. En Expo Go el token
// de Apple sale a nombre de Expo Go y Clerk lo rechaza, así que ahí se usa el flujo web.
const NATIVE_APPLE = Platform.OS === 'ios' && !isRunningInExpoGo();

type ExternalAccountLike = { provider?: string };

/** Con qué red entró el usuario según sus cuentas externas en Clerk (la primera que encuentre). */
function socialMethodOf(accounts: ExternalAccountLike[] | undefined): SocialProvider | null {
  for (const account of accounts ?? []) {
    const provider = String(account.provider ?? '');
    if (provider.includes('apple')) return 'apple';
    if (provider.includes('google')) return 'google';
  }
  return null;
}

/** Mensaje claro para los errores de Clerk (p. ej. si Apple no está activado en el panel de Clerk). */
function toAuthError(error: unknown, provider: SocialProvider): AuthError {
  if (error instanceof AuthError) return error;
  if (isClerkAPIResponseError(error)) {
    const first = error.errors[0];
    const text = `${first?.code ?? ''} ${first?.longMessage ?? first?.message ?? ''}`.toLowerCase();
    if (text.includes('not enabled') || text.includes('strategy') || text.includes('not allowed')) {
      return authError('provider_disabled', `El inicio de sesión con ${LABEL[provider]} todavía no está activado.`);
    }
    return authError('unknown', first?.longMessage ?? first?.message ?? `No se pudo entrar con ${LABEL[provider]}.`);
  }
  const code = (error as { code?: string })?.code;
  if (code === 'ERR_REQUEST_CANCELED') return authError('cancelled');
  if (__DEV__) console.warn(`[auth] ${LABEL[provider]}:`, error);
  return authError('unknown', `No se pudo entrar con ${LABEL[provider]}. Inténtalo de nuevo.`);
}

/**
 * Se monta solo cuando hay clave de Clerk (dentro de <ClerkProvider>).
 * Lee la sesión de Clerk y la expone al AuthProvider sin que este dependa de Clerk.
 */
export function ClerkBridge({ onChange, actionsRef }: Props) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const { startSSOFlow } = useSSO();
  const { startAppleAuthenticationFlow } = useSignInWithApple();

  const userId = user?.id ?? null;
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const name = user?.fullName ?? user?.firstName ?? null;
  // Con Google, Clerk trae la foto de la cuenta; Apple no comparte foto (se usan las iniciales).
  const imageUrl = user?.hasImage ? user.imageUrl : null;
  const method = socialMethodOf(user?.externalAccounts);

  useEffect(() => {
    onChange({ isLoaded, isSignedIn: Boolean(isSignedIn), userId, email, name, imageUrl, method });
  }, [isLoaded, isSignedIn, userId, email, name, imageUrl, method, onChange]);

  // Antes de los efectos de los demás componentes, para que las primeras consultas ya tengan token.
  useLayoutEffect(() => {
    actionsRef.current = {
      // Token de sesión de Clerk (JWT). Supabase lo valida con la integración "Third-Party Auth".
      getToken: () => getToken(),
      signOut: () => signOut(),
      startSocial: async (provider) => {
        try {
          const result =
            provider === 'apple' && NATIVE_APPLE
              ? await startAppleAuthenticationFlow()
              : await startSSOFlow({
                  strategy: provider === 'apple' ? 'oauth_apple' : 'oauth_google',
                  redirectUrl: AuthSession.makeRedirectUri({ path: 'sso-callback' }),
                });
          if (!result.createdSessionId || !result.setActive) {
            throw authError('cancelled', `Se canceló el inicio de sesión con ${LABEL[provider]}.`);
          }
          await result.setActive({ session: result.createdSessionId });
        } catch (error) {
          throw toAuthError(error, provider);
        }
      },
    };
  });

  return null;
}
