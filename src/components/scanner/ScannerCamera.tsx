import { CameraView, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import type { ScannerCameraProps } from './types';

// Solo formatos de productos: leer menos tipos es más rápido y evita lecturas falsas.
const PRODUCT_BARCODES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14'];

// `zoom` de expo-camera va de 0 a 1 (en iPhone es exponencial y en Android proporcional al zoom
// máximo del teléfono). Por eso son pasos pequeños: el usuario elige el que se vea nítido.
const ZOOM_VALUES = [0, 0.06, 0.12, 0.2];

/** Cámara del escáner en el teléfono (iOS / Android). */
export function ScannerCamera({ active, torch, zoomLevel, onCode, onCapabilities }: ScannerCameraProps) {
  useEffect(() => {
    onCapabilities?.({ torch: true, zoom: true, cameras: 1 });
  }, [onCapabilities]);

  return (
    <CameraView
      style={StyleSheet.absoluteFill}
      facing="back"
      // En iPhone el autoenfoque viene apagado por defecto: sin esto el código sale borroso
      // y tampoco cambia solo al lente macro cuando acercas el producto.
      autofocus="on"
      enableTorch={torch}
      zoom={ZOOM_VALUES[zoomLevel] ?? 0}
      barcodeScannerSettings={{ barcodeTypes: PRODUCT_BARCODES }}
      onBarcodeScanned={
        active
          ? (result: BarcodeScanningResult) => {
              if (result.data) onCode(result.data);
            }
          : undefined
      }
    />
  );
}
