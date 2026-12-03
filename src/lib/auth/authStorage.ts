import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/**
 * Dónde guarda Supabase la sesión (tokens) en el teléfono.
 *
 * - La sesión se cifra con AES-256-GCM antes de guardarla en AsyncStorage.
 * - La llave vive en el almacén seguro del sistema (Keychain en iPhone, Keystore en Android),
 *   que no se copia con los archivos de la app. Así, quien saque los archivos no puede usar los tokens.
 * - Las sesiones guardadas antes en texto plano se cifran al leerlas y se borra la copia vieja.
 * - Si el cifrado no está disponible, la sesión solo queda en memoria (hay que volver a entrar al abrir la app).
 *
 * En la web se usa `authStorage.web.ts` (el navegador no tiene un almacén equivalente).
 */

const KEY_NAME = 'tiendafactus.session-key';
const PREFIX = 'enc:';
const SECURE_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

let keyPromise: Promise<AESEncryptionKey> | null = null;

function getKey(): Promise<AESEncryptionKey> {
  keyPromise ??= (async () => {
    const saved = await SecureStore.getItemAsync(KEY_NAME, SECURE_OPTIONS);
    if (saved) return AESEncryptionKey.import(saved, 'hex');
    const key = await AESEncryptionKey.generate();
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded('hex'), SECURE_OPTIONS);
    return key;
  })().catch((error: unknown) => {
    keyPromise = null;
    throw error;
  });
  return keyPromise;
}

// UTF-8 a mano: no depende de TextEncoder/TextDecoder del motor de JavaScript.
function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return Uint8Array.from(out);
}

function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let cp: number;
    if (b < 0x80) cp = b;
    else if (b < 0xe0) cp = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) cp = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else cp = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    out += String.fromCodePoint(cp);
  }
  return out;
}

async function encrypt(value: string): Promise<string> {
  const sealed = await aesEncryptAsync(utf8Encode(value), await getKey());
  return sealed.combined('base64');
}

async function decrypt(stored: string): Promise<string> {
  const bytes = await aesDecryptAsync(AESSealedData.fromCombined(stored), await getKey());
  return utf8Decode(bytes);
}

// Copia en memoria: supabase-js lee la sesión en cada consulta y así no se descifra cada vez.
const memory = new Map<string, string | null>();
// Cada escritura sube la versión; una lectura vieja que termina tarde no pisa un valor nuevo.
const versions = new Map<string, number>();
// Las escrituras de una misma clave van en fila para que no queden guardadas en desorden.
const queues = new Map<string, Promise<void>>();

function bump(name: string) {
  versions.set(name, (versions.get(name) ?? 0) + 1);
}

function enqueue(name: string, task: () => Promise<void>) {
  const run = (queues.get(name) ?? Promise.resolve()).then(task, task);
  queues.set(
    name,
    run.catch(() => {}),
  );
  return run;
}

function warn(message: string, error: unknown) {
  if (__DEV__) console.warn(`[sesión] ${message}`, error);
}

export const authStorage = {
  async getItem(name: string): Promise<string | null> {
    if (memory.has(name)) return memory.get(name) ?? null;
    const version = versions.get(name) ?? 0;
    let value: string | null = null;

    const sealed = await AsyncStorage.getItem(PREFIX + name);
    if (sealed) {
      try {
        value = await decrypt(sealed);
      } catch (error) {
        // Llave distinta (p. ej. tras reinstalar): esa sesión ya no sirve.
        warn('no se pudo descifrar la sesión guardada', error);
        await AsyncStorage.removeItem(PREFIX + name);
      }
    } else {
      const legacy = await AsyncStorage.getItem(name);
      if (legacy) {
        value = legacy;
        await authStorage.setItem(name, legacy);
      }
    }

    if ((versions.get(name) ?? 0) !== version) return memory.get(name) ?? null;
    memory.set(name, value);
    return value;
  },

  setItem(name: string, value: string): Promise<void> {
    memory.set(name, value);
    bump(name);
    return enqueue(name, async () => {
      try {
        await AsyncStorage.setItem(PREFIX + name, await encrypt(value));
      } catch (error) {
        warn('sin cifrado disponible: la sesión solo queda en memoria', error);
        await AsyncStorage.removeItem(PREFIX + name);
      }
      // Nunca dejar la sesión en texto plano.
      await AsyncStorage.removeItem(name);
    });
  },

  removeItem(name: string): Promise<void> {
    memory.set(name, null);
    bump(name);
    return enqueue(name, () => AsyncStorage.multiRemove([PREFIX + name, name]));
  },
};
