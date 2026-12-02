import { useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from './theme';

function initials(name: string | null | undefined, fallback?: string | null) {
  const source = (name || fallback || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 1);
  return letters.toUpperCase();
}

/** Foto de perfil redonda; si no hay foto (o no carga) muestra las iniciales. */
export function Avatar({
  uri,
  name,
  email,
  size = 40,
  style,
}: {
  uri: string | null | undefined;
  name?: string | null;
  email?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = Boolean(uri) && uri !== failedUri;
  const box = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[s.base, box, style]}>
      {showImage ? (
        <Image
          source={{ uri: uri! }}
          style={box}
          onError={() => setFailedUri(uri ?? null)}
          accessibilityLabel={name ? `Foto de ${name}` : 'Foto de perfil'}
        />
      ) : (
        <Text style={[s.text, { fontSize: size * 0.4 }]}>{initials(name, email)}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  base: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: { color: '#fff', fontWeight: '800' },
});
