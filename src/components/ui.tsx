import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { PressableScale } from './motion';
import { makeStyles, radius, space, useColors, useTheme, type Palette, type ThemePreference } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Contenedor con scroll; en pantallas grandes centra el contenido con un ancho máximo. */
export function Screen({
  children,
  contentStyle,
  maxWidth = 1120,
}: {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  maxWidth?: number;
}) {
  const s = useUiStyles();
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={[s.screenContent, { maxWidth }, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View entering={FadeIn.duration(220)} style={s.screenInner}>
        {children}
      </Animated.View>
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useUiStyles();
  return <View style={[s.card, style]}>{children}</View>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const c = useColors();
  const s = useUiStyles();
  const [hovered, setHovered] = useState(false);
  const palette = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary, hover: c.primary },
    secondary: { bg: c.card, fg: c.text, border: c.border, hover: c.cardAlt },
    danger: { bg: c.dangerSoft, fg: c.danger, border: c.dangerSoft, hover: c.dangerSoft },
    ghost: { bg: 'transparent', fg: c.primaryDark, border: 'transparent', hover: c.primarySoft },
  }[variant];
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        s.button,
        {
          backgroundColor: hovered && !isDisabled ? palette.hover : palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.55 : hovered && variant === 'primary' ? 0.92 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={palette.fg} /> : null}
          <Text style={[s.buttonText, { color: palette.fg }]}>{title}</Text>
        </>
      )}
    </PressableScale>
  );
}

