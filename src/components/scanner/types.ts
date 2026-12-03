/** Lo que la cámara del escáner puede hacer en este dispositivo. */
export type ScannerCapabilities = {
  torch: boolean;
  /** Hay zoom disponible (en la app siempre; en web solo si el navegador lo permite). */
  zoom: boolean;
  /** Cámaras traseras disponibles (solo web: permite "Cambiar cámara"). */
  cameras: number;
  /** Nombre del lente en uso (solo web, para mostrarlo). */
  label?: string;
};

export type ScannerCameraProps = {
  active: boolean;
  torch: boolean;
  /** Nivel de zoom: 0 = normal; cada nivel acerca un poco más (ver ZOOM_LEVELS). */
  zoomLevel: number;
  /** Índice de la cámara trasera a usar (web). */
  cameraIndex: number;
  onCode: (code: string) => void;
  onCapabilities?: (caps: ScannerCapabilities) => void;
  onError?: (message: string) => void;
};

/** Niveles del botón de zoom (el último vuelve al primero). */
export const ZOOM_STEPS = 4;
