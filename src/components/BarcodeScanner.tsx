import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from './theme';
import { Button } from './ui';

/** Códigos de productos (EAN/UPC de supermercado), Code 128/39 y QR. */
const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar', 'qr'];

export type ScanFeedback = { ok: boolean; message: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Recibe el código leído; puede devolver un mensaje para mostrar sobre la cámara. */
  onScan: (code: string) => ScanFeedback | void;
  /** Sigue escaneando después de cada lectura (para facturar varios productos). */
  continuous?: boolean;
  title?: string;
};

export function BarcodeScanner({ visible, onClose, onScan, continuous = false, title = 'Escanear código' }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [feedback, setFeedback] = useState<(ScanFeedback & { id: number }) | null>(null);
  const insets = useSafeAreaInsets();
  // Evita leer el mismo código varias veces seguidas mientras sigue frente a la cámara.
  const lastScan = useRef({ code: '', at: 0 });

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 1600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleScan = (result: BarcodeScanningResult) => {
    const code = result.data?.trim();
    if (!code) return;
    const now = Date.now();
    if (code === lastScan.current.code && now - lastScan.current.at < 1800) return;
    lastScan.current = { code, at: now };

    const response = onScan(code);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        response && !response.ok ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success,
      );
    }
    if (!continuous) {
      onClose();
      return;
    }
    if (response) setFeedback({ ...response, id: now });
  };

  const close = () => {
    setTorch(false);
    lastScan.current = { code: '', at: 0 };
    onClose();
  };

  let body;
  if (!permission) {
    body = <ActivityIndicator color="#fff" size="large" />;
  } else if (!permission.granted) {
    body = (
      <View style={styles.permission}>
        <Ionicons name="camera-outline" size={44} color="#fff" />
        <Text style={styles.permissionTitle}>Necesitamos la cámara</Text>
        <Text style={styles.permissionText}>Para leer el código de barras de tus productos.</Text>
        {permission.canAskAgain ? (
          <Button title="Permitir cámara" icon="camera" onPress={() => void requestPermission()} />
        ) : Platform.OS !== 'web' ? (
          <Button title="Abrir ajustes" icon="settings-outline" onPress={() => void Linking.openSettings()} />
        ) : (
          <Text style={styles.permissionText}>Permite la cámara para este sitio en la configuración del navegador.</Text>
        )}
      </View>
    );
  } else {
    body = (
      <>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={visible ? handleScan : undefined}
        />
        <View pointerEvents="none" style={styles.frameWrap}>
          <View style={styles.frame}>
            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />
          </View>
          <Text style={styles.hint}>Apunta al código de barras del producto</Text>
        </View>
      </>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.container}>
        <View style={styles.center}>{body}</View>

        <View style={[styles.topBar, { paddingTop: insets.top + space(2) }]}>
          <Pressable onPress={close} style={styles.roundButton} accessibilityRole="button" accessibilityLabel="Cerrar escáner">
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          {permission?.granted && Platform.OS !== 'web' ? (
            <Pressable
              onPress={() => setTorch((v) => !v)}
              style={[styles.roundButton, torch && styles.roundButtonOn]}
              accessibilityRole="button"
              accessibilityLabel={torch ? 'Apagar linterna' : 'Encender linterna'}
            >
              <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color={torch ? '#111' : '#fff'} />
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>

        <View style={[styles.bottom, { paddingBottom: insets.bottom + space(5) }]}>
          {feedback ? (
            <Animated.View
              key={feedback.id}
              entering={FadeInDown.springify().damping(16)}
              exiting={FadeOutDown.duration(160)}
              style={[styles.feedback, { backgroundColor: feedback.ok ? '#0E7A5F' : '#C2410C' }]}
            >
              <Ionicons name={feedback.ok ? 'checkmark-circle' : 'alert-circle'} size={20} color="#fff" />
              <Text style={styles.feedbackText} numberOfLines={2}>
                {feedback.message}
              </Text>
            </Animated.View>
          ) : continuous ? (
            <Text style={styles.hintBottom}>Escanea varios productos seguidos. Toca la X para terminar.</Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const FRAME_W = 280;
const FRAME_H = 170;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space(4),
  },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundButtonOn: { backgroundColor: '#FDE68A' },
  frameWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(4),
  },
  frame: { width: FRAME_W, height: FRAME_H },
  corner: { position: 'absolute', width: 34, height: 34, borderColor: '#fff' },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16 },
  hint: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: space(4) },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    paddingHorizontal: space(4),
    paddingVertical: space(3),
    borderRadius: 16,
    maxWidth: 460,
  },
  feedbackText: { color: '#fff', fontSize: 15, fontWeight: '700', flexShrink: 1 },
  hintBottom: { color: 'rgba(255,255,255,0.85)', fontSize: 14, textAlign: 'center' },
  permission: { alignItems: 'center', gap: space(3), padding: space(8), maxWidth: 360 },
  permissionTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  permissionText: { color: 'rgba(255,255,255,0.8)', fontSize: 15, textAlign: 'center' },
});
