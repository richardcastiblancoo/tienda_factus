import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { env } from '../env';
import { setAccessTokenGetter, supabaseAuth } from '../supabase';
import { ClerkBridge } from './ClerkBridge';
import type { AuthContextValue, AuthUser, ClerkActions, ClerkSnapshot } from './types';

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_SESSION_KEY = 'cajaclara:demo-session';

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya existe una cuenta con ese correo.';
  if (m.includes('email not confirmed')) return 'Primero confirma tu correo con el enlace que te enviamos.';
  if (m.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('unable to validate email') || m.includes('invalid email')) return 'El correo no es válido.';
  if (m.includes('rate limit')) return 'Demasiados intentos. Espera un momento e intenta de nuevo.';
  if (m.includes('network') || m.includes('fetch')) return 'No hay conexión con el servidor.';
  return message;
}

function demoIdFor(email: string) {
  let hash = 0;
  for (const ch of email.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return `demo_${Math.abs(hash).toString(36)}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [supabaseReady, setSupabaseReady] = useState(env.isDemo);
  const [demoUser, setDemoUser] = useState<AuthUser | null>(null);
  const [demoReady, setDemoReady] = useState(!env.isDemo);
  const [clerk, setClerk] = useState<ClerkSnapshot>({
    isLoaded: !env.clerkEnabled,
    isSignedIn: false,
    userId: null,
    email: null,
    name: null,
    imageUrl: null,
  });
  const clerkActions = useRef<ClerkActions | null>(null);

  // Sesión de Supabase Auth (correo y contraseña).
  useEffect(() => {
    if (!supabaseAuth) return;
    supabaseAuth.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSupabaseReady(true);
    });
    const { data } = supabaseAuth.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  // Sesión del modo demo (guardada en el dispositivo).
  useEffect(() => {
    if (!env.isDemo) return;
    AsyncStorage.getItem(DEMO_SESSION_KEY)
      .then((raw) => {
        if (!raw) return setDemoUser(null);
        const saved = JSON.parse(raw) as Partial<AuthUser> & { id: string };
        // Sesiones demo guardadas antes de existir foto/método.
        setDemoUser({
          email: null,
          name: null,
          imageUrl: null,
          provider: 'demo',
          method: saved.id === 'demo_google' ? 'google' : 'email',
          ...saved,
        });
      })
      .finally(() => setDemoReady(true));
  }, []);

  const saveDemoUser = useCallback(async (next: AuthUser | null) => {
    setDemoUser(next);
    if (next) await AsyncStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    else await AsyncStorage.removeItem(DEMO_SESSION_KEY);
  }, []);

  const user: AuthUser | null = useMemo(() => {
    if (env.isDemo) return demoUser;
    if (clerk.isSignedIn && clerk.userId) {
      return {
        id: clerk.userId,
        email: clerk.email,
        name: clerk.name,
        imageUrl: clerk.imageUrl,
        provider: 'google',
        method: 'google',
      };
    }
    if (session) {
      const meta = session.user.user_metadata as { full_name?: string; avatar_url?: string } | undefined;
      return {
        id: session.user.id,
        email: session.user.email ?? null,
        name: meta?.full_name ?? null,
        imageUrl: meta?.avatar_url ?? null,
        provider: 'email',
        method: 'email',
      };
    }
    return null;
  }, [demoUser, clerk, session]);

  // El cliente `db` manda el JWT correcto según cómo entró el usuario.
  // - useLayoutEffect: queda listo ANTES de los useEffect de los hijos (DataProvider hace sus
  //   consultas en un useEffect; con useEffect aquí, las primeras salían sin token).
  // - Se pide el token en cada consulta: Clerk y Supabase lo renuevan si venció
  //   (la sesión guardada en el teléfono puede traer un token vencido).
  const provider = user?.provider ?? null;
  useLayoutEffect(() => {
    setAccessTokenGetter(async () => {
      if (provider === 'google') return (await clerkActions.current?.getToken()) ?? null;
      if (provider === 'email' && supabaseAuth) {
        const { data } = await supabaseAuth.auth.getSession();
        return data.session?.access_token ?? null;
      }
      return null;
    });
  }, [provider]);

  const loading = !supabaseReady || !demoReady || !clerk.isLoaded;

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (env.isDemo) {
        await saveDemoUser({
          id: demoIdFor(email),
          email: email.trim(),
          name: null,
          imageUrl: null,
          provider: 'demo',
          method: 'email',
        });
        return;
      }
      const { error } = await supabaseAuth!.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(translateAuthError(error.message));
    },
    [saveDemoUser],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (env.isDemo) {
        await saveDemoUser({
          id: demoIdFor(email),
          email: email.trim(),
          name: name.trim(),
          imageUrl: null,
          provider: 'demo',
          method: 'email',
        });
        return { needsEmailConfirmation: false };
      }
      const { data, error } = await supabaseAuth!.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() } },
      });
      if (error) throw new Error(translateAuthError(error.message));
      // Si el proyecto exige confirmar el correo, Supabase no devuelve sesión todavía.
      return { needsEmailConfirmation: !data.session };
    },
    [saveDemoUser],
  );

  const signInWithGoogle = useCallback(async () => {
    if (env.isDemo) {
      await saveDemoUser({
        id: 'demo_google',
        email: 'tendero@gmail.com',
        name: 'Tendero Demo',
        imageUrl: null,
        provider: 'demo',
        method: 'google',
      });
      return;
    }
    if (!clerkActions.current) {
      throw new Error('Falta configurar Clerk (EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) para entrar con Google.');
    }
    await clerkActions.current.startGoogle();
  }, [saveDemoUser]);

  const signOut = useCallback(async () => {
    if (env.isDemo) return saveDemoUser(null);
    if (clerk.isSignedIn) await clerkActions.current?.signOut();
    if (session) await supabaseAuth!.auth.signOut();
  }, [clerk.isSignedIn, session, saveDemoUser]);

  const value: AuthContextValue = {
    status: loading ? 'loading' : user ? 'signedIn' : 'signedOut',
    user,
    isDemo: env.isDemo,
    googleAvailable: env.isDemo || env.clerkEnabled,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {env.clerkEnabled ? <ClerkBridge onChange={setClerk} actionsRef={clerkActions} /> : null}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthSession() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthSession debe usarse dentro de <AuthProvider>');
  return ctx;
}
