import Ionicons from '@expo/vector-icons/Ionicons';
import Head from 'expo-router/head';
import { Link } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { AuthShell, Divider, SocialButtons } from '@/components/AuthShell';
import { PasswordField } from '@/components/PasswordField';
import { radius, space, useColors } from '@/components/theme';
import { Button, Field } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { AuthError } from '@/lib/auth/errors';
import { clearFailedAttempts, formatWait, getLockedUntil, registerFailedAttempt } from '@/lib/auth/loginGuard';
import { isValidEmail, normalizeEmail } from '@/lib/auth/passwordPolicy';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { signInWithEmail } = useAuthSession();
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bloqueo temporal por intentos fallidos (sobrevive a recargar la página o cerrar la app).
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void getLockedUntil().then((until) => {
      setNow(Date.now());
      setLockedUntil(until);
    });
  }, []);

  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockedUntil) {
        setLockedUntil(0);
        setError(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  // Al corregir el correo o la contraseña, se quita el error anterior.
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setError(null);
  };

  const waitMs = lockedUntil ? Math.max(0, lockedUntil - now) : 0;
  const locked = waitMs > 0;

  const onSubmit = async () => {
    if (loading || locked) return;
    setError(null);
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) return setError('Escribe un correo válido.');
    if (!password) return setError('Escribe tu contraseña.');

    const until = await getLockedUntil();
    if (until) {
      setNow(Date.now());
      setLockedUntil(until);
      return;
    }

    setLoading(true);
    try {
      await signInWithEmail(cleanEmail, password);
      await clearFailedAttempts();
    } catch (e) {
      if (e instanceof AuthError && e.code === 'invalid_credentials') {
        setPassword('');
        const result = await registerFailedAttempt();
        if (result.lockedUntil) {
          setNow(Date.now());
          setLockedUntil(result.lockedUntil);
          setError('Demasiados intentos fallidos. Por seguridad, espera un momento antes de volver a intentarlo.');
        } else if (result.remaining <= 2) {
          const plural = result.remaining === 1 ? '' : 's';
          setError(`Correo o contraseña incorrectos. Te queda${result.remaining === 1 ? '' : 'n'} ${result.remaining} intento${plural} antes de un bloqueo temporal.`);
        } else {
          setError(e.message);
        }
      } else {
        setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Bienvenido de nuevo" subtitle="Entra para manejar las ventas de tu tienda.">
      <Head>
        <title>Iniciar sesión · Tienda Factus</title>
      </Head>
      <SocialButtons />
      <Divider text="o con tu correo" />
      <Field
        label="Correo"
        value={email}
        onChangeText={edit(setEmail)}
        placeholder="tienda@correo.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        maxLength={254}
      />
      <PasswordField
        label="Contraseña"
        value={password}
        onChangeText={edit(setPassword)}
        placeholder="••••••••"
        autoComplete="current-password"
        textContentType="password"
        maxLength={72}
        onSubmitEditing={onSubmit}
      />
      {locked ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            gap: space(2),
            alignItems: 'center',
            backgroundColor: colors.warningSoft,
            padding: space(3),
            borderRadius: radius.md,
          }}
        >
          <Ionicons name="lock-closed" size={18} color={colors.warning} />
          <Text style={{ flex: 1, color: colors.warning, fontSize: 14, fontWeight: '600' }}>
            Por seguridad, espera {formatWait(waitMs)} para volver a intentarlo.
          </Text>
        </View>
      ) : error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 14 }}>
          {error}
        </Text>
      ) : null}
      <Button
        title={locked ? `Espera ${formatWait(waitMs)}` : 'Iniciar sesión'}
        icon={locked ? 'lock-closed-outline' : undefined}
        onPress={onSubmit}
        loading={loading}
        disabled={locked}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text style={{ color: colors.muted, fontSize: 15 }}>¿No tienes cuenta?</Text>
        <Link href="/registro" style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>
          Crear cuenta
        </Link>
      </View>
    </AuthShell>
  );
}
