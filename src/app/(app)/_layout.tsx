import { Stack } from 'expo-router';

import { useColors } from '@/components/theme';

export default function AppLayout() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerTintColor: c.primaryDark,
        headerTitleStyle: { color: c.text, fontWeight: '700' },
        headerStyle: { backgroundColor: c.card },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
        headerBackButtonDisplayMode: 'minimal',
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="factura/nueva"
        options={{ title: 'Nueva factura', presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="factura/[id]" options={{ title: 'Factura' }} />
      <Stack.Screen name="producto/[id]" options={{ title: 'Producto' }} />
      <Stack.Screen name="proveedor/[id]" options={{ title: 'Proveedor' }} />
      <Stack.Screen name="tienda" options={{ title: 'Datos de la tienda' }} />
      <Stack.Screen name="perfil" options={{ title: 'Mi perfil' }} />
    </Stack>
  );
}
