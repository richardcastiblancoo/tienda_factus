import { useAuth, useSSO, useUser } from '@clerk/expo';
import * as AuthSession from 'expo-auth-session';
import { useEffect, useLayoutEffect, type RefObject } from 'react';

import type { ClerkActions, ClerkSnapshot } from './types';

type Props = {
  onChange: (snapshot: ClerkSnapshot) => void;
  actionsRef: RefObject<ClerkActions | null>;
};

/**
 * Se monta solo cuando hay clave de Clerk (dentro de <ClerkProvider>).
 * Lee la sesión de Clerk y la expone al AuthProvider sin que este dependa de Clerk.
 */
export function ClerkBridge({ onChange, actionsRef }: Props) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const { startSSOFlow } = useSSO();

  const userId = user?.id ?? null;
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const name = user?.fullName ?? user?.firstName ?? null;
  // Con Google, Clerk trae la foto de la cuenta; si no hay foto real, usamos las iniciales.
  const imageUrl = user?.hasImage ? user.imageUrl : null;

  useEffect(() => {
    onChange({ isLoaded, isSignedIn: Boolean(isSignedIn), userId, email, name, imageUrl });
  }, [isLoaded, isSignedIn, userId, email, name, imageUrl, onChange]);

  // Antes de los efectos de los demás componentes, para que las primeras consultas ya tengan token.
  useLayoutEffect(() => {
    actionsRef.current = {
      // Token de sesión de Clerk (JWT). Supabase lo valida con la integración "Third-Party Auth".
      getToken: () => getToken(),
      signOut: () => signOut(),
      startGoogle: async () => {
        const { createdSessionId, setActive } = await startSSOFlow({
          strategy: 'oauth_google',
          redirectUrl: AuthSession.makeRedirectUri({ path: 'sso-callback' }),
        });
        if (createdSessionId && setActive) {
          await setActive({ session: createdSessionId });
        } else {
          throw new Error('Se canceló el inicio de sesión con Google.');
        }
      },
    };
  });

  return null;
}
