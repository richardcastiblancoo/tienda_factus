import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Sidebar, type TabItem } from '@/components/Sidebar';
import { useColors } from '@/components/theme';
import { useLayout } from '@/lib/useLayout';

const TABS: TabItem[] = [
  { name: 'index', title: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
  { name: 'facturas', title: 'Facturas', icon: 'receipt-outline', activeIcon: 'receipt' },
  { name: 'productos', title: 'Productos', icon: 'cube-outline', activeIcon: 'cube' },
  { name: 'proveedores', title: 'Proveedores', icon: 'people-outline', activeIcon: 'people' },
  { name: 'cuenta', title: 'Cuenta', icon: 'person-circle-outline', activeIcon: 'person-circle' },
];

export default function TabsLayout() {
  const c = useColors();
  const { isWide } = useLayout();

  return (
    <Tabs
      // En computador: barra lateral propia. En celular/tablet: pestañas abajo.
      tabBar={isWide ? (props) => <Sidebar {...props} tabs={TABS} /> : undefined}
      screenOptions={{
        tabBarPosition: isWide ? 'left' : 'bottom',
        tabBarActiveTintColor: c.primaryDark,
        tabBarInactiveTintColor: c.faint,
        tabBarStyle: {
          backgroundColor: c.card,
          borderTopColor: c.border,
          // En el navegador la barra de 49 px aprieta la etiqueta y se recorta.
          ...(Platform.OS === 'web' ? { height: 60 } : null),
        },
        // Tamaño de letra por defecto de la barra (con uno mayor la etiqueta se recorta en web).
        tabBarLabelStyle: { fontWeight: '600' },
        headerStyle: { backgroundColor: c.card },
        headerShadowVisible: false,
        headerTitleStyle: { color: c.text, fontWeight: '800' },
        sceneStyle: { backgroundColor: c.bg },
        animation: 'shift',
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? tab.activeIcon : tab.icon} color={color as string} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
