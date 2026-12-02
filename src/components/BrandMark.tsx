import { Image, type ImageStyle, type StyleProp } from 'react-native';

// Ícono de Tienda Factus (versión redondeada, generada desde assets/icon.svg).
const ICON = require('../../assets/splash-icon.png');

export function BrandMark({ size = 44, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={ICON} style={[{ width: size, height: size }, style]} accessibilityLabel="Tienda Factus" />;
}
