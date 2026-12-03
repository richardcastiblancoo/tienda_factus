import Ionicons from '@expo/vector-icons/Ionicons';
import { useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScannerCamera } from './scanner/ScannerCamera';
import { ZOOM_STEPS, type ScannerCapabilities } from './scanner/types';
import { space } from './theme';
import { Button, type IconName } from './ui';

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
  const [zoomLevel, setZoomLevel] = useState(0);
  const [cameraIndex, setCameraIndex] = useState(0);
  const [caps, setCaps] = useState<ScannerCapabilities | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [feedback, setFeedback] = useState<(ScanFeedback & { id: number }) | null>(null);
  const insets = useSafeAreaInsets();
  // Evita leer el mismo código varias veces seguidas mientras sigue frente a la cámara.
  const lastScan = useRef({ code: '', at: 0 });

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 1600);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleCode = (raw: string) => {
    const code = raw.trim();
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
      close();
      return;
    }
    if (response) setFeedback({ ...response, id: now });
  };

  const onCapabilities = useCallback((next: ScannerCapabilities) => {
    setCaps(next);
    setCameraError(null);
  }, []);

  function close() {
    setTorch(false);
    lastScan.current = { code: '', at: 0 };
    onClose();
  }

  const switchCamera = () => {
    setTorch(false);
    setCameraError(null);
    setCameraIndex((i) => i + 1);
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
  } else if (cameraError) {
    body = (
      <View style={styles.permission}>
        <Ionicons name="alert-circle-outline" size={44} color="#fff" />
        <Text style={styles.permissionTitle}>No se pudo usar la cámara</Text>
        <Text style={styles.permissionText}>{cameraError}</Text>
        <Button
          title="Reintentar"
          icon="refresh"
          onPress={() => {
            setCameraError(null);
            setRetryKey((k) => k + 1);
          }}
        />
      </View>
    );
  } else {
    body = (
      <>
        <ScannerCamera
          key={retryKey}
          active={visible}
          torch={torch}
          zoomLevel={zoomLevel}
          cameraIndex={cameraIndex}
          onCode={handleCode}
          onCapabilities={onCapabilities}
          onError={setCameraError}
        />
        <View pointerEvents="none" style={styles.frameWrap}>
          <View style={styles.frame}>
            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />
          </View>
          <Text style={styles.hint}>Pon el código dentro del recuadro</Text>
        </View>
      </>
    );
  }

  const showControls = Boolean(permission?.granted && !cameraError);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.container}>
        <View style={styles.center}>{body}</View>

        <View style={[styles.topBar, { paddingTop: insets.top + space(2) }]}>
          <Pressable onPress={close} style={styles.roundButton} accessibilityRole="button" accessibilityLabel="Cerrar escáner">
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          <View style={{ width: 44 }} />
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
          ) : (
            <Text style={styles.hintBottom}>
              Ponlo a unos 15–20 cm y con buena luz. Si se ve borroso, aléjalo un poco y usa Zoom.
              {continuous ? ' Puedes escanear varios productos seguidos.' : ''}
            </Text>
          )}

          {showControls ? (
            <View style={styles.controls}>
              {caps?.torch ? (
                <Control
                  icon={torch ? 'flash' : 'flash-outline'}
                  label={torch ? 'Linterna sí' : 'Linterna'}
                  active={torch}
                  onPress={() => setTorch((v) => !v)}
                />
              ) : null}
              {caps?.zoom ? (
                <Control
                  icon="search-outline"
                  label={zoomLevel === 0 ? 'Zoom' : `Zoom ${zoomLevel + 1}`}
                  active={zoomLevel > 0}
                  onPress={() => setZoomLevel((z) => (z + 1) % ZOOM_STEPS)}
                />
              ) : null}
              {caps && caps.cameras > 1 ? (
                <Control icon="camera-reverse-outline" label="Cambiar cámara" onPress={switchCamera} />
              ) : null}
            </View>
          ) : null}
          {Platform.OS === 'web' && caps?.label ? (
            <Text style={styles.lens} numberOfLines={1}>
              Cámara: {caps.label}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function Control({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.control, active && styles.controlOn, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color={active ? '#111' : '#fff'} />
      <Text style={[styles.controlText, active && { color: '#111' }]}>{label}</Text>
    </Pressable>
  );
}

const FRAME_W = 290;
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
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: space(4),
    gap: space(3),
  },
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
  hintBottom: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 460,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    borderRadius: 12,
    overflow: 'hidden',
  },
  controls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space(2) },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    paddingHorizontal: space(4),
    paddingVertical: space(2.5),
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  controlOn: { backgroundColor: '#FDE68A', borderColor: '#FDE68A' },
  controlText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  lens: { color: 'rgba(255,255,255,0.65)', fontSize: 12, maxWidth: 460 },
  permission: { alignItems: 'center', gap: space(3), padding: space(8), maxWidth: 360 },
  permissionTitle: { color: '#fff', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  permissionText: { color: 'rgba(255,255,255,0.8)', fontSize: 15, textAlign: 'center' },
});
