/** Reglas para crear contraseñas seguras (se revisan antes de mandarlas a Supabase). */

export const PASSWORD_MIN = 8;
/** Supabase guarda las contraseñas con bcrypt, que solo tiene en cuenta los primeros 72 bytes. */
export const PASSWORD_MAX = 72;

// Contraseñas y palabras que se adivinan primero (también con números al final: "tienda2024").
const COMMON = new Set([
  'password', 'contrasena', 'micontrasena', 'clave', 'miclave', 'secreto', 'qwerty', 'qwertyuiop', 'asdfghjkl',
  'zxcvbnm', 'abc', 'abcd', 'abcdef', 'iloveyou', 'teamo', 'teamomucho', 'admin', 'administrador', 'root', 'usuario',
  'user', 'test', 'prueba', 'demo', 'welcome', 'bienvenido', 'bienvenida', 'hola', 'holamundo', 'letmein', 'changeme',
  'passw0rd', 'p4ssw0rd', 'dragon', 'monkey', 'master', 'shadow', 'superman', 'batman', 'sunshine', 'princess',
  'princesa', 'football', 'futbol', 'baseball', 'soccer', 'dios', 'diosesamor', 'jesus', 'amor', 'familia', 'mama',
  'papa', 'colombia', 'mexico', 'america', 'bogota', 'medellin', 'cali', 'barranquilla', 'millonarios', 'nacional',
  'tienda', 'mitienda', 'factura', 'facturas', 'factus', 'tiendafactus', 'ventas', 'negocio', 'cliente', 'caja',
  'cajaclara', 'empresa',
]);

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

export type PasswordRule = { id: 'length' | 'mix' | 'common' | 'personal'; ok: boolean; text: string };

export type PasswordCheck = {
  /** 0 = vacía, 1 = débil, 2 = aceptable, 3 = fuerte, 4 = muy fuerte. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  rules: PasswordRule[];
  ok: boolean;
  /** Primer problema, listo para mostrar (null si está bien). */
  error: string | null;
};

const LABELS = ['', 'Débil', 'Aceptable', 'Fuerte', 'Muy fuerte'] as const;

/** Minúsculas y sin tildes, para comparar palabras. */
function plain(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function isSequence(text: string) {
  if (text.length < 4) return false;
  if (new Set(text).size <= 2) return true; // "aaaaaaaa", "abababab"
  return KEYBOARD_ROWS.some((row) => row.includes(text) || [...row].reverse().join('').includes(text));
}

function isCommon(password: string) {
  const p = plain(password);
  if (COMMON.has(p) || isSequence(p)) return true;
  // La misma palabra común con unos pocos números o símbolos ("Tienda123!", "2024colombia", "Colombia#1").
  const letters = p.replace(/[^a-zñ]/g, '');
  const rest = p.replace(/[a-zñ]/g, '');
  return Boolean(letters) && COMMON.has(letters) && (rest.length <= 5 || isSequence(rest));
}

function isPersonal(password: string, context: { email?: string; name?: string }) {
  const p = plain(password);
  const pieces = [
    ...(context.email ? plain(context.email).split('@')[0].split(/[^a-z0-9ñ]+/) : []),
    ...(context.name ? plain(context.name).split(/\s+/) : []),
  ].filter((piece) => piece.length >= 4);
  return pieces.some((piece) => p.includes(piece));
}

export function checkPassword(password: string, context: { email?: string; name?: string } = {}): PasswordCheck {
  const length = password.length;
  const hasLetter = /\p{L}/u.test(password);
  const hasDigit = /\d/.test(password);
  const hasLower = /\p{Ll}/u.test(password);
  const hasUpper = /\p{Lu}/u.test(password);
  const hasSymbol = /[^\p{L}\d]/u.test(password);

  const rules: PasswordRule[] = [
    { id: 'length', ok: length >= PASSWORD_MIN && length <= PASSWORD_MAX, text: `Al menos ${PASSWORD_MIN} caracteres` },
    { id: 'mix', ok: hasLetter && hasDigit, text: 'Letras y números' },
    { id: 'common', ok: length > 0 && !isCommon(password), text: 'Que no sea una contraseña común' },
    { id: 'personal', ok: length > 0 && !isPersonal(password, context), text: 'Sin tu nombre ni tu correo' },
  ];
  const ok = rules.every((rule) => rule.ok);

  let points = 0;
  if (length >= PASSWORD_MIN) points++;
  if (length >= 12) points++;
  if (length >= 16) points++;
  if (hasLetter && hasDigit) points++;
  if (hasLower && hasUpper) points++;
  if (hasSymbol) points++;
  let score: PasswordCheck['score'] = length === 0 ? 0 : points <= 2 ? 1 : points === 3 ? 2 : points <= 4 ? 3 : 4;
  if (length > 0 && !ok) score = 1;

  let error: string | null = null;
  if (length > PASSWORD_MAX) error = `La contraseña puede tener máximo ${PASSWORD_MAX} caracteres.`;
  else if (!rules[0].ok) error = `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  else if (!rules[1].ok) error = 'Usa letras y números en la contraseña.';
  else if (!rules[2].ok) error = 'Esa contraseña es muy común. Elige una más difícil de adivinar.';
  else if (!rules[3].ok) error = 'No uses tu nombre ni tu correo en la contraseña.';

  return { score, label: LABELS[score], rules, ok, error };
}

/** Correo sin espacios y en minúsculas, para que "Tienda@Correo.com " y "tienda@correo.com" sean la misma cuenta. */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
