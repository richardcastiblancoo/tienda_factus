import { lazy, Suspense, useEffect, useState, type ComponentProps } from 'react';

import type { BarcodeScanner as ScannerImpl } from './BarcodeScanner';

export type { ScanFeedback } from './BarcodeScanner';

// El escáner trae la cámara y el lector de códigos (expo-camera, barcode-detector).
// Se descarga aparte para no sumarlo al JavaScript con el que arranca la app.
const load = () => import('./BarcodeScanner');
const Scanner = lazy(() => load().then((m) => ({ default: m.BarcodeScanner })));

type Props = ComponentProps<typeof ScannerImpl>;

/** Igual que BarcodeScanner, pero se carga la primera vez que hace falta. */
export function BarcodeScanner(props: Props) {
  const [opened, setOpened] = useState(props.visible);
  if (props.visible && !opened) setOpened(true);

  // En las pantallas que lo usan, se precarga en segundo plano para que abra al instante.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (!opened) return null;
  return (
    <Suspense fallback={null}>
      <Scanner {...props} />
    </Suspense>
  );
}
