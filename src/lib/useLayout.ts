import { useWindowDimensions } from 'react-native';

/** Puntos de corte para adaptar la app a celular, tablet y computador. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    /** Tablet o ventana mediana: dos columnas. */
    isMedium: width >= 720,
    /** Computador: barra lateral y diseño a varias columnas. */
    isWide: width >= 1024,
    /** Columnas para cuadrículas de tarjetas. */
    columns: width >= 1280 ? 3 : width >= 720 ? 2 : 1,
  };
}
