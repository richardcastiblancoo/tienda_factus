export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'weak_password'
  | 'already_registered'
  | 'invalid_email'
  | 'signup_disabled'
  | 'provider_disabled'
  | 'network'
  | 'cancelled'
  | 'unknown';

/** Error de inicio de sesión con un código estable y un mensaje listo para mostrar. */
export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

/** El usuario cerró la ventana de Google/Apple: no es un error que haya que mostrar. */
export function isCancelled(error: unknown): boolean {
  return error instanceof AuthError && error.code === 'cancelled';
}

const MESSAGES: Record<AuthErrorCode, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Primero confirma tu correo con el enlace que te enviamos.',
  rate_limited: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  weak_password: 'Esa contraseña no es segura. Usa al menos 8 caracteres con letras y números, y que no sea común.',
  already_registered: 'Ya existe una cuenta con ese correo. Inicia sesión.',
  invalid_email: 'El correo no es válido.',
  signup_disabled: 'El registro con correo está desactivado por ahora.',
  provider_disabled: 'Este método de inicio de sesión no está activado.',
  network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  cancelled: 'Se canceló el inicio de sesión.',
  unknown: 'No se pudo completar. Inténtalo de nuevo.',
};

/** Convierte un error de Supabase Auth en un mensaje claro, sin revelar detalles internos. */
export function fromSupabaseError(error: { message?: string; code?: string; status?: number; name?: string }): AuthError {
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();
  const pick = (c: AuthErrorCode) => new AuthError(c, MESSAGES[c]);

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) return pick('invalid_credentials');
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) return pick('email_not_confirmed');
  if (code.startsWith('over_') || error.status === 429 || message.includes('rate limit')) return pick('rate_limited');
  if (code === 'weak_password' || message.includes('password should') || message.includes('weak')) return pick('weak_password');
  if (code === 'user_already_exists' || code === 'email_exists' || message.includes('already registered')) {
    return pick('already_registered');
  }
  if (code === 'email_address_invalid' || message.includes('invalid email') || message.includes('unable to validate email')) {
    return pick('invalid_email');
  }
  if (code === 'signup_disabled') return pick('signup_disabled');
  if (code === 'email_provider_disabled' || code === 'provider_disabled') return pick('provider_disabled');
  if (error.name === 'AuthRetryableFetchError' || message.includes('fetch') || message.includes('network')) return pick('network');

  if (__DEV__) console.warn('[auth] error sin traducir:', error.code, error.message);
  return pick('unknown');
}

export function authError(code: AuthErrorCode, message = MESSAGES[code]) {
  return new AuthError(code, message);
}
