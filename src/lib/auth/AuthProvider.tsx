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
import { authError, fromSupabaseError } from './errors';
import { checkPassword, isValidEmail, normalizeEmail, PASSWORD_MAX } from './passwordPolicy';
import type { AuthContextValue, AuthUser, ClerkActions, ClerkSnapshot, SignInMethod, SocialProvider } from './types';

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_SESSION_KEY = 'cajaclara:demo-session';

const DEMO_SOCIAL: Record<SocialProvider, Pick<AuthUser, 'id' | 'email' | 'name'>> = {
  google: { id: 'demo_google', email: 'tendero@gmail.com', name: 'Tendero Demo' },
  apple: { id: 'demo_apple', email: 'tendero@privaterelay.appleid.com', name: 'Tendero Apple' },
};

function demoIdFor(email: string) {
  let hash = 0;
  for (const ch of normalizeEmail(email)) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return `demo_${Math.abs(hash).toString(36)}`;
}

function demoMethodOf(id: string): SignInMethod {
  if (id === DEMO_SOCIAL.google.id) return 'google';
  if (id === DEMO_SOCIAL.apple.id) return 'apple';
  return 'email';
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
    method: null,
  });
  const clerkActions = useRef<ClerkActions | null>(null);

  // Sesión de Supabase Auth (correo y contraseña).
  useEffect(() => {
    if (!supabaseAuth) return;
    supabaseAuth.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null))
      .finally(() => setSupabaseReady(true));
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
        setDemoUser({ email: null, name: null, imageUrl: null, method: demoMethodOf(saved.id), ...saved, provider: 'demo' });
      })
      .catch(() => setDemoUser(null))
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
        provider: 'clerk',
        method: clerk.method ?? 'google',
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
      if (provider === 'clerk') return (await clerkActions.current?.getToken()) ?? null;
      if (provider === 'email' && supabaseAuth) {
        const { data } = await supabaseAuth.auth.getSession();
        return data.session?.access_token ?? null;
      }
      return null;
    });
  }, [provider]);

  const loading = !supabaseReady || !demoReady || !clerk.isLoaded;

  const signInWithEmail = useCallback(
    async (rawEmail: string, password: string) => {
      const email = normalizeEmail(rawEmail);
      if (!isValidEmail(email)) throw authError('invalid_email');
      if (!password || password.length > PASSWORD_MAX) throw authError('invalid_credentials');
      if (env.isDemo) {
        await saveDemoUser({ id: demoIdFor(email), email, name: null, imageUrl: null, provider: 'demo', method: 'email' });
        return;
      }
      const { error } = await supabaseAuth!.auth.signInWithPassword({ email, password });
      if (error) throw fromSupabaseError(error);
    },
    [saveDemoUser],
  );

  const signUpWithEmail = useCallback(
    async (rawName: string, rawEmail: string, password: string) => {
      const email = normalizeEmail(rawEmail);
      const name = rawName.trim().replace(/\s+/g, ' ');
      if (!isValidEmail(email)) throw authError('invalid_email');
      // La misma regla que ve el usuario en el formulario, por si alguien la salta.
      const check = checkPassword(password, { email, name });
      if (!check.ok) throw authError('weak_password', check.error ?? undefined);
      if (env.isDemo) {
        await saveDemoUser({ id: demoIdFor(email), email, name, imageUrl: null, provider: 'demo', method: 'email' });
        return { needsEmailConfirmation: false };
      }
      const { data, error } = await supabaseAuth!.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) throw fromSupabaseError(error);
      // Si el proyecto exige confirmar el correo, Supabase no devuelve sesión todavía.
      return { needsEmailConfirmation: !data.session };
    },
    [saveDemoUser],
  );

  const signInWithSocial = useCallback(
    async (social: SocialProvider) => {
      if (env.isDemo) {
        await saveDemoUser({ ...DEMO_SOCIAL[social], imageUrl: null, provider: 'demo', method: social });
        return;
      }
      if (!clerkActions.current) {
        throw authError('provider_disabled', 'Falta configurar Clerk (EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) para entrar con Google o Apple.');
      }
      await clerkActions.current.startSocial(social);
    },
    [saveDemoUser],
  );

  const signOut = useCallback(async () => {
    if (env.isDemo) return saveDemoUser(null);
    if (clerk.isSignedIn) await clerkActions.current?.signOut();
    if (session) await supabaseAuth!.auth.signOut();
  }, [clerk.isSignedIn, session, saveDemoUser]);

  const value: AuthContextValue = {
    status: loading ? 'loading' : user ? 'signedIn' : 'signedOut',
    user,
    isDemo: env.isDemo,
    socialAvailable: env.isDemo || env.clerkEnabled,
    signInWithEmail,
    signUpWithEmail,
    signInWithSocial,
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
