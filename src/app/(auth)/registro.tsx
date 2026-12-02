import Head from 'expo-router/head';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthShell, Divider, GoogleButton } from '@/components/AuthShell';
import { useColors } from '@/components/theme';
import { Button, Card, Field } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';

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

  const onSubmit = async () => {
    setError(null);
    if (name.trim().length < 2) return setError('Escribe tu nombre.');
    if (!email.includes('@')) return setError('Escribe un correo válido.');
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    try {
      const { needsEmailConfirmation } = await signUpWithEmail(name, email, password);
      if (needsEmailConfirmation) setSentTo(email.trim());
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
      <GoogleButton />
      <Divider text="o regístrate con tu correo" />
      <Field label="Tu nombre" value={name} onChangeText={setName} placeholder="Ej: María Gómez" autoComplete="name" />
      <Field
        label="Correo"
        value={email}
        onChangeText={setEmail}
        placeholder="tienda@correo.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="Mínimo 6 caracteres"
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Field
        label="Repite la contraseña"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="••••••••"
        secureTextEntry
        autoComplete="new-password"
        onSubmitEditing={onSubmit}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 14 }}>{error}</Text> : null}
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
