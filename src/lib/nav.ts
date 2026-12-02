import { router, type Href } from 'expo-router';

/** Vuelve atrás; si se abrió la pantalla directo (sin historial), va a `fallback`. */
export function goBack(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
