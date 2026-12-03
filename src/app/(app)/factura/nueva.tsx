import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarcodeScanner, type ScanFeedback } from '@/components/LazyBarcodeScanner';
import { PressableScale, useCountUp } from '@/components/motion';
import { SearchBar } from '@/components/rows';
import { useToast } from '@/components/Toast';
import { makeStyles, radius, space, useColors, type Palette } from '@/components/theme';
import { Button, Card, Chips, EmptyState, Field, IconButton, SectionTitle } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';
import { invoiceTotals } from '@/lib/data/invoiceMath';
import { PAYMENT_METHODS, type PaymentMethod, type Product } from '@/lib/data/types';
import { PAYMENT_LABELS, invoiceCode, money, parseNumber, qty } from '@/lib/format';
import { useLayout } from '@/lib/useLayout';

const BILLS = [2000, 5000, 10000, 20000, 50000, 100000];
const tapFeedback = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

export default function NewInvoiceScreen() {
  const { products, createInvoice } = useData();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const c = useColors();
  const s = useStyles();

  const [cart, setCart] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [code, setCode] = useState('');
  const [customer, setCustomer] = useState('');
  const [customerDoc, setCustomerDoc] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('efectivo');
  const [cashText, setCashText] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const lines = Object.entries(cart)
    .map(([id, quantity]) => ({ product: productById.get(id)!, quantity }))
    .filter((l) => l.product);
  const totals = invoiceTotals(lines.map((l) => ({ price: l.product.price, quantity: l.quantity, taxRate: l.product.tax_rate })));
  const animatedTotal = useCountUp(totals.total, 350);
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);

  const cash = parseNumber(cashText);
  const change = Number.isFinite(cash) ? cash - totals.total : NaN;
  // Sugerencias de "Paga con": exacto y los billetes siguientes.
  const quickCash =
    totals.total > 0
      ? [...new Set([totals.total, ...BILLS.map((b) => Math.ceil(totals.total / b) * b)])]
          .filter((v) => v >= totals.total)
          .sort((a, b) => a - b)
          .slice(0, 4)
      : [];

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? products.filter((p) => [p.name, p.sku, p.category].some((v) => (v ?? '').toLowerCase().includes(q))) : products;
    return list.slice(0, 40);
  }, [products, search]);

  /** Cambia la cantidad respetando el stock; 0 o menos quita el producto. */
  const setQuantity = (product: Product, next: number) => {
    setError(null);
    let value = Math.round(next * 1000) / 1000;
    if (value > product.stock) {
      value = product.stock;
      toast.show({ message: `Solo hay ${qty(product.stock)} de ${product.name}.`, tone: 'error' });
    }
    setCart((prev) => {
      const copy = { ...prev };
      if (value <= 0) delete copy[product.id];
      else copy[product.id] = value;
      return copy;
    });
  };

  const addOne = (product: Product): ScanFeedback => {
    const current = cart[product.id] ?? 0;
    if (current + 1 > product.stock) {
      return { ok: false, message: product.stock <= 0 ? `${product.name} está agotado.` : `Solo hay ${qty(product.stock)} de ${product.name}.` };
    }
    setError(null);
    setCart((prev) => ({ ...prev, [product.id]: (prev[product.id] ?? 0) + 1 }));
    return { ok: true, message: `${product.name} · ${qty(current + 1)} en la factura` };
  };

  const onTile = (product: Product) => {
    const result = addOne(product);
    if (result.ok) tapFeedback();
    else toast.show({ message: result.message, tone: 'error' });
  };

  /** Busca por código de barras (cámara, lector USB o escrito a mano). */
  const addByCode = (raw: string): ScanFeedback => {
    const wanted = raw.trim().toLowerCase();
    if (!wanted) return { ok: false, message: 'Código vacío.' };
    const product = products.find((p) => (p.sku ?? '').trim().toLowerCase() === wanted);
    if (!product) {
      toast.show({
        message: `El código ${raw.trim()} no está registrado.`,
        tone: 'error',
        actionLabel: 'Crear producto',
        onAction: () => {
          setScannerOpen(false);
          router.push({ pathname: '/producto/[id]', params: { id: 'nuevo', sku: raw.trim() } });
        },
      });
      return { ok: false, message: `Código ${raw.trim()} sin registrar` };
    }
    return addOne(product);
  };

  const onCodeSubmit = () => {
    if (!code.trim()) return;
    const result = addByCode(code);
    if (result.ok) toast.show({ message: result.message });
    else if (!result.message.includes('sin registrar')) toast.show({ message: result.message, tone: 'error' });
    setCode('');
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
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const vueltas = payment === 'efectivo' && change > 0 ? ` · Vueltas ${money(change)}` : '';
      toast.show({ message: `${invoiceCode(invoice.number)} creada por ${money(invoice.total)}${vueltas}` });
      router.replace(`/factura/${invoice.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la factura.');
    } finally {
      setSaving(false);
    }
  };

  if (products.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}>
        <EmptyState
          icon="cube-outline"
          title="Primero agrega productos"
          message="Para facturar necesitas tener productos registrados."
          action={<Button title="Agregar producto" icon="add" onPress={() => router.replace('/producto/nuevo')} />}
        />
      </View>
    );
  }

  const catalog = (
    <Card>
      <SectionTitle
        action={<IconButton icon="scan-outline" label="Escanear código de barras con la cámara" tone="primary" onPress={() => setScannerOpen(true)} />}
      >
        Productos
      </SectionTitle>
      <View style={s.codeRow}>
        <Ionicons name="barcode-outline" size={22} color={c.muted} />
        <TextInput
          value={code}
          onChangeText={setCode}
          onSubmitEditing={onCodeSubmit}
          submitBehavior="submit"
          placeholder="Código de barras (lector o escrito) + Enter"
          placeholderTextColor={c.faint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          autoFocus={Platform.OS === 'web' && isWide}
          style={s.codeInput}
        />
        {code ? (
          <Pressable onPress={onCodeSubmit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Agregar por código">
            <Ionicons name="arrow-forward-circle" size={26} color={c.primary} />
          </Pressable>
        ) : null}
      </View>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar producto por nombre" />
      <View style={s.grid}>
        {results.map((p) => (
          <Tile key={p.id} product={p} inCart={cart[p.id] ?? 0} onPress={() => onTile(p)} />
        ))}
        {results.length === 0 ? <Text style={s.muted}>No hay productos con esa búsqueda.</Text> : null}
      </View>
    </Card>
  );

  const detail = (
    <Card>
      <SectionTitle
        action={
          lines.length ? (
            <Pressable onPress={() => setCart({})} hitSlop={8} accessibilityRole="button">
              <Text style={s.clear}>Vaciar</Text>
            </Pressable>
          ) : null
        }
      >
        Detalle {lines.length ? `· ${qty(units)} ${units === 1 ? 'unidad' : 'unidades'}` : ''}
      </SectionTitle>
      {lines.length === 0 ? (
        <Animated.View entering={FadeIn} style={s.emptyCart}>
          <Ionicons name="cart-outline" size={28} color={c.faint} />
          <Text style={s.muted}>Toca un producto o escanea su código para agregarlo.</Text>
        </Animated.View>
      ) : null}
      {lines.map(({ product, quantity }) => (
        <Animated.View
          key={product.id}
          entering={FadeInRight.duration(260)}
          exiting={FadeOutLeft.duration(200)}
          layout={LinearTransition.duration(220)}
          style={s.line}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.lineName} numberOfLines={2}>
              {product.name}
            </Text>
            <Text style={s.lineSub}>
              {money(product.price)} c/u{product.tax_rate ? ` · IVA ${product.tax_rate}%` : ''}
            </Text>
          </View>
          <View style={s.lineRight}>
          <View style={s.stepper}>
            <PressableScale
              onPress={() => setQuantity(product, quantity - 1)}
              style={s.stepBtn}
              hitSlop={6}
              scaleTo={0.85}
              accessibilityLabel="Quitar uno"
            >
              <Ionicons name={quantity <= 1 ? 'trash-outline' : 'remove'} size={18} color={c.primaryDark} />
            </PressableScale>
            <QtyInput key={`${product.id}-${quantity}`} value={quantity} onCommit={(n) => setQuantity(product, n)} />
            <PressableScale onPress={() => onTile(product)} style={s.stepBtn} hitSlop={6} scaleTo={0.85} accessibilityLabel="Agregar uno">
              <Ionicons name="add" size={18} color={c.primaryDark} />
            </PressableScale>
          </View>
          <Text style={s.lineTotal}>{money(product.price * quantity)}</Text>
          </View>
        </Animated.View>
      ))}
    </Card>
  );

  const customerCard = (
    <Card>
      <SectionTitle>Cliente y pago</SectionTitle>
      <Field label="Cliente" value={customer} onChangeText={setCustomer} placeholder="Consumidor final" />
      <Field label="Cédula / NIT del cliente" value={customerDoc} onChangeText={setCustomerDoc} placeholder="Opcional" keyboardType="number-pad" />
      <Chips label="Forma de pago" options={PAYMENT_METHODS} value={payment} onChange={setPayment} format={(m) => PAYMENT_LABELS[m]} />
      {payment === 'efectivo' && totals.total > 0 ? (
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: space(2) }}>
          <Field label="Paga con" value={cashText} onChangeText={setCashText} keyboardType="decimal-pad" placeholder={money(totals.total)} />
          <View style={s.quick}>
            {quickCash.map((v, i) => (
              <PressableScale key={v} onPress={() => setCashText(String(v))} style={s.quickChip} scaleTo={0.93}>
                <Text style={s.quickText}>{i === 0 ? 'Exacto' : money(v)}</Text>
              </PressableScale>
            ))}
          </View>
          {Number.isFinite(change) ? (
            <Text style={[s.change, change < 0 && { color: c.danger }]}>
              {change >= 0 ? `Vueltas: ${money(change)}` : `Faltan ${money(-change)}`}
            </Text>
          ) : null}
        </Animated.View>
      ) : null}
    </Card>
  );

  const footer = (
    <View style={[s.footer, !isWide && s.footerFloating, { paddingBottom: space(4) + (isWide ? 0 : insets.bottom) }]}>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <View style={s.totalsRow}>
        <Text style={s.totalsSub}>
          Base {money(totals.subtotal)} · IVA {money(totals.tax)}
        </Text>
        <Text style={s.total}>{money(animatedTotal)}</Text>
      </View>
      <Button title="Facturar" icon="checkmark-done" onPress={onSubmit} loading={saving} disabled={lines.length === 0} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {isWide ? (
        <View style={s.columns}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={s.leftContent} keyboardShouldPersistTaps="handled">
            {catalog}
          </ScrollView>
          <View style={s.panel}>
            <ScrollView contentContainerStyle={s.panelContent} keyboardShouldPersistTaps="handled">
              {detail}
              {customerCard}
            </ScrollView>
            {footer}
          </View>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={s.narrowContent} keyboardShouldPersistTaps="handled">
            {catalog}
            {detail}
            {customerCard}
          </ScrollView>
          {footer}
        </>
      )}

      <BarcodeScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={addByCode}
        continuous
        title="Escanear productos"
      />
    </View>
  );
}

function Tile({ product, inCart, onPress }: { product: Product; inCart: number; onPress: () => void }) {
  const s = useStyles();
  const [hovered, setHovered] = useState(false);
  const out = product.stock <= 0;
  return (
    <PressableScale
      onPress={onPress}
      disabled={out}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      scaleTo={0.95}
      style={[s.tile, inCart > 0 && s.tileActive, hovered && !out && s.tileHover, out && { opacity: 0.45 }]}
      accessibilityRole="button"
      accessibilityLabel={`Agregar ${product.name}`}
    >
      <Text style={s.tileName} numberOfLines={2}>
        {product.name}
      </Text>
      <Text style={s.tilePrice}>{money(product.price)}</Text>
      <Text style={s.tileStock}>{out ? 'Agotado' : `Quedan ${qty(product.stock)}`}</Text>
      {inCart > 0 ? <Badge value={inCart} /> : null}
    </PressableScale>
  );
}

function Badge({ value }: { value: number }) {
  const s = useStyles();
  return (
    <Animated.View key={value} entering={ZoomIn.springify().damping(12)} style={s.tileBadge}>
      <Text style={s.tileBadgeText}>{qty(value)}</Text>
    </Animated.View>
  );
}

/** Cantidad editable (sirve para productos por peso, p. ej. 0,5). */
function QtyInput({ value, onCommit }: { value: number; onCommit: (next: number) => void }) {
  const s = useStyles();
  const [text, setText] = useState(qty(value));
  const commit = () => {
    const next = parseNumber(text);
    if (Number.isFinite(next) && next !== value) onCommit(next);
    else setText(qty(value));
  };
  return (
    <TextInput
      value={text}
      onChangeText={setText}
      onEndEditing={commit}
      onSubmitEditing={commit}
      keyboardType="decimal-pad"
      selectTextOnFocus
      style={s.qtyInput}
      accessibilityLabel="Cantidad"
    />
  );
}

const useStyles = makeStyles((c: Palette) => ({
  columns: { flex: 1, flexDirection: 'row' },
  leftContent: { padding: space(5), gap: space(4) },
  panel: { width: 420, borderLeftWidth: 1, borderLeftColor: c.border, backgroundColor: c.bg },
  panelContent: { padding: space(5), gap: space(4), paddingBottom: space(6) },
  narrowContent: { padding: space(4), gap: space(4), paddingBottom: 230 },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: c.primary,
    backgroundColor: c.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    minHeight: 48,
  },
  codeInput: { flex: 1, fontSize: 16, color: c.text, paddingVertical: space(2) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2.5) },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 120,
    maxWidth: 220,
    backgroundColor: c.cardAlt,
    borderRadius: radius.md,
    padding: space(3),
    borderWidth: 1.5,
    borderColor: c.border,
    gap: 2,
  },
  tileHover: { borderColor: c.primary },
  tileActive: { borderColor: c.primary, backgroundColor: c.primarySoft },
  tileName: { fontSize: 14, fontWeight: '700', color: c.text, minHeight: 36 },
  tilePrice: { fontSize: 14, fontWeight: '800', color: c.primaryDark },
  tileStock: { fontSize: 12, color: c.muted },
  tileBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBadgeText: { color: c.onPrimary, fontWeight: '800', fontSize: 12 },
  muted: { color: c.muted, fontSize: 14, textAlign: 'center' },
  clear: { color: c.danger, fontWeight: '700' },
  emptyCart: { alignItems: 'center', gap: space(2), paddingVertical: space(3) },
  line: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  lineName: { fontSize: 15, fontWeight: '700', color: c.text },
  lineSub: { fontSize: 12, color: c.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 48,
    height: 32,
    textAlign: 'center',
    fontWeight: '800',
    fontSize: 15,
    color: c.text,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    paddingVertical: 0,
  },
  // Botones de cantidad arriba y total debajo: deja más espacio al nombre del producto.
  lineRight: { alignItems: 'flex-end', gap: space(1) },
  lineTotal: { textAlign: 'right', fontWeight: '800', color: c.text },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  quickChip: {
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    borderRadius: 999,
    backgroundColor: c.cardAlt,
    borderWidth: 1,
    borderColor: c.border,
  },
  quickText: { fontSize: 14, fontWeight: '700', color: c.text },
  change: { fontSize: 18, fontWeight: '800', color: c.primaryDark },
  footer: {
    backgroundColor: c.card,
    borderTopWidth: 1,
    borderTopColor: c.border,
    padding: space(4),
    gap: space(2.5),
  },
  footerFloating: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  totalsRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space(2) },
  totalsSub: { fontSize: 13, color: c.muted, flexShrink: 1 },
  total: { fontSize: 28, fontWeight: '800', color: c.text },
  error: { color: c.danger, fontSize: 14 },
}));
