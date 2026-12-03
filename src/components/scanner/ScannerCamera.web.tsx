import { useEffect, useRef } from 'react';

import type { ScannerCameraProps } from './types';

type DetectedBarcode = { rawValue: string };
type Detector = { detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]> };
type NativeDetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats: () => Promise<string[]>;
};

// Formatos de productos (nombres de la API BarcodeDetector).
const PRODUCT_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];
// Zoom real (x) por nivel del botón, si el navegador permite zoom.
const ZOOM_RATIOS = [1, 1.5, 2, 3];

/** Usa el detector del navegador si existe (Chrome Android); si no, zxing en WebAssembly. */
async function createDetector(): Promise<Detector> {
  const Native = (globalThis as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats();
      const formats = PRODUCT_FORMATS.filter((f) => supported.includes(f));
      if (formats.length) return new Native({ formats });
    } catch {
      // Sigue con el de respaldo.
    }
  }
  const { BarcodeDetector } = await import('barcode-detector/ponyfill');
  return new BarcodeDetector({ formats: PRODUCT_FORMATS as never }) as unknown as Detector;
}

/**
 * Puntaje para elegir la mejor cámara trasera:
 * se prefiere la principal y se evitan gran angular, macro, teleobjetivo y profundidad
 * (enfocan mal de cerca o deforman el código). Incluye los nombres de iPhone en español
 * y los de Android ("camera2 0, facing back": la 0 suele ser la principal).
 */
function cameraScore(label: string): number {
  const l = label.toLowerCase();
  if (/front|frontal|delantera|user|selfie|facetime/.test(l)) return -100;
  let score = 0;
  if (/back|rear|trasera|environment|posterior/.test(l)) score += 10;
  const virtual = /triple|dual/.test(l);
  if (virtual) score -= 1;
  else if (/ultra|gran angular|wide|macro|depth|profundidad|tele/.test(l)) score -= 8;
  const androidIndex = l.match(/camera2? ?(\d+)/);
  if (androidIndex) score += Math.max(0, 5 - Number(androidIndex[1]));
  return score;
}

async function backCameras(): Promise<MediaDeviceInfo[]> {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  const notFront = all.filter((d) => cameraScore(d.label) > -100);
  return (notFront.length ? notFront : all)
    .map((device, order) => ({ device, order, score: cameraScore(device.label) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((x) => x.device);
}

type TrackCaps = MediaTrackCapabilities & {
  torch?: boolean;
  zoom?: { min: number; max: number };
  focusMode?: string[];
};

/** Linterna y zoom, solo si la cámara los permite. */
async function applyTorchAndZoom(track: MediaStreamTrack, torchOn: boolean, level: number) {
  const caps = (track.getCapabilities?.() ?? {}) as TrackCaps;
  const advanced: Record<string, unknown>[] = [];
  if (caps.torch) advanced.push({ torch: torchOn });
  if (caps.zoom) advanced.push({ zoom: Math.min(caps.zoom.max, Math.max(caps.zoom.min, ZOOM_RATIOS[level] ?? 1)) });
  if (advanced.length) await track.applyConstraints({ advanced } as MediaTrackConstraints).catch(() => {});
}

function friendlyError(error: unknown): string {
  const name = (error as { name?: string })?.name;
  if (name === 'NotAllowedError') return 'Permite la cámara para este sitio en la configuración del navegador.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No encontramos una cámara trasera en este dispositivo.';
  if (name === 'NotReadableError') return 'Otra app está usando la cámara. Ciérrala e inténtalo de nuevo.';
  return error instanceof Error ? error.message : 'No se pudo abrir la cámara.';
}

/** Cámara del escáner en el navegador, con elección de lente, resolución alta y enfoque continuo. */
export function ScannerCamera({ active, torch, zoomLevel, cameraIndex, onCode, onCapabilities, onError }: ScannerCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const latest = useRef({ onCode, onCapabilities, onError, torch, zoomLevel });

  useEffect(() => {
    latest.current = { onCode, onCapabilities, onError, torch, zoomLevel };
  });

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        const media = navigator.mediaDevices;
        if (!media?.getUserMedia) throw new Error('Este navegador no permite usar la cámara (se necesita https).');

        // 1) Permiso y nombres de las cámaras.
        stream = await media.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        const cameras = await backCameras();
        const target = cameras.length ? cameras[cameraIndex % cameras.length] : undefined;
        const currentId = stream.getVideoTracks()[0]?.getSettings().deviceId;

        // 2) Abrir la cámara elegida en alta resolución.
        if (target?.deviceId && target.deviceId !== currentId) {
          stream.getTracks().forEach((t) => t.stop());
          stream = await media.getUserMedia({
            video: { deviceId: { exact: target.deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
            audio: false,
          });
        } else {
          await stream
            .getVideoTracks()[0]
            ?.applyConstraints({ width: { ideal: 1920 }, height: { ideal: 1080 } })
            .catch(() => {});
        }
        if (cancelled) return;

        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        const caps = (track.getCapabilities?.() ?? {}) as TrackCaps;
        // 3) Enfoque continuo (Chrome Android lo permite; Safari enfoca solo).
        if (caps.focusMode?.includes('continuous')) {
          await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] } as unknown as MediaTrackConstraints).catch(() => {});
        }
        await applyTorchAndZoom(track, latest.current.torch, latest.current.zoomLevel);
        latest.current.onCapabilities?.({ torch: Boolean(caps.torch), zoom: Boolean(caps.zoom), cameras: cameras.length, label: target?.label || track.label });

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});

        // 4) Leer solo el centro de la imagen (donde está el recuadro), ~8 veces por segundo.
        const detector = await createDetector();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const tick = async () => {
          if (cancelled) return;
          if (ctx && video.readyState >= 2 && video.videoWidth) {
            const cw = Math.round(video.videoWidth * 0.8);
            const ch = Math.round(video.videoHeight * 0.5);
            canvas.width = cw;
            canvas.height = ch;
            ctx.drawImage(video, (video.videoWidth - cw) / 2, (video.videoHeight - ch) / 2, cw, ch, 0, 0, cw, ch);
            try {
              const codes = await detector.detect(canvas);
              const value = codes[0]?.rawValue?.trim();
              if (value && !cancelled) latest.current.onCode(value);
            } catch {
              // Cuadro ilegible: se intenta con el siguiente.
            }
          }
          timer = setTimeout(tick, 120);
        };
        void tick();
      } catch (error) {
        if (!cancelled) latest.current.onError?.(friendlyError(error));
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
    };
  }, [active, cameraIndex]);

  // Linterna y zoom sin reiniciar la cámara.
  useEffect(() => {
    const track = trackRef.current;
    if (track) void applyTorchAndZoom(track, torch, zoomLevel);
  }, [torch, zoomLevel]);

  return (
    <video
      ref={videoRef}
      playsInline
      muted
      autoPlay
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' }}
    />
  );
}
