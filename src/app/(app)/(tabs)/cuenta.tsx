import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProfileHeader } from '@/components/ProfileHeader';
import { colors, space } from '@/components/theme';
import { Button, Card, Screen, confirmAction, type IconName } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';

export default function AccountScreen() {
  const { signOut, isDemo } = useAuthSession();
  const { store } = useData();

  const onSignOut = async () => {
    if (await confirmAction('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión')) await signOut();
  };

  return (
    <Screen>
      <Card style={{ paddingVertical: space(6) }}>
        <ProfileHeader />
      </Card>

      <Card style={{ gap: 0, paddingVertical: space(1) }}>
        <Row icon="person-outline" title="Mi perfil" subtitle="Nombre y foto" href="/perfil" />
        <View style={s.divider} />
        <Row
          icon="storefront-outline"
          title={store?.name ?? 'Mi tienda'}
          subtitle={[store?.nit && `NIT ${store.nit}`, store?.address].filter(Boolean).join(' · ') || 'Datos de la tienda'}
          href="/tienda"
        />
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

function Row({ icon, title, subtitle, href }: { icon: IconName; title: string; subtitle: string; href: Href }) {
  return (
    <Pressable
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(href)}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{title}</Text>
        <Text style={s.rowSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3) },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 13, color: colors.muted },
  divider: { height: 1, backgroundColor: colors.border },
});
