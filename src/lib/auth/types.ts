export type AuthProviderKind = 'email' | 'google' | 'demo';

export type AuthUser = {
  /** El `sub` del JWT: id de Supabase (correo) o de Clerk (Google). */
  id: string;
  email: string | null;
  name: string | null;
  /** Foto de la cuenta (Google vía Clerk). */
  imageUrl: string | null;
  /** Quién emite la sesión: Supabase (email), Clerk (google) o el modo demo. */
  provider: AuthProviderKind;
  /** Cómo entró el usuario, también en modo demo. */
  method: 'email' | 'google';
};

export type SignUpResult = { needsEmailConfirmation: boolean };

export type AuthContextValue = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
  isDemo: boolean;
  googleAvailable: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<SignUpResult>;
  signInWithGoogle: () => Promise<void>;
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
};

export type ClerkActions = {
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
  startGoogle: () => Promise<void>;
};
