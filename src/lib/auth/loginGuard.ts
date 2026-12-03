import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Freno a los intentos seguidos con contraseña equivocada en este dispositivo.
 * Después de 5 fallos bloquea 30 s, y cada fallo extra duplica la espera (máx. 15 min).
 * Se guarda en el dispositivo para que recargar la página o cerrar la app no lo salte.
 * (Supabase además limita los intentos en el servidor.)
 */

const KEY = 'tiendafactus:login-guard';
export const FREE_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;
/** Si pasa media hora sin fallos, el contador vuelve a cero. */
const RESET_AFTER_MS = 30 * 60_000;

type GuardState = { failures: number; lockedUntil: number; lastFailureAt: number };
const EMPTY: GuardState = { failures: 0, lockedUntil: 0, lastFailureAt: 0 };

async function read(): Promise<GuardState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const saved = JSON.parse(raw) as Partial<GuardState>;
    const state: GuardState = {
      failures: Number(saved.failures) || 0,
      lockedUntil: Number(saved.lockedUntil) || 0,
      lastFailureAt: Number(saved.lastFailureAt) || 0,
    };
    const now = Date.now();
    if (now > state.lockedUntil && now - state.lastFailureAt > RESET_AFTER_MS) return EMPTY;
    return state;
  } catch {
    return EMPTY;
  }
}

/** Hasta cuándo está bloqueado el inicio de sesión con contraseña (0 si no lo está). */
export async function getLockedUntil(): Promise<number> {
  const { lockedUntil } = await read();
  return lockedUntil > Date.now() ? lockedUntil : 0;
}

/** Anota un intento fallido. Devuelve el bloqueo (si lo hay) y los intentos que quedan antes de bloquear. */
export async function registerFailedAttempt(): Promise<{ lockedUntil: number; remaining: number }> {
  const state = await read();
  const failures = state.failures + 1;
  const now = Date.now();
  const lockedUntil =
    failures >= FREE_ATTEMPTS ? now + Math.min(BASE_LOCK_MS * 2 ** (failures - FREE_ATTEMPTS), MAX_LOCK_MS) : 0;
  await AsyncStorage.setItem(KEY, JSON.stringify({ failures, lockedUntil, lastFailureAt: now })).catch(() => {});
  return { lockedUntil, remaining: Math.max(0, FREE_ATTEMPTS - failures) };
}

/** Entró bien: se borra el historial de fallos. */
export async function clearFailedAttempts() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

/** "0:28", "2:00"… */
export function formatWait(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
