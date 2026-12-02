import Head from 'expo-router/head';
import { Link } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthShell, Divider, GoogleButton } from '@/components/AuthShell';
import { useColors } from '@/components/theme';
import { Button, Field } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { signInWithEmail } = useAuthSession();
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!email.includes('@')) return setError('Escribe un correo válido.');
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.');
    setLoading(true);
    try {
      await signInWithEmail(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Bienvenido de nuevo" subtitle="Entra para manejar las ventas de tu tienda.">
      <Head>
        <title>Iniciar sesión · Tienda Factus</title>
      </Head>
      <GoogleButton />
      <Divider text="o con tu correo" />
      <Field
        label="Correo"
        value={email}
        onChangeText={setEmail}
        placeholder="tienda@correo.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        onSubmitEditing={onSubmit}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 14 }}>{error}</Text> : null}
      <Button title="Iniciar sesión" onPress={onSubmit} loading={loading} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text style={{ color: colors.muted, fontSize: 15 }}>¿No tienes cuenta?</Text>
        <Link href="/registro" style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>
          Crear cuenta
        </Link>
      </View>
    </AuthShell>
  );
}
