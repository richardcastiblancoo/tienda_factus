import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInLeft,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthSession } from '@/lib/auth/AuthProvider';
import { isCancelled } from '@/lib/auth/errors';
import type { SocialProvider } from '@/lib/auth/types';
import { useLayout } from '@/lib/useLayout';

import { BrandMark } from './BrandMark';
import { PressableScale } from './motion';
import { makeStyles, radius, space, useColors, type Palette } from './theme';
import { ThemeToggle, type IconName } from './ui';

// Tienda de barrio con una factura (fuente editable: assets/illustrations/login-tienda.svg).
const ILLUSTRATION = require('../../assets/images/login-tienda.png');

// Panel de la izquierda: índigo profundo con brillos violeta y verde (igual en tema claro y oscuro).
const PANEL = {
  base: '#1E1B4B',
  background:
    'radial-gradient(circle at 88% 6%, rgba(139,92,246,0.45) 0%, rgba(139,92,246,0) 42%), ' +
    'radial-gradient(circle at 8% 96%, rgba(16,185,129,0.26) 0%, rgba(16,185,129,0) 38%), ' +
    'linear-gradient(160deg, #1E1B4B 0%, #312E81 55%, #4338CA 100%)',
  text: '#FFFFFF',
  muted: '#C7D2FE',
  chip: 'rgba(255,255,255,0.12)',
};

const FEATURES: { icon: IconName; text: string }[] = [
  { icon: 'receipt-outline', text: 'Factura en segundos, con IVA y lector de código de barras' },
  { icon: 'cube-outline', text: 'Inventario que se descuenta solo y avisa cuando algo se acaba' },
  { icon: 'shield-checkmark-outline', text: 'Tus datos protegidos: cada tienda solo ve su información' },
];

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { isDemo } = useAuthSession();
  const { isWide } = useLayout();
  const c = useColors();
  const s = useStyles();

  // En Android, precalentar el navegador hace más rápido el login con Google y Apple.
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
          <BrandMark size={44} />
          <Text style={s.brandName}>Tienda Factus</Text>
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
        {isWide ? <BrandPanel /> : null}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            {form}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/** Panel de marca (solo en pantallas anchas): ilustración de la tienda y lo que hace la app. */
function BrandPanel() {
  const { height } = useLayout();
  const s = useStyles();
  const reduceMotion = useReducedMotion();
  // La ilustración se ajusta a la altura de la ventana para que todo quepa sin desplazarse.
  const artHeight = Math.round(Math.max(170, Math.min(400, height - 450)));
  const showFeatures = height >= 640;

  // Flota suavemente, como un cartel colgado.
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    float.set(withRepeat(withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [float, reduceMotion]);
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * float.get() }] }));

  return (
    <Animated.View entering={FadeInLeft.duration(450)} style={s.panel}>
      <View style={s.brand}>
        <BrandMark size={46} />
        <Text style={[s.brandName, { color: PANEL.text }]}>Tienda Factus</Text>
      </View>
      <Animated.View entering={FadeIn.delay(150).duration(600)} style={floatStyle}>
        <Animated.Image
          source={ILLUSTRATION}
          resizeMode="contain"
          style={{ width: '100%', height: artHeight }}
          accessibilityLabel="Ilustración de una tienda de barrio con una factura"
        />
      </Animated.View>
      <View style={{ gap: space(4) }}>
        <Text style={s.panelTitle}>Factura y controla tu tienda en un solo lugar.</Text>
        {showFeatures
          ? FEATURES.map((f, i) => (
              <Animated.View key={f.text} entering={FadeInLeft.delay(250 + i * 120).duration(400)} style={s.feature}>
                <View style={s.featureIcon}>
                  <Ionicons name={f.icon} size={18} color={PANEL.text} />
                </View>
                <Text style={s.featureText}>{f.text}</Text>
              </Animated.View>
            ))
          : null}
      </View>
    </Animated.View>
  );
}

const SOCIAL_LABEL: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };
// En iPhone, Apple va primero (así lo recomienda Apple); en lo demás, Google.
const SOCIAL_ORDER: SocialProvider[] = Platform.OS === 'ios' ? ['apple', 'google'] : ['google', 'apple'];

/** Botones para entrar con Google o Apple (ambos pasan por Clerk). */
export function SocialButtons() {
  const { signInWithSocial, socialAvailable } = useAuthSession();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const c = useColors();
  const s = useStyles();

  const start = async (provider: SocialProvider) => {
    setError(null);
    setPending(provider);
    try {
      await signInWithSocial(provider);
    } catch (e) {
      // Cerrar la ventana de Google/Apple no es un error.
      if (!isCancelled(e)) setError(e instanceof Error ? e.message : `No se pudo entrar con ${SOCIAL_LABEL[provider]}.`);
    } finally {
      setPending(null);
    }
  };

  return (
    <View style={{ gap: space(3) }}>
      {SOCIAL_ORDER.map((provider) => (
        <SocialButton
          key={provider}
          provider={provider}
          loading={pending === provider}
          disabled={!socialAvailable || pending !== null}
          onPress={() => void start(provider)}
        />
      ))}
      {!socialAvailable ? (
        <Text style={s.small}>Para usar Google y Apple agrega EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.</Text>
      ) : null}
      {error ? <Text style={[s.small, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

function SocialButton({
  provider,
  loading,
  disabled,
  onPress,
}: {
  provider: SocialProvider;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const s = useStyles();
  const [hovered, setHovered] = useState(false);
  const label = SOCIAL_LABEL[provider];
  const apple = provider === 'apple';
  // Apple pide su botón negro sobre fondo claro y blanco sobre fondo oscuro.
  const dark = c.scheme === 'dark';
  const appleBg = dark ? (hovered ? '#E8E8ED' : '#FFFFFF') : hovered ? '#2A2A2E' : '#000000';
  const appleFg = dark ? '#000000' : '#FFFFFF';
  const fg = apple ? appleFg : c.text;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Continuar con ${label}`}
      accessibilityState={{ disabled, busy: loading }}
      onPress={onPress}
      disabled={disabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        s.social,
        apple ? { backgroundColor: appleBg, borderColor: appleBg } : hovered && !disabled ? { backgroundColor: c.cardAlt } : null,
        { opacity: disabled && !loading ? 0.55 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Ionicons name={apple ? 'logo-apple' : 'logo-google'} size={apple ? 21 : 18} color={apple ? appleFg : '#DB4437'} />
      )}
      <Text style={[s.socialText, { color: fg }]}>{loading ? `Abriendo ${label}…` : `Continuar con ${label}`}</Text>
    </PressableScale>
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
    backgroundColor: PANEL.base,
    backgroundImage: PANEL.background,
    paddingHorizontal: space(10),
    paddingVertical: space(10),
    justifyContent: 'center',
    gap: space(6),
    overflow: 'hidden',
  },
  panelTitle: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: PANEL.text },
  feature: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: PANEL.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: { flex: 1, fontSize: 15, color: PANEL.muted, lineHeight: 21 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space(2.5), marginBottom: space(2) },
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
  social: {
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
  socialText: { fontSize: 16, fontWeight: '700', color: c.text },
  small: { fontSize: 12, color: c.muted, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  line: { flex: 1, height: 1, backgroundColor: c.border },
  dividerText: { fontSize: 13, color: c.muted },
}));
