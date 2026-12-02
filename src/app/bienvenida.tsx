import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { StoreForm } from '@/components/StoreForm';
import { colors, radius, space } from '@/components/theme';
import { Button, Card, Screen, type IconName } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'people-outline', title: 'Proveedores', text: 'Guarda quién te surte y cómo contactarlo.' },
  { icon: 'cube-outline', title: 'Productos', text: 'Precios, IVA y stock, con alertas cuando se acaba.' },
  { icon: 'receipt-outline', title: 'Facturas', text: 'Vende en segundos; el inventario se descuenta solo.' },
];

/** Se muestra justo después de crear la cuenta, hasta que el tendero configure su tienda. */
export default function WelcomeScreen() {
  const { user, signOut } = useAuthSession();
  const { saveStore, avatarUrl, displayName } = useData();
  const firstName = displayName?.split(' ')[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={s.hero}>
          <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={64} style={{ marginBottom: space(2) }} />
          <Text style={s.hello}>¡Hola{firstName ? `, ${firstName}` : ''}! 👋</Text>
          <Text style={s.title}>Configuremos tu tienda</Text>
          <Text style={s.subtitle}>Con esto tendrás todo lo necesario para empezar a vender.</Text>
        </View>

        <View style={s.steps}>
          {STEPS.map((step) => (
            <View key={step.title} style={s.step}>
              <View style={s.stepIcon}>
                <Ionicons name={step.icon} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.stepTitle}>{step.title}</Text>
                <Text style={s.stepText}>{step.text}</Text>
              </View>
            </View>
          ))}
        </View>

        <Card>
          <Text style={s.cardTitle}>Datos de tu negocio</Text>
          <StoreForm defaultOwnerName={displayName} submitLabel="Empezar a vender" onSubmit={saveStore} />
        </Card>

        <Button title="Usar otra cuenta" variant="ghost" onPress={signOut} />
      </Screen>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  hero: { gap: space(1), marginTop: space(4) },
  hello: { fontSize: 16, color: colors.primary, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted },
  steps: { gap: space(2) },
  step: {
    flexDirection: 'row',
    gap: space(3),
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: space(3),
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  stepText: { fontSize: 13, color: colors.muted },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
});
