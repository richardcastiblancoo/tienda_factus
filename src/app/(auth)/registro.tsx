import Head from 'expo-router/head';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthShell, Divider, SocialButtons } from '@/components/AuthShell';
import { PasswordField, PasswordStrength } from '@/components/PasswordField';
import { useColors } from '@/components/theme';
import { Button, Card, Field } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { checkPassword, isValidEmail, normalizeEmail, PASSWORD_MAX } from '@/lib/auth/passwordPolicy';

// Para que el generador de contraseñas del iPhone cree una que cumpla las reglas.
const PASSWORD_RULES = `minlength: 8; maxlength: ${PASSWORD_MAX}; required: lower, upper; required: digit;`;

export default function RegisterScreen() {
  const { signUpWithEmail } = useAuthSession();
  const colors = useColors();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const cleanEmail = normalizeEmail(email);
  const check = checkPassword(password, { email: cleanEmail, name });
  const mismatch = confirm.length > 0 && confirm !== password;

  // Al corregir cualquier campo, se quita el error anterior.
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setError(null);
  };

  const onSubmit = async () => {
    if (loading) return;
    setError(null);
    const cleanName = name.trim();
    if (cleanName.length < 2) return setError('Escribe tu nombre.');
    if (!isValidEmail(cleanEmail)) return setError('Escribe un correo válido.');
    if (!check.ok) return setError(check.error);
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    try {
      const { needsEmailConfirmation } = await signUpWithEmail(cleanName, cleanEmail, password);
      if (needsEmailConfirmation) setSentTo(cleanEmail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la cuenta.');
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell title="Revisa tu correo" subtitle="Ya casi terminas.">
        <Card>
          <Text style={{ fontSize: 15, color: colors.text }}>
            Te enviamos un enlace de confirmación a <Text style={{ fontWeight: '700' }}>{sentTo}</Text>. Ábrelo y
            luego vuelve aquí para iniciar sesión.
          </Text>
        </Card>
        <Button title="Ir a iniciar sesión" onPress={() => router.replace('/')} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Crea tu cuenta" subtitle="Factura, controla tu inventario y tus proveedores.">
      <Head>
        <title>Crear cuenta gratis · Tienda Factus</title>
      </Head>
      <SocialButtons />
      <Divider text="o regístrate con tu correo" />
      <Field
        label="Tu nombre"
        value={name}
        onChangeText={edit(setName)}
        placeholder="Ej: María Gómez"
        autoComplete="name"
        textContentType="name"
        maxLength={80}
      />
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
        placeholder="Mínimo 8 caracteres, con letras y números"
        autoComplete="new-password"
        textContentType="newPassword"
        passwordRules={PASSWORD_RULES}
        maxLength={PASSWORD_MAX}
      />
      {password ? <PasswordStrength check={check} /> : null}
      <PasswordField
        label="Repite la contraseña"
        value={confirm}
        onChangeText={edit(setConfirm)}
        placeholder="••••••••"
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={PASSWORD_MAX}
        error={mismatch ? 'No coincide con la contraseña.' : null}
        onSubmitEditing={onSubmit}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 14 }}>
          {error}
        </Text>
      ) : null}
      <Button title="Crear cuenta" onPress={onSubmit} loading={loading} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text style={{ color: colors.muted, fontSize: 15 }}>¿Ya tienes cuenta?</Text>
        <Link href="/" style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>
          Inicia sesión
        </Link>
      </View>
    </AuthShell>
  );
}