/** Botón redondo solo con icono (barras de herramientas, cabeceras). */
export function IconButton({
  icon,
  onPress,
  label,
  tone = 'default',
  size = 40,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: 'default' | 'primary';
  size?: number;
}) {
  const c = useColors();
  const s = useUiStyles();
  const [hovered, setHovered] = useState(false);
  const primary = tone === 'primary';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      scaleTo={0.9}
      style={[
        s.iconButton,
        { width: size, height: size, borderRadius: size / 2 },
        primary ? { backgroundColor: c.primary, borderColor: c.primary } : hovered ? { backgroundColor: c.cardAlt } : null,
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={primary ? c.onPrimary : c.text} />
    </PressableScale>
  );
}

/** Cambia entre fondo claro y oscuro. */
export function ThemeToggle({ size = 40 }: { size?: number }) {
  const { scheme, toggle } = useTheme();
  return (
    <Animated.View key={scheme} entering={ZoomIn.duration(220)}>
      <IconButton
        icon={scheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
        label={scheme === 'dark' ? 'Cambiar a fondo claro' : 'Cambiar a fondo oscuro'}
        onPress={toggle}
        size={size}
      />
    </Animated.View>
  );
}

const PREFERENCES: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Claro', icon: 'sunny-outline' },
  { value: 'dark', label: 'Oscuro', icon: 'moon-outline' },
];

/** Selector de apariencia: sistema, claro u oscuro. */
export function AppearancePicker() {
  const { preference, setPreference } = useTheme();
  const c = useColors();
  const s = useUiStyles();
  return (
    <View style={s.segmented}>
      {PREFERENCES.map((option) => {
        const active = option.value === preference;
        return (
          <Pressable
            key={option.value}
            onPress={() => setPreference(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[s.segment, active && s.segmentActive]}
          >
            <Ionicons name={option.icon} size={16} color={active ? c.onPrimary : c.muted} />
            <Text style={[s.segmentText, active && { color: c.onPrimary }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type FieldProps = TextInputProps & { label: string; hint?: string; error?: string | null; right?: ReactNode };

export function Field({ label, hint, error, style, right, onFocus, onBlur, ...props }: FieldProps) {
  const c = useColors();
  const s = useUiStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <TextInput
          placeholderTextColor={c.faint}
          style={[s.input, focused && { borderColor: c.primary }, error ? { borderColor: c.danger } : null, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {right}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = (v) => String(v),
}: {
  label?: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  format?: (value: T) => string;
}) {
  const s = useUiStyles();
  return (
    <View style={s.field}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={s.chips}>
        {options.map((option) => {
          const active = option === value;
          return (
            <PressableScale
              key={String(option)}
              onPress={() => onChange(option)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              scaleTo={0.94}
              style={[s.chip, active && s.chipActive]}
            >
              <Text style={[s.chipText, active && s.chipTextActive]}>{format(option)}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const s = useUiStyles();
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {action}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  const c = useColors();
  const s = useUiStyles();
  return (
    <Animated.View entering={FadeIn.duration(300)} style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={28} color={c.primary} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyMessage}>{message}</Text>
      {action}
    </Animated.View>
  );
}

export function Badge({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'warning' | 'danger' | 'success' }) {
  const c = useColors();
  const s = useUiStyles();
  const palette = {
    neutral: { bg: c.cardAlt, fg: c.muted },
    warning: { bg: c.warningSoft, fg: c.warning },
    danger: { bg: c.dangerSoft, fg: c.danger },
    success: { bg: c.primarySoft, fg: c.primaryDark },
  }[tone];
  return (
    <View style={[s.badge, { backgroundColor: palette.bg }]}>
      <Text style={[s.badgeText, { color: palette.fg }]}>{text}</Text>
    </View>
  );
}

/** Botón flotante para "agregar" en las listas. */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  const s = useUiStyles();
  return (
    <Animated.View entering={ZoomIn.delay(150).springify().damping(16)} style={s.fabWrap}>
      <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.fab} scaleTo={0.94}>
        <Ionicons name="add" size={22} color={c.onPrimary} />
        <Text style={s.fabText}>{label}</Text>
      </PressableScale>
    </Animated.View>
  );
}

export function Loading() {
  const c = useColors();
  const s = useUiStyles();
  return (
    <View style={s.center}>
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

/** Alert.alert no funciona en web; estas funciones sirven en ambos. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export function confirmAction(title: string, message: string, confirmText = 'Sí, continuar'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export const useUiStyles = makeStyles((c: Palette) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  screenContent: { width: '100%', alignSelf: 'center', padding: space(4), paddingBottom: space(10) },
  screenInner: { gap: space(4) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg },
  card: {
    backgroundColor: c.card,
    borderRadius: radius.lg,
    padding: space(4),
    borderWidth: 1,
    borderColor: c.border,
    gap: space(3),
  },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: c.cardAlt,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: space(2.5),
    borderRadius: radius.sm,
  },
  segmentActive: { backgroundColor: c.primary },
  segmentText: { fontSize: 14, fontWeight: '700', color: c.muted },
  field: { gap: space(1.5) },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  label: { fontSize: 14, fontWeight: '600', color: c.text },
  input: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space(3.5),
    fontSize: 16,
    color: c.text,
    backgroundColor: c.card,
  },
  hint: { fontSize: 12, color: c.muted },
  error: { fontSize: 12, color: c.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  chip: {
    paddingHorizontal: space(3.5),
    paddingVertical: space(2),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
  },
  chipActive: { backgroundColor: c.primary, borderColor: c.primary },
  chipText: { fontSize: 14, color: c.text, fontWeight: '600' },
  chipTextActive: { color: c.onPrimary },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(2) },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: c.text, flexShrink: 1 },
  empty: { alignItems: 'center', padding: space(8), gap: space(2) },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space(2),
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: c.text, textAlign: 'center' },
  emptyMessage: { fontSize: 14, color: c.muted, textAlign: 'center', marginBottom: space(3), maxWidth: 320 },
  badge: { paddingHorizontal: space(2), paddingVertical: 2, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  fabWrap: { position: 'absolute', right: space(5), bottom: space(5) },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    backgroundColor: c.primary,
    paddingHorizontal: space(5),
    height: 52,
    borderRadius: 26,
    shadowColor: c.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  fabText: { color: c.onPrimary, fontSize: 16, fontWeight: '800' },
  listContent: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: space(4), gap: space(2.5), paddingBottom: 120 },
}));
