import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space } from '@/components/theme';
import { Badge, Button, Card, Screen, confirmAction } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';

const PROVIDER_LABEL = { email: 'Correo (Supabase)', google: 'Google (Clerk)', demo: 'Modo demo' } as const;

export default function AccountScreen() {
  const { user, signOut, isDemo } = useAuthSession();
  const { store } = useData();

  const onSignOut = async () => {
    if (await confirmAction('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión')) await signOut();
  };

  return (
    <Screen>
      <Card style={{ alignItems: 'center' }}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{(user?.name ?? user?.email ?? '?').slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={s.name}>{user?.name ?? 'Tendero'}</Text>
        <Text style={s.email}>{user?.email}</Text>
        {user ? <Badge text={PROVIDER_LABEL[user.provider]} tone="success" /> : null}
      </Card>

      <Card>
        <Pressable style={s.row} onPress={() => router.push('/tienda')} accessibilityRole="button">
          <Ionicons name="storefront-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>{store?.name}</Text>
            <Text style={s.rowSub}>{[store?.nit && `NIT ${store.nit}`, store?.address].filter(Boolean).join(' · ') || 'Datos de la tienda'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.faint} />
        </Pressable>
      </Card>

      {isDemo ? (
        <Card style={{ backgroundColor: colors.infoSoft, borderColor: colors.infoSoft }}>
          <Text style={{ color: colors.info, fontWeight: '700' }}>Estás en modo demo</Text>
          <Text style={{ color: colors.info }}>
            Agrega tus claves de Supabase y Clerk en .env.local para guardar los datos en la nube.
          </Text>
        </Card>
      ) : null}

      <Button title="Cerrar sesión" icon="log-out-outline" variant="danger" onPress={onSignOut} />
    </Screen>
  );
}

const s = StyleSheet.create({
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '800', color: colors.text },
  email: { fontSize: 14, color: colors.muted, marginTop: -space(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 13, color: colors.muted },
});
