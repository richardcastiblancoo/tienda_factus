import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

export type Scheme = 'light' | 'dark';
export type ThemePreference = 'system' | Scheme;

export type Palette = {
  scheme: Scheme;
  bg: string;
  card: string;
  /** Fondo secundario dentro de tarjetas (fichas de producto, filas). */
  cardAlt: string;
  text: string;
  muted: string;
  faint: string;
  border: string;
  primary: string;
  /** Verde fuerte para textos de marca sobre fondos claros/oscuros. */
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  heroBg: string;
  heroMuted: string;
  backdrop: string;
  shadow: string;
};

export const lightPalette: Palette = {
  scheme: 'light',
  bg: '#F4F6F5',
  card: '#FFFFFF',
  cardAlt: '#F4F6F5',
  text: '#14201C',
  muted: '#5F6B66',
  faint: '#8C9893',
  border: '#E1E6E3',
  primary: '#0E7A5F',
  primaryDark: '#095C47',
  primarySoft: '#E3F3EE',
  onPrimary: '#FFFFFF',
  danger: '#C2410C',
  dangerSoft: '#FDEDE4',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  info: '#1D4ED8',
  infoSoft: '#E5EDFF',
  heroBg: '#0E7A5F',
  heroMuted: '#CDEBE1',
  backdrop: 'rgba(10, 20, 16, 0.55)',
  shadow: '#000000',
};

export const darkPalette: Palette = {
  scheme: 'dark',
  bg: '#0B1210',
  card: '#141D1A',
  cardAlt: '#1B2622',
  text: '#E6EEEB',
  muted: '#A0AEA8',
  faint: '#6E7D77',
  border: '#26332F',
  primary: '#1F9B78',
  primaryDark: '#6FD8B8',
  primarySoft: '#133A30',
  // Texto oscuro sobre el verde: el blanco solo daba 3.5:1 de contraste (WCAG pide 4.5:1).
  onPrimary: '#04211A',
  danger: '#FF8A5C',
  dangerSoft: '#3B1F15',
  warning: '#FBBF4D',
  warningSoft: '#3A2D10',
  info: '#8AB0FF',
  infoSoft: '#17223B',
  heroBg: '#0F5C48',
  heroMuted: '#A9DCCB',
  backdrop: 'rgba(0, 0, 0, 0.65)',
  shadow: '#000000',
};

export const radius = { sm: 10, md: 14, lg: 20 };
export const space = (n: number) => n * 4;

type ThemeContextValue = {
  scheme: Scheme;
  preference: ThemePreference;
  colors: Palette;
  setPreference: (preference: ThemePreference) => void;
  /** Alterna entre claro y oscuro (deja de seguir al sistema). */
  toggle: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'cajaclara:theme';

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') setPreferenceState(saved);
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      preference,
      colors: scheme === 'dark' ? darkPalette : lightPalette,
      setPreference,
      toggle: () => setPreference(scheme === 'dark' ? 'light' : 'dark'),
    }),
    [scheme, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de <AppThemeProvider>');
  return ctx;
}

export const useColors = () => useTheme().colors;

/**
 * Crea estilos que dependen del tema. Se generan una vez por paleta (claro y oscuro)
 * y el hook devuelve los del tema activo.
 */
type NamedStyles = { [key: string]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles>(
  // Mismo patrón que StyleSheet.create: conserva valores como 'center' o '800' sin ensancharlos a string.
  factory: (c: Palette) => T & NamedStyles,
) {
  const light = StyleSheet.create(factory(lightPalette)) as Readonly<T>;
  const dark = StyleSheet.create(factory(darkPalette)) as Readonly<T>;
  return function useStyles(): Readonly<T> {
    return useTheme().scheme === 'dark' ? dark : light;
  };
}
