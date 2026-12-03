import { Platform } from 'react-native';

import type { PickedImage } from './data/types';

/**
 * Abre la galería para elegir la foto de perfil.
 * En el teléfono se recorta cuadrada y se comprime a JPEG; en web se usa el archivo tal cual.
 * Devuelve null si el usuario cancela.
 */
export async function pickProfilePhoto(): Promise<PickedImage | null> {
  // Se carga solo al elegir una foto, para no sumarlo al JavaScript inicial.
  const ImagePicker = await import('expo-image-picker');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
    base64: true,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (!asset?.base64) throw new Error('No se pudo leer la imagen.');
  // En iOS/Android el base64 siempre es JPEG; en web es el archivo original.
  const mimeType = Platform.OS === 'web' ? (asset.mimeType ?? 'image/jpeg') : 'image/jpeg';
  return { base64: asset.base64, mimeType };
}
