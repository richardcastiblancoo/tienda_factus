import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { StoreForm } from '@/components/StoreForm';
import { Appear } from '@/components/motion';
import { makeStyles, radius, space, useColors, type Palette } from '@/components/theme';
import { Button, Card, Screen, ThemeToggle, type IconName } from '@/components/ui';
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
  const colors = useColors();
  const s = useStyles();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen maxWidth={600}>
        <Appear index={0} style={s.hero}>
          <View style={s.heroTop}>
            <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={64} />
            <ThemeToggle />
          </View>
          <Text style={s.hello}>¡Hola{firstName ? `, ${firstName}` : ''}! 👋</Text>
          <Text style={s.title}>Configuremos tu tienda</Text>
          <Text style={s.subtitle}>Con esto tendrás todo lo necesario para empezar a vender.</Text>
        </Appear>

        <View style={s.steps}>
          {STEPS.map((step, i) => (
            <Appear key={step.title} index={i + 1} style={s.step}>
              <View style={s.stepIcon}>
                <Ionicons name={step.icon} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.stepTitle}>{step.title}</Text>
                <Text style={s.stepText}>{step.text}</Text>
              </View>
            </Appear>
          ))}
        </View>

        <Appear index={4}>
          <Card>
            <Text style={s.cardTitle}>Datos de tu negocio</Text>
            <StoreForm defaultOwnerName={displayName} submitLabel="Empezar a vender" onSubmit={saveStore} />
          </Card>
        </Appear>

        <Button title="Usar otra cuenta" variant="ghost" onPress={signOut} />
      </Screen>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  hero: { gap: space(1), marginTop: space(4) },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(2) },
  hello: { fontSize: 16, color: c.primary, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', color: c.text },
  subtitle: { fontSize: 15, color: c.muted },
  steps: { gap: space(2) },
  step: {
    flexDirection: 'row',
    gap: space(3),
    alignItems: 'center',
    backgroundColor: c.card,
    borderRadius: radius.md,
    padding: space(3),
    borderWidth: 1,
    borderColor: c.border,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontSize: 15, fontWeight: '700', color: c.text },
  stepText: { fontSize: 13, color: c.muted },
  cardTitle: { fontSize: 18, fontWeight: '800', color: c.text },
}));
