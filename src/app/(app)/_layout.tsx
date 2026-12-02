import { Stack } from 'expo-router';

import { colors } from '@/components/theme';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerStyle: { backgroundColor: colors.card },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="factura/nueva" options={{ title: 'Nueva factura', presentation: 'modal' }} />
      <Stack.Screen name="factura/[id]" options={{ title: 'Factura' }} />
      <Stack.Screen name="producto/[id]" options={{ title: 'Producto' }} />
      <Stack.Screen name="proveedor/[id]" options={{ title: 'Proveedor' }} />
      <Stack.Screen name="tienda" options={{ title: 'Datos de la tienda' }} />
      <Stack.Screen name="perfil" options={{ title: 'Mi perfil' }} />
    </Stack>
  );
}
