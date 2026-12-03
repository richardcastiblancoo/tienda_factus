/** Quién emite la sesión: Supabase (correo), Clerk (Google o Apple) o el modo demo. */
export type AuthProviderKind = 'email' | 'clerk' | 'demo';

/** Redes con las que se puede entrar a través de Clerk. */
export type SocialProvider = 'google' | 'apple';

/** Cómo entró el usuario. */
export type SignInMethod = 'email' | SocialProvider;

export type AuthUser = {
  /** El `sub` del JWT: id de Supabase (correo) o de Clerk (Google / Apple). */
  id: string;
  email: string | null;
  name: string | null;
  /** Foto de la cuenta (Google vía Clerk; Apple no comparte foto). */
  imageUrl: string | null;
  provider: AuthProviderKind;
  /** Cómo entró el usuario, también en modo demo. */
  method: SignInMethod;
};

export type SignUpResult = { needsEmailConfirmation: boolean };

export type AuthContextValue = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
  isDemo: boolean;
  /** Google y Apple están disponibles (hay clave de Clerk o es el modo demo). */
  socialAvailable: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<SignUpResult>;
  signInWithSocial: (provider: SocialProvider) => Promise<void>;
  signOut: () => Promise<void>;
};

/** Lo que el puente de Clerk le informa al AuthProvider. */
export type ClerkSnapshot = {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  email: string | null;
  name: string | null;
  imageUrl: string | null;
  /** Con qué red entró (según las cuentas externas de Clerk). */
  method: SocialProvider | null;
};

export type ClerkActions = {
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
  startSocial: (provider: SocialProvider) => Promise<void>;
};
