import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuthSession } from '@/lib/auth/AuthProvider';

import { colors, radius, space } from './theme';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { isDemo } = useAuthSession();

  // En Android, precalentar el navegador hace más rápido el login con Google.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.inner}>
            <View style={s.brand}>
              <View style={s.logo}>
                <Ionicons name="storefront" size={26} color="#fff" />
              </View>
              <Text style={s.brandName}>Caja Clara</Text>
            </View>
            <Text style={s.title}>{title}</Text>
            <Text style={s.subtitle}>{subtitle}</Text>
            {isDemo ? (
              <View style={s.demo}>
                <Ionicons name="flask-outline" size={16} color={colors.info} />
                <Text style={s.demoText}>
                  Modo demo: sin claves de Supabase. Cualquier correo y contraseña funcionan y los datos quedan en
                  este dispositivo.
                </Text>
              </View>
            ) : null}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function GoogleButton() {
  const { signInWithGoogle, googleAvailable } = useAuthSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={loading || !googleAvailable}
        style={({ pressed }) => [s.google, { opacity: !googleAvailable || loading ? 0.55 : pressed ? 0.85 : 1 }]}
      >
        <Ionicons name="logo-google" size={18} color="#DB4437" />
        <Text style={s.googleText}>{loading ? 'Abriendo Google…' : 'Continuar con Google'}</Text>
      </Pressable>
      {!googleAvailable ? (
        <Text style={s.small}>Para usar Google agrega EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.</Text>
      ) : null}
      {error ? <Text style={[s.small, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export function Divider({ text }: { text: string }) {
  return (
    <View style={s.divider}>
      <View style={s.line} />
      <Text style={s.dividerText}>{text}</Text>
      <View style={s.line} />
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space(5) },
  inner: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: space(4) },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space(2.5), marginBottom: space(2) },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 20, fontWeight: '800', color: colors.text },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: -space(2) },
  demo: {
    flexDirection: 'row',
    gap: space(2),
    backgroundColor: colors.infoSoft,
    padding: space(3),
    borderRadius: radius.md,
  },
  demoText: { flex: 1, fontSize: 13, color: colors.info },
  google: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2.5),
  },
  googleText: { fontSize: 16, fontWeight: '700', color: colors.text },
  small: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 13, color: colors.faint },
});
