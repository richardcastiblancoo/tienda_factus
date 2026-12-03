import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * En la web la sesión de Supabase queda en el almacenamiento del navegador (localStorage),
 * que solo puede leer este mismo sitio. En el teléfono se usa la versión cifrada (`authStorage.ts`).
 */
export const authStorage = AsyncStorage;
