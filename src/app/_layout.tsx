import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/Toast';
import { AppThemeProvider, makeStyles, useTheme, type Palette } from '@/components/theme';
import { Button, Loading } from '@/components/ui';
import { AuthProvider, useAuthSession } from '@/lib/auth/AuthProvider';
import { DataProvider, useData } from '@/lib/data/DataProvider';
import { env } from '@/lib/env';
import '@/lib/preloadIconFont';

export default function RootLayout() {
  const tree = (
    <AuthProvider>
      <DataProvider>
        <RootNavigator />
      </DataProvider>
    </AuthProvider>
  );

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <ThemedShell>
          {/* prefetchUI={false}: la app no usa los componentes visuales de Clerk, así que no se
              descarga su interfaz (ni Stripe, que esta trae). */}
          {env.clerkEnabled ? (
            <ClerkProvider publishableKey={env.clerkPublishableKey} tokenCache={tokenCache} prefetchUI={false}>
              {tree}
            </ClerkProvider>
          ) : (
            tree
          )}
        </ThemedShell>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

/** Aplica el tema a la navegación, la barra de estado y (en web) al fondo de la página. */
function ThemedShell({ children }: { children: ReactNode }) {
  const { scheme, colors: c } = useTheme();

  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: c.primary, background: c.bg, card: c.card, text: c.text, border: c.border, notification: c.danger },
    };
  }, [scheme, c]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.body.style.backgroundColor = c.bg;
    document.documentElement.style.colorScheme = scheme;
  }, [scheme, c]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ToastProvider>{children}</ToastProvider>
    </NavigationThemeProvider>
  );
}

function RootNavigator() {
  const auth = useAuthSession();
  const data = useData();
  const { colors: c } = useTheme();
  const s = useStyles();

  const signedIn = auth.status === 'signedIn';
  const dataLoading = signedIn && (data.status === 'idle' || data.status === 'loading');
  const hasStore = Boolean(data.store);

  // Hasta saber quién está conectado (y si ya tiene tienda) no se montan las rutas:
  // así un enlace directo como /producto/123 no se pierde por una redirección temprana.
  if (auth.status === 'loading' || dataLoading) return <Loading />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'fade' }}>
        {/* Sin sesión: login y registro */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Cuenta nueva: primero se configura la tienda */}
        <Stack.Protected guard={signedIn && !hasStore}>
          <Stack.Screen name="bienvenida" />
        </Stack.Protected>
        {/* Tendero con tienda: la app completa */}
        <Stack.Protected guard={signedIn && hasStore}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Screen name="sso-callback" />
      </Stack>

      {signedIn && data.status === 'error' ? (
        <View style={[StyleSheet.absoluteFill, s.box]}>
          <Text style={s.title}>No pudimos cargar tus datos</Text>
          <Text style={s.message}>{data.error}</Text>
          <Text style={s.message}>
            Revisa tu conexión y que hayas ejecutado supabase/schema.sql en tu proyecto de Supabase.
          </Text>
          <Button title="Reintentar" icon="refresh" onPress={() => data.refresh()} />
          <Button title="Cerrar sesión" variant="ghost" onPress={() => auth.signOut()} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  box: { backgroundColor: c.bg, padding: 24, justifyContent: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '800', color: c.text, textAlign: 'center' },
  message: { fontSize: 14, color: c.muted, textAlign: 'center' },
}));
