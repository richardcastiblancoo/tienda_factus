import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInLeft } from 'react-native-reanimated';

import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';

import { Avatar } from './Avatar';
import { makeStyles, radius, space, useColors, type Palette } from './theme';
import { ThemeToggle, type IconName } from './ui';

export type TabItem = { name: string; title: string; icon: IconName; activeIcon: IconName };

/** Barra lateral para computador (reemplaza las pestañas de abajo en pantallas anchas). */
export function Sidebar({ state, descriptors, emitter, navigateToTab, tabs }: BottomTabBarProps & { tabs: TabItem[] }) {
  const { user } = useAuthSession();
  const { store, avatarUrl, displayName } = useData();
  const c = useColors();
  const s = useStyles();

  const go = (routeKey: string, focused: boolean) => {
    // Igual que la barra de pestañas original: avisa del toque y luego navega.
    const event = emitter.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(routeKey);
  };

  const accountRoute = state.routes.find((r) => r.name === 'cuenta');

  return (
    <View style={s.bar}>
      <View style={s.brand}>
        <View style={s.logo}>
          <Ionicons name="storefront" size={20} color={c.onPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.brandName}>Caja Clara</Text>
          {store?.name ? (
            <Text style={s.storeName} numberOfLines={1}>
              {store.name}
            </Text>
          ) : null}
        </View>
      </View>

      <View role="tablist" style={s.items}>
        {state.routes.map((route, index) => {
          const tab = tabs.find((t) => t.name === route.name);
          if (!tab) return null;
          const focused = index === state.index;
          const title = descriptors[route.key]?.options.title ?? tab.title;
          return (
            <Animated.View key={route.key} entering={FadeInLeft.delay(index * 50).duration(300)}>
              <SidebarItem icon={focused ? tab.activeIcon : tab.icon} title={title} focused={focused} onPress={() => go(route.key, focused)} />
            </Animated.View>
          );
        })}
      </View>

      <View style={s.footer}>
        <View style={s.footerRow}>
          <Text style={s.footerLabel}>Apariencia</Text>
          <ThemeToggle size={36} />
        </View>
        <Pressable
          style={({ pressed }) => [s.user, pressed && { opacity: 0.8 }]}
          onPress={() => accountRoute && go(accountRoute.key, state.routes[state.index]?.key === accountRoute.key)}
          accessibilityRole="button"
          accessibilityLabel="Ver mi cuenta"
        >
          <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={s.userName} numberOfLines={1}>
              {displayName ?? 'Tendero'}
            </Text>
            {user?.email ? (
              <Text style={s.userEmail} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </View>
    </View>
  );
}

function SidebarItem({ icon, title, focused, onPress }: { icon: IconName; title: string; focused: boolean; onPress: () => void }) {
  const c = useColors();
  const s = useStyles();
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      role="tab"
      aria-selected={focused}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[s.item, focused ? s.itemActive : hovered && s.itemHover]}
    >
      <Ionicons name={icon} size={20} color={focused ? c.primaryDark : c.muted} />
      <Text style={[s.itemText, focused && s.itemTextActive]}>{title}</Text>
      {focused ? <View style={s.indicator} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  bar: {
    width: 260,
    backgroundColor: c.card,
    borderRightWidth: 1,
    borderRightColor: c.border,
    paddingVertical: space(5),
    paddingHorizontal: space(3),
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(2), marginBottom: space(6) },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 18, fontWeight: '800', color: c.text },
  storeName: { fontSize: 13, color: c.muted },
  items: { gap: space(1) },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    paddingVertical: space(3),
    paddingHorizontal: space(3),
    borderRadius: radius.md,
  },
  itemHover: { backgroundColor: c.cardAlt },
  itemActive: { backgroundColor: c.primarySoft },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600', color: c.muted },
  itemTextActive: { color: c.primaryDark, fontWeight: '800' },
  indicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.primaryDark },
  footer: { marginTop: 'auto', gap: space(3) },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space(2),
  },
  footerLabel: { fontSize: 13, fontWeight: '600', color: c.muted },
  user: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(2.5),
    borderRadius: radius.md,
    backgroundColor: c.cardAlt,
  },
  userName: { fontSize: 14, fontWeight: '700', color: c.text },
  userEmail: { fontSize: 12, color: c.muted },
}));
