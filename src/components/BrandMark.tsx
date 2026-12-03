import { Image, type ImageStyle, type StyleProp } from 'react-native';

// Ícono de Tienda Factus en 144 px (3x del tamaño más grande que se usa): pesa ~11 KB
// en vez de los ~280 KB de splash-icon.png, que es de 1024 px.
const ICON = require('../../assets/images/brand-mark.png');

export function BrandMark({ size = 44, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={ICON} style={[{ width: size, height: size }, style]} accessibilityLabel="Tienda Factus" />;
}
