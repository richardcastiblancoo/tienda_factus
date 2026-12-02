import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Appear } from '@/components/motion';
import { ProfileHeader } from '@/components/ProfileHeader';
import { makeStyles, space, useColors, type Palette } from '@/components/theme';
import { AppearancePicker, Button, Card, Screen, SectionTitle, confirmAction, type IconName } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';

export default function AccountScreen() {
  const { signOut, isDemo } = useAuthSession();
  const { store } = useData();
  const c = useColors();

  const onSignOut = async () => {
    if (await confirmAction('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión')) await signOut();
  };

  return (
    <Screen maxWidth={720}>
      <Appear index={0}>
        <Card style={{ paddingVertical: space(6) }}>
          <ProfileHeader />
        </Card>
      </Appear>

      <Appear index={1}>
        <Card style={{ gap: 0, paddingVertical: space(1) }}>
          <Row icon="person-outline" title="Mi perfil" subtitle="Nombre y foto" href="/perfil" />
          <Divider />
          <Row
            icon="storefront-outline"
            title={store?.name ?? 'Mi tienda'}
            subtitle={[store?.nit && `NIT ${store.nit}`, store?.address].filter(Boolean).join(' · ') || 'Datos de la tienda'}
            href="/tienda"
          />
        </Card>
      </Appear>

      <Appear index={2}>
        <Card>
          <SectionTitle>Apariencia</SectionTitle>
          <Text style={{ color: c.muted, marginTop: -space(2) }}>Elige fondo claro, oscuro o el mismo del sistema.</Text>
          <AppearancePicker />
        </Card>
      </Appear>

      {isDemo ? (
        <Appear index={3}>
          <Card style={{ backgroundColor: c.infoSoft, borderColor: c.infoSoft }}>
            <Text style={{ color: c.info, fontWeight: '700' }}>Estás en modo demo</Text>
            <Text style={{ color: c.info }}>
              Agrega tus claves de Supabase y Clerk en .env.local para guardar los datos en la nube.
            </Text>
          </Card>
        </Appear>
      ) : null}

      <Appear index={4}>
        <Button title="Cerrar sesión" icon="log-out-outline" variant="danger" onPress={onSignOut} />
      </Appear>
    </Screen>
  );
}

function Divider() {
  const s = useStyles();
  return <View style={s.divider} />;
}

function Row({ icon, title, subtitle, href }: { icon: IconName; title: string; subtitle: string; href: Href }) {
  const c = useColors();
  const s = useStyles();
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      style={({ pressed }) => [s.row, hovered && s.rowHover, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(href)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={22} color={c.primary} />
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{title}</Text>
        <Text style={s.rowSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.faint} />
    </Pressable>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3), paddingHorizontal: space(1), borderRadius: 10 },
  rowHover: { backgroundColor: c.cardAlt },
  rowTitle: { fontSize: 16, fontWeight: '700', color: c.text },
  rowSub: { fontSize: 13, color: c.muted },
  divider: { height: 1, backgroundColor: c.border },
}));
