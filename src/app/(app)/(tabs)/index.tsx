import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/Avatar';
import { Appear, PressableScale, useCountUp } from '@/components/motion';
import { InvoiceRow } from '@/components/rows';
import { makeStyles, radius, space, useColors, type Palette } from '@/components/theme';
import { Badge, Card, SectionTitle, ThemeToggle, useUiStyles, type IconName } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';
import { PAYMENT_LABELS, isSameDay, isSameMonth, money, qty } from '@/lib/format';
import { useLayout } from '@/lib/useLayout';

export default function HomeScreen() {
  const { user } = useAuthSession();
  const { store, invoices, products, suppliers, refresh, avatarUrl, displayName } = useData();
  const { isMedium, isWide } = useLayout();
  const c = useColors();
  const ui = useUiStyles();
  const s = useStyles();
  const firstName = displayName?.split(' ')[0];

  const stats = useMemo(() => {
    const paid = invoices.filter((i) => i.status === 'pagada');
    const today = paid.filter((i) => isSameDay(i.created_at));
    const month = paid.filter((i) => isSameMonth(i.created_at));
    const byMethod = new Map<string, number>();
    for (const i of today) byMethod.set(i.payment_method, (byMethod.get(i.payment_method) ?? 0) + i.total);
    // Ventas de los últimos 7 días (de más antiguo a hoy).
    const week = Array.from({ length: 7 }, (_, k) => {
      const day = new Date();
      day.setDate(day.getDate() - (6 - k));
      const total = paid.filter((i) => isSameDay(i.created_at, day)).reduce((sum, i) => sum + i.total, 0);
      const label = day.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
      return { label: k === 6 ? 'Hoy' : label.charAt(0).toUpperCase() + label.slice(1, 3), total };
    });
    return {
      todayTotal: today.reduce((sum, i) => sum + i.total, 0),
      todayCount: today.length,
      monthTotal: month.reduce((sum, i) => sum + i.total, 0),
      inventoryValue: products.reduce((sum, p) => sum + p.cost * Math.max(p.stock, 0), 0),
      byMethod: [...byMethod.entries()].sort((a, b) => b[1] - a[1]),
      week,
    };
  }, [invoices, products]);

  const animatedToday = useCountUp(stats.todayTotal);
  const lowStock = products.filter((p) => p.stock <= p.min_stock).slice(0, 5);

  const checklist = [
    { done: suppliers.length > 0, label: 'Agrega tu primer proveedor', href: '/proveedor/nuevo' as Href },
    { done: products.length > 0, label: 'Registra tus productos', href: '/producto/nuevo' as Href },
    { done: invoices.length > 0, label: 'Haz tu primera factura', href: '/factura/nueva' as Href },
  ];
  const pending = checklist.filter((item) => !item.done).length;

  const hero = (
    <View style={s.hero}>
      <Text style={s.heroLabel}>Ventas de hoy</Text>
      <Text style={s.heroValue}>{money(animatedToday)}</Text>
      <Text style={s.heroSub}>
        {stats.todayCount} {stats.todayCount === 1 ? 'factura' : 'facturas'} · Mes: {money(stats.monthTotal)}
      </Text>
      {stats.byMethod.length ? (
        <View style={s.methods}>
          {stats.byMethod.map(([method, total]) => (
            <View key={method} style={s.methodPill}>
              <Text style={s.methodText}>
                {PAYMENT_LABELS[method as keyof typeof PAYMENT_LABELS]} {money(total)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <PressableScale style={s.heroButton} onPress={() => router.push('/factura/nueva')} accessibilityRole="button">
        <Ionicons name="add" size={20} color={c.heroBg} />
        <Text style={s.heroButtonText}>Nueva factura</Text>
      </PressableScale>
    </View>
  );

  const statCards = (
    <View style={[s.grid, isMedium && s.gridSide]}>
      <Stat icon="cube-outline" label="Productos" value={String(products.length)} onPress={() => router.push('/productos')} />
      <Stat icon="people-outline" label="Proveedores" value={String(suppliers.length)} onPress={() => router.push('/proveedores')} />
      <Stat icon="wallet-outline" label="Inventario (costo)" value={money(stats.inventoryValue)} wide />
    </View>
  );

  const weekCard = (
    <Card>
      <SectionTitle>Últimos 7 días</SectionTitle>
      <WeekChart days={stats.week} />
    </Card>
  );

  const stepsCard =
    pending > 0 ? (
      <Card>
        <SectionTitle>Primeros pasos</SectionTitle>
        <Text style={{ color: c.muted, marginTop: -space(2) }}>
          Te faltan {pending} {pending === 1 ? 'paso' : 'pasos'} para tener tu tienda lista.
        </Text>
        {checklist.map((item) => (
          <Pressable
            key={item.label}
            style={({ pressed }) => [s.checkRow, pressed && { opacity: 0.7 }]}
            disabled={item.done}
            onPress={() => router.push(item.href)}
            accessibilityRole="button"
          >
            <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={item.done ? c.primary : c.faint} />
            <Text style={[s.checkText, item.done && s.checkDone]}>{item.label}</Text>
            {!item.done ? <Ionicons name="chevron-forward" size={18} color={c.faint} /> : null}
          </Pressable>
        ))}
      </Card>
    ) : null;

  const lowCard =
    lowStock.length > 0 ? (
      <Card>
        <SectionTitle>
          <Ionicons name="warning-outline" size={18} color={c.warning} /> Por agotarse
        </SectionTitle>
        {lowStock.map((p) => (
          <Pressable key={p.id} style={({ pressed }) => [s.lowRow, pressed && { opacity: 0.7 }]} onPress={() => router.push(`/producto/${p.id}`)}>
            <Text style={s.lowName} numberOfLines={1}>
              {p.name}
            </Text>
            <Badge text={`${qty(p.stock)} en stock`} tone={p.stock <= 0 ? 'danger' : 'warning'} />
          </Pressable>
        ))}
      </Card>
    ) : null;

  const lastCard =
    invoices.length > 0 ? (
      <Card>
        <SectionTitle
          action={
            <Pressable onPress={() => router.push('/facturas')} hitSlop={8}>
              <Text style={s.link}>Ver todas</Text>
            </Pressable>
          }
        >
          Últimas facturas
        </SectionTitle>
        {invoices.slice(0, 5).map((inv) => (
          <InvoiceRow key={inv.id} invoice={inv} compact />
        ))}
      </Card>
    ) : null;

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.screenContent}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={c.primary} />}
    >
      <View style={ui.screenInner}>
        <Appear index={0} style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>Hola{firstName ? `, ${firstName}` : ''} 👋</Text>
            <Text style={s.greeting} numberOfLines={1}>
              {store?.name}
            </Text>
            <Text style={s.date}>{today()}</Text>
          </View>
          {!isWide ? <ThemeToggle /> : null}
          {!isWide ? (
            <Pressable onPress={() => router.push('/cuenta')} accessibilityRole="button" accessibilityLabel="Ver mi cuenta">
              <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={48} />
            </Pressable>
          ) : null}
        </Appear>

        {isMedium ? (
          <>
            <Appear index={1} style={s.row}>
              <View style={{ flex: 1.4 }}>{hero}</View>
              <View style={{ flex: 1 }}>{statCards}</View>
            </Appear>
            <View style={s.row}>
              <View style={s.column}>
                <Appear index={2}>{weekCard}</Appear>
                {lastCard ? <Appear index={3}>{lastCard}</Appear> : null}
              </View>
              <View style={s.column}>
                {stepsCard ? <Appear index={3}>{stepsCard}</Appear> : null}
                {lowCard ? <Appear index={4}>{lowCard}</Appear> : null}
              </View>
            </View>
          </>
        ) : (
          <>
            <Appear index={1}>{hero}</Appear>
            <Appear index={2}>{statCards}</Appear>
            {stepsCard ? <Appear index={3}>{stepsCard}</Appear> : null}
            <Appear index={4}>{weekCard}</Appear>
            {lowCard ? <Appear index={5}>{lowCard}</Appear> : null}
            {lastCard ? <Appear index={6}>{lastCard}</Appear> : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function today() {
  const text = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Stat({ icon, label, value, onPress, wide }: { icon: IconName; label: string; value: string; onPress?: () => void; wide?: boolean }) {
  const c = useColors();
  const s = useStyles();
  return (
    <PressableScale style={[s.stat, wide && { flexBasis: '100%' }]} onPress={onPress} disabled={!onPress} scaleTo={0.97}>
      <Ionicons name={icon} size={20} color={c.primary} />
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </PressableScale>
  );
}

const CHART_HEIGHT = 120;

/** Barras de ventas por día; crecen con una animación al cambiar. */
function WeekChart({ days }: { days: { label: string; total: number }[] }) {
  const s = useStyles();
  const max = Math.max(...days.map((d) => d.total), 1);
  const empty = days.every((d) => d.total === 0);
  return (
    <View>
      <View style={s.chart}>
        {days.map((d, i) => (
          <View key={d.label + i} style={s.barSlot}>
            <Bar height={(d.total / max) * CHART_HEIGHT} highlight={i === days.length - 1} delay={i * 60} />
            <Text style={s.barLabel}>{d.label}</Text>
          </View>
        ))}
      </View>
      {empty ? <Text style={s.chartEmpty}>Aquí verás tus ventas de cada día.</Text> : null}
    </View>
  );
}

function Bar({ height, highlight, delay }: { height: number; highlight: boolean; delay: number }) {
  const c = useColors();
  const value = useSharedValue(0);
  useEffect(() => {
    const timer = setTimeout(() => value.set(withTiming(Math.max(height, 4), { duration: 650 })), delay);
    return () => clearTimeout(timer);
  }, [height, delay, value]);
  const style = useAnimatedStyle(() => ({ height: value.get() }));
  return <Animated.View style={[{ width: '70%', borderRadius: 6, backgroundColor: highlight ? c.primary : c.primarySoft }, style]} />;
}

const useStyles = makeStyles((c: Palette) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  hello: { fontSize: 14, fontWeight: '700', color: c.primaryDark },
  greeting: { fontSize: 24, fontWeight: '800', color: c.text },
  date: { fontSize: 14, color: c.muted },
  row: { flexDirection: 'row', gap: space(4), alignItems: 'stretch' },
  column: { flex: 1, gap: space(4) },
  hero: { backgroundColor: c.heroBg, borderRadius: radius.lg, padding: space(5), gap: space(1), flexGrow: 1 },
  heroLabel: { color: c.heroMuted, fontSize: 14, fontWeight: '600' },
  heroValue: { color: c.onPrimary, fontSize: 36, fontWeight: '800' },
  heroSub: { color: c.heroMuted, fontSize: 13 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5), marginTop: space(2) },
  methodPill: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: space(2.5), paddingVertical: 4, borderRadius: 999 },
  methodText: { color: c.onPrimary, fontSize: 12, fontWeight: '700' },
  heroButton: {
    marginTop: space(3),
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    backgroundColor: '#FFFFFF',
    paddingHorizontal: space(4),
    paddingVertical: space(2.5),
    borderRadius: 999,
  },
  heroButtonText: { color: c.heroBg, fontWeight: '800', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  gridSide: { height: '100%', alignContent: 'stretch' },
  stat: {
    flexGrow: 1,
    flexBasis: '40%',
    backgroundColor: c.card,
    borderRadius: radius.md,
    padding: space(4),
    borderWidth: 1,
    borderColor: c.border,
    gap: space(1),
  },
  statValue: { fontSize: 20, fontWeight: '800', color: c.text },
  statLabel: { fontSize: 13, color: c.muted },
  chart: { height: CHART_HEIGHT + 26, flexDirection: 'row', alignItems: 'flex-end', gap: space(1.5) },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: space(1.5) },
  barLabel: { fontSize: 11, color: c.muted, fontWeight: '600' },
  chartEmpty: { fontSize: 13, color: c.faint, textAlign: 'center', marginTop: space(2) },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(1.5) },
  checkText: { flex: 1, fontSize: 15, color: c.text, fontWeight: '600' },
  checkDone: { color: c.faint, textDecorationLine: 'line-through' },
  lowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) },
  lowName: { flex: 1, fontSize: 15, color: c.text },
  link: { color: c.primaryDark, fontWeight: '700' },
}));
