import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SearchBar } from '@/components/rows';
import { colors, radius, space } from '@/components/theme';
import { Button, Card, Chips, EmptyState, Field, SectionTitle } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';
import { invoiceTotals } from '@/lib/data/invoiceMath';
import { PAYMENT_METHODS, type PaymentMethod } from '@/lib/data/types';
import { PAYMENT_LABELS, money, qty } from '@/lib/format';

export default function NewInvoiceScreen() {
  const { products, createInvoice } = useData();
  const insets = useSafeAreaInsets();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [customer, setCustomer] = useState('');
  const [customerDoc, setCustomerDoc] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('efectivo');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const lines = Object.entries(cart)
    .map(([id, quantity]) => ({ product: productById.get(id)!, quantity }))
    .filter((l) => l.product);
  const totals = invoiceTotals(lines.map((l) => ({ price: l.product.price, quantity: l.quantity, taxRate: l.product.tax_rate })));

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? products.filter((p) => [p.name, p.sku, p.category].some((v) => (v ?? '').toLowerCase().includes(q)))
      : products;
    return list.slice(0, 30);
  }, [products, search]);

  const setQty = (id: string, next: number) => {
    setError(null);
    setCart((prev) => {
      const copy = { ...prev };
      if (next <= 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  };

  const add = (id: string) => {
    const product = productById.get(id);
    if (!product) return;
    const current = cart[id] ?? 0;
    if (current + 1 > product.stock) {
      setError(`Solo hay ${qty(product.stock)} de ${product.name}.`);
      return;
    }
    setQty(id, current + 1);
  };

  const onSubmit = async () => {
    if (lines.length === 0) return setError('Agrega al menos un producto.');
    setSaving(true);
    setError(null);
    try {
      const invoice = await createInvoice({
        customer_name: customer.trim() || 'Consumidor final',
        customer_doc: customerDoc.trim() || null,
        payment_method: payment,
        items: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity })),
      });
      router.replace(`/factura/${invoice.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la factura.');
    } finally {
      setSaving(false);
    }
  };

  if (products.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}>
        <EmptyState
          icon="cube-outline"
          title="Primero agrega productos"
          message="Para facturar necesitas tener productos registrados."
          action={<Button title="Agregar producto" icon="add" onPress={() => router.replace('/producto/nuevo')} />}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(4), gap: space(4), paddingBottom: 200 }} keyboardShouldPersistTaps="handled">
        <Card>
          <SectionTitle>Productos</SectionTitle>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar producto o código" />
          <View style={s.grid}>
            {results.map((p) => {
              const inCart = cart[p.id] ?? 0;
              const out = p.stock <= 0;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => add(p.id)}
                  disabled={out}
                  style={({ pressed }) => [s.tile, inCart > 0 && s.tileActive, (out || pressed) && { opacity: out ? 0.45 : 0.8 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Agregar ${p.name}`}
                >
                  <Text style={s.tileName} numberOfLines={2}>
                    {p.name}
                  </Text>
                  <Text style={s.tilePrice}>{money(p.price)}</Text>
                  <Text style={s.tileStock}>{out ? 'Agotado' : `Quedan ${qty(p.stock)}`}</Text>
                  {inCart > 0 ? (
                    <View style={s.tileBadge}>
                      <Text style={s.tileBadgeText}>{qty(inCart)}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </Card>

        {lines.length > 0 ? (
          <Card>
            <SectionTitle>Detalle</SectionTitle>
            {lines.map(({ product, quantity }) => (
              <View key={product.id} style={s.line}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lineName} numberOfLines={1}>
                    {product.name}
                  </Text>
                  <Text style={s.lineSub}>
                    {money(product.price)} c/u{product.tax_rate ? ` · IVA ${product.tax_rate}%` : ''}
                  </Text>
                </View>
                <View style={s.stepper}>
                  <Pressable onPress={() => setQty(product.id, quantity - 1)} style={s.stepBtn} hitSlop={6} accessibilityLabel="Quitar uno">
                    <Ionicons name={quantity === 1 ? 'trash-outline' : 'remove'} size={18} color={colors.primary} />
                  </Pressable>
                  <Text style={s.stepQty}>{qty(quantity)}</Text>
                  <Pressable onPress={() => add(product.id)} style={s.stepBtn} hitSlop={6} accessibilityLabel="Agregar uno">
                    <Ionicons name="add" size={18} color={colors.primary} />
                  </Pressable>
                </View>
                <Text style={s.lineTotal}>{money(product.price * quantity)}</Text>
              </View>
            ))}
          </Card>
        ) : null}

        <Card>
          <SectionTitle>Cliente y pago</SectionTitle>
          <Field label="Cliente" value={customer} onChangeText={setCustomer} placeholder="Consumidor final" />
          <Field label="Cédula / NIT del cliente" value={customerDoc} onChangeText={setCustomerDoc} placeholder="Opcional" keyboardType="number-pad" />
          <Chips label="Forma de pago" options={PAYMENT_METHODS} value={payment} onChange={setPayment} format={(m) => PAYMENT_LABELS[m]} />
        </Card>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: space(4) + insets.bottom }]}>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <View style={s.totalsRow}>
          <Text style={s.totalsSub}>Base {money(totals.subtotal)} · IVA {money(totals.tax)}</Text>
          <Text style={s.total}>{money(totals.total)}</Text>
        </View>
        <Button title="Facturar" icon="checkmark-done" onPress={onSubmit} loading={saving} disabled={lines.length === 0} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2.5) },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 100,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: space(3),
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 2,
  },
  tileActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  tileName: { fontSize: 14, fontWeight: '700', color: colors.text, minHeight: 36 },
  tilePrice: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  tileStock: { fontSize: 12, color: colors.muted },
  tileBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBadgeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  lineName: { fontSize: 15, fontWeight: '700', color: colors.text },
  lineSub: { fontSize: 12, color: colors.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepQty: { minWidth: 26, textAlign: 'center', fontWeight: '800', fontSize: 15, color: colors.text },
  lineTotal: { width: 86, textAlign: 'right', fontWeight: '800', color: colors.text },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: space(4),
    gap: space(2.5),
  },
  totalsRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  totalsSub: { fontSize: 13, color: colors.muted },
  total: { fontSize: 26, fontWeight: '800', color: colors.text },
  error: { color: colors.danger, fontSize: 14 },
});
