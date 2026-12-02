import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { InvoiceRow } from '@/components/rows';
import { colors, radius, space } from '@/components/theme';
import { Badge, Card, SectionTitle, styles as ui, type IconName } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';
import { isSameDay, isSameMonth, money, qty } from '@/lib/format';

export default function HomeScreen() {
  const { user } = useAuthSession();
  const { store, invoices, products, suppliers, refresh, avatarUrl, displayName } = useData();
  const firstName = displayName?.split(' ')[0];

  const stats = useMemo(() => {
    const paid = invoices.filter((i) => i.status === 'pagada');
    const today = paid.filter((i) => isSameDay(i.created_at));
    const month = paid.filter((i) => isSameMonth(i.created_at));
    return {
      todayTotal: today.reduce((sum, i) => sum + i.total, 0),
      todayCount: today.length,
      monthTotal: month.reduce((sum, i) => sum + i.total, 0),
      inventoryValue: products.reduce((sum, p) => sum + p.cost * Math.max(p.stock, 0), 0),
    };
  }, [invoices, products]);

  const lowStock = products.filter((p) => p.stock <= p.min_stock).slice(0, 5);

  const checklist = [
    { done: suppliers.length > 0, label: 'Agrega tu primer proveedor', href: '/proveedor/nuevo' as Href },
    { done: products.length > 0, label: 'Registra tus productos', href: '/producto/nuevo' as Href },
    { done: invoices.length > 0, label: 'Haz tu primera factura', href: '/factura/nueva' as Href },
  ];
  const pending = checklist.filter((c) => !c.done).length;

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.screenContent}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.hello}>Hola{firstName ? `, ${firstName}` : ''} 👋</Text>
          <Text style={s.greeting} numberOfLines={1}>
            {store?.name}
          </Text>
          <Text style={s.date}>{today()}</Text>
        </View>
        <Pressable onPress={() => router.push('/cuenta')} accessibilityRole="button" accessibilityLabel="Ver mi cuenta">
          <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={52} />
        </Pressable>
      </View>

      <View style={s.hero}>
        <Text style={s.heroLabel}>Ventas de hoy</Text>
        <Text style={s.heroValue}>{money(stats.todayTotal)}</Text>
        <Text style={s.heroSub}>
          {stats.todayCount} {stats.todayCount === 1 ? 'factura' : 'facturas'} · Mes: {money(stats.monthTotal)}
        </Text>
        <Pressable style={s.heroButton} onPress={() => router.push('/factura/nueva')} accessibilityRole="button">
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={s.heroButtonText}>Nueva factura</Text>
        </Pressable>
      </View>

      <View style={s.grid}>
        <Stat icon="cube-outline" label="Productos" value={String(products.length)} onPress={() => router.push('/productos')} />
        <Stat icon="people-outline" label="Proveedores" value={String(suppliers.length)} onPress={() => router.push('/proveedores')} />
        <Stat icon="wallet-outline" label="Inventario (costo)" value={money(stats.inventoryValue)} wide />
      </View>

      {pending > 0 ? (
        <Card>
          <SectionTitle>Primeros pasos</SectionTitle>
          <Text style={{ color: colors.muted, marginTop: -space(2) }}>
            Te faltan {pending} {pending === 1 ? 'paso' : 'pasos'} para tener tu tienda lista.
          </Text>
          {checklist.map((item) => (
            <Pressable
              key={item.label}
              style={s.checkRow}
              disabled={item.done}
              onPress={() => router.push(item.href)}
              accessibilityRole="button"
            >
              <Ionicons
                name={item.done ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={item.done ? colors.primary : colors.faint}
              />
              <Text style={[s.checkText, item.done && s.checkDone]}>{item.label}</Text>
              {!item.done ? <Ionicons name="chevron-forward" size={18} color={colors.faint} /> : null}
            </Pressable>
          ))}
        </Card>
      ) : null}

      {lowStock.length > 0 ? (
        <Card>
          <SectionTitle>
            <Ionicons name="warning-outline" size={18} color={colors.warning} /> Por agotarse
          </SectionTitle>
          {lowStock.map((p) => (
            <Pressable key={p.id} style={s.lowRow} onPress={() => router.push(`/producto/${p.id}`)}>
              <Text style={s.lowName} numberOfLines={1}>
                {p.name}
              </Text>
              <Badge text={`${qty(p.stock)} en stock`} tone={p.stock <= 0 ? 'danger' : 'warning'} />
            </Pressable>
          ))}
        </Card>
      ) : null}

      {invoices.length > 0 ? (
        <Card>
          <SectionTitle
            action={
              <Pressable onPress={() => router.push('/facturas')}>
                <Text style={s.link}>Ver todas</Text>
              </Pressable>
            }
          >
            Últimas facturas
          </SectionTitle>
          {invoices.slice(0, 4).map((inv) => (
            <InvoiceRow key={inv.id} invoice={inv} compact />
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function today() {
  const text = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Stat({
  icon,
  label,
  value,
  onPress,
  wide,
}: {
  icon: IconName;
  label: string;
  value: string;
  onPress?: () => void;
  wide?: boolean;
}) {
  return (
    <Pressable style={[s.stat, wide && { flexBasis: '100%' }]} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  hello: { fontSize: 14, fontWeight: '700', color: colors.primary },
  greeting: { fontSize: 24, fontWeight: '800', color: colors.text },
  date: { fontSize: 14, color: colors.muted },
  hero: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: space(5), gap: space(1) },
  heroLabel: { color: '#CDEBE1', fontSize: 14, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 34, fontWeight: '800' },
  heroSub: { color: '#CDEBE1', fontSize: 13 },
  heroButton: {
    marginTop: space(3),
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    backgroundColor: '#fff',
    paddingHorizontal: space(4),
    paddingVertical: space(2.5),
    borderRadius: 999,
  },
  heroButtonText: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  stat: {
    flexGrow: 1,
    flexBasis: '40%',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: space(4),
    borderWidth: 1,
    borderColor: colors.border,
    gap: space(1),
  },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 13, color: colors.muted },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(1.5) },
  checkText: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '600' },
  checkDone: { color: colors.faint, textDecorationLine: 'line-through' },
  lowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) },
  lowName: { flex: 1, fontSize: 15, color: colors.text },
  link: { color: colors.primary, fontWeight: '700' },
});
