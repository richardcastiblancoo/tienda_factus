import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, space, type Palette } from './theme';

type Tone = 'success' | 'error' | 'info';

type ToastInput = {
  message: string;
  tone?: Tone;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastState = ToastInput & { id: number };

const ToastContext = createContext<{ show: (toast: ToastInput) => void } | null>(null);

const ICONS = { success: 'checkmark-circle', error: 'alert-circle', info: 'information-circle' } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const insets = useSafeAreaInsets();
  const s = useStyles();

  const show = useCallback((input: ToastInput) => setToast({ tone: 'success', ...input, id: Date.now() }), []);

  // Se oculta solo; con botón de acción se queda un poco más.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.actionLabel ? 4500 : 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => ({ show }), [show]);
  const tone = toast?.tone ?? 'success';

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="box-none" style={[s.host, { top: insets.top + space(2) }]}>
        {toast ? (
          <Animated.View key={toast.id} entering={FadeInUp.springify().damping(18)} exiting={FadeOutUp.duration(180)} style={[s.toast, s[tone]]}>
            <Ionicons name={ICONS[tone]} size={20} color={s[`${tone}Icon`].color} />
            <Text style={s.message} numberOfLines={2}>
              {toast.message}
            </Text>
            {toast.actionLabel ? (
              <Pressable
                onPress={() => {
                  setToast(null);
                  toast.onAction?.();
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={s.action}>{toast.actionLabel}</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}

const useStyles = makeStyles((c: Palette) => ({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space(4), zIndex: 1000 },
  toast: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2.5),
    paddingVertical: space(3),
    paddingHorizontal: space(4),
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: c.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  success: { backgroundColor: c.card, borderColor: c.primary },
  error: { backgroundColor: c.card, borderColor: c.danger },
  info: { backgroundColor: c.card, borderColor: c.info },
  successIcon: { color: c.primary },
  errorIcon: { color: c.danger },
  infoIcon: { color: c.info },
  message: { flex: 1, fontSize: 15, fontWeight: '600', color: c.text },
  action: { fontSize: 15, fontWeight: '800', color: c.primaryDark },
}));
