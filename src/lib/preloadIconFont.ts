import Ionicons from '@expo/vector-icons/Ionicons';
import * as Font from 'expo-font';
import { Platform } from 'react-native';

// En web, la fuente de íconos se carga con `font-display: swap` para que no frene el primer
// dibujo de la página. Los íconos la encuentran ya cargada y no la piden otra vez.
if (Platform.OS === 'web') {
  const fonts = Object.fromEntries(
    Object.entries(Ionicons.font).map(([family, uri]) => [family, { uri, display: Font.FontDisplay.SWAP }]),
  );
  void Font.loadAsync(fonts).catch(() => {});
}
