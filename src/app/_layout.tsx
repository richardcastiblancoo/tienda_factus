import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/components/theme';
import { Button, Loading } from '@/components/ui';
import { AuthProvider, useAuthSession } from '@/lib/auth/AuthProvider';
import { DataProvider, useData } from '@/lib/data/DataProvider';
import { env } from '@/lib/env';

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
      <StatusBar style="dark" />
      {env.clerkEnabled ? (
        <ClerkProvider publishableKey={env.clerkPublishableKey} tokenCache={tokenCache}>
          {tree}
        </ClerkProvider>
      ) : (
        tree
      )}
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const auth = useAuthSession();
  const data = useData();

  const signedIn = auth.status === 'signedIn';
  const dataLoading = signedIn && (data.status === 'idle' || data.status === 'loading');
  const hasStore = Boolean(data.store);

  // Hasta saber quién está conectado (y si ya tiene tienda) no se montan las rutas:
  // así un enlace directo como /producto/123 no se pierde por una redirección temprana.
  if (auth.status === 'loading' || dataLoading) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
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
        <View style={[StyleSheet.absoluteFill, overlay.box]}>
          <Text style={overlay.title}>No pudimos cargar tus datos</Text>
          <Text style={overlay.message}>{data.error}</Text>
          <Text style={overlay.message}>
            Revisa tu conexión y que hayas ejecutado supabase/schema.sql en tu proyecto de Supabase.
          </Text>
          <Button title="Reintentar" icon="refresh" onPress={() => data.refresh()} />
          <Button title="Cerrar sesión" variant="ghost" onPress={() => auth.signOut()} />
        </View>
      ) : null}
    </View>
  );
}

const overlay = StyleSheet.create({
  box: { backgroundColor: colors.bg, padding: 24, justifyContent: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center' },
  message: { fontSize: 14, color: colors.muted, textAlign: 'center' },
});
