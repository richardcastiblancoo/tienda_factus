import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useLayout } from '@/lib/useLayout';

import { PressableScale } from './motion';
import { makeStyles, radius, space, useColors, type Palette } from './theme';
import { ThemeToggle, type IconName } from './ui';

const FEATURES: { icon: IconName; text: string }[] = [
  { icon: 'receipt-outline', text: 'Factura en segundos, con IVA y lector de código de barras' },
  { icon: 'cube-outline', text: 'Inventario que se descuenta solo y avisa cuando algo se acaba' },
  { icon: 'people-outline', text: 'Tus proveedores y productos siempre a la mano' },
];

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { isDemo } = useAuthSession();
  const { isWide } = useLayout();
  const c = useColors();
  const s = useStyles();

  // En Android, precalentar el navegador hace más rápido el login con Google.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  const form = (
    <Animated.View entering={FadeInDown.duration(380)} style={s.inner}>
      {!isWide ? (
        <View style={s.brand}>
          <View style={s.logo}>
            <Ionicons name="storefront" size={26} color={c.onPrimary} />
          </View>
          <Text style={s.brandName}>Caja Clara</Text>
        </View>
      ) : null}
      <Text style={s.title}>{title}</Text>
      <Text style={s.subtitle}>{subtitle}</Text>
      {isDemo ? (
        <View style={s.demo}>
          <Ionicons name="flask-outline" size={16} color={c.info} />
          <Text style={s.demoText}>
            Modo demo: sin claves de Supabase. Cualquier correo y contraseña funcionan y los datos quedan en este
            dispositivo.
          </Text>
        </View>
      ) : null}
      {children}
    </Animated.View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.toggle}>
        <ThemeToggle />
      </View>
      <View style={{ flex: 1, flexDirection: isWide ? 'row' : 'column' }}>
        {isWide ? (
          <Animated.View entering={FadeInLeft.duration(450)} style={s.panel}>
            <View style={s.brand}>
              <View style={[s.logo, s.logoOnPanel]}>
                <Ionicons name="storefront" size={26} color={c.heroBg} />
              </View>
              <Text style={[s.brandName, { color: c.onPrimary }]}>Caja Clara</Text>
            </View>
            <Text style={s.panelTitle}>Tu tienda, clara y en orden.</Text>
            <View style={{ gap: space(4) }}>
              {FEATURES.map((f, i) => (
                <Animated.View key={f.text} entering={FadeInLeft.delay(200 + i * 120).duration(400)} style={s.feature}>
                  <View style={s.featureIcon}>
                    <Ionicons name={f.icon} size={20} color={c.onPrimary} />
                  </View>
                  <Text style={s.featureText}>{f.text}</Text>
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ) : null}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            {form}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

export function GoogleButton() {
  const { signInWithGoogle, googleAvailable } = useAuthSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const c = useColors();
  const s = useStyles();

  const onPress = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo entrar con Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ gap: space(2) }}>
      <PressableScale
        accessibilityRole="button"
        onPress={onPress}
        disabled={loading || !googleAvailable}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={[s.google, hovered && { backgroundColor: c.cardAlt }, { opacity: !googleAvailable || loading ? 0.55 : 1 }]}
      >
        <Ionicons name="logo-google" size={18} color="#DB4437" />
        <Text style={s.googleText}>{loading ? 'Abriendo Google…' : 'Continuar con Google'}</Text>
      </PressableScale>
      {!googleAvailable ? (
        <Text style={s.small}>Para usar Google agrega EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.</Text>
      ) : null}
      {error ? <Text style={[s.small, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

export function Divider({ text }: { text: string }) {
  const s = useStyles();
  return (
    <View style={s.divider}>
      <View style={s.line} />
      <Text style={s.dividerText}>{text}</Text>
      <View style={s.line} />
    </View>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  safe: { flex: 1, backgroundColor: c.bg },
  toggle: { position: 'absolute', top: space(4), right: space(4), zIndex: 10 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space(5) },
  inner: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space(4) },
  panel: {
    flex: 1,
    maxWidth: 560,
    backgroundColor: c.heroBg,
    padding: space(14),
    justifyContent: 'center',
    gap: space(8),
  },
  panelTitle: { fontSize: 40, lineHeight: 46, fontWeight: '800', color: c.onPrimary },
  feature: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: { flex: 1, fontSize: 16, color: c.heroMuted, lineHeight: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space(2.5), marginBottom: space(2) },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoOnPanel: { backgroundColor: c.onPrimary },
  brandName: { fontSize: 20, fontWeight: '800', color: c.text },
  title: { fontSize: 28, fontWeight: '800', color: c.text },
  subtitle: { fontSize: 15, color: c.muted, marginTop: -space(2) },
  demo: {
    flexDirection: 'row',
    gap: space(2),
    backgroundColor: c.infoSoft,
    padding: space(3),
    borderRadius: radius.md,
  },
  demoText: { flex: 1, fontSize: 13, color: c.info },
  google: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2.5),
  },
  googleText: { fontSize: 16, fontWeight: '700', color: c.text },
  small: { fontSize: 12, color: c.muted, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  line: { flex: 1, height: 1, backgroundColor: c.border },
  dividerText: { fontSize: 13, color: c.faint },
}));
