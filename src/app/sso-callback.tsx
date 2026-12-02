import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Loading } from '@/components/ui';

// Cierra la ventana del navegador cuando Google/Clerk devuelve al usuario a la app.
WebBrowser.maybeCompleteAuthSession();

export default function SsoCallback() {
  return (
    <>
      <Loading />
      <Redirect href="/" />
    </>
  );
}
