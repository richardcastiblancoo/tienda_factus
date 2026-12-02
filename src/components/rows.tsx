import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { Invoice, Product, Supplier } from '@/lib/data/types';
import { PAYMENT_LABELS, invoiceCode, money, qty, shortDate } from '@/lib/format';

import { PressableScale } from './motion';
import { makeStyles, radius, space, useColors, type Palette } from './theme';
import { Badge } from './ui';

/** Fila tocable con efecto al pasar el mouse (web) y al presionar. */
function RowPressable({ onPress, compact, children }: { onPress: () => void; compact?: boolean; children: ReactNode }) {
  const s = useStyles();
  const [hovered, setHovered] = useState(false);
  return (
    <PressableScale
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      scaleTo={0.985}
      style={[compact ? s.compact : s.row, hovered && (compact ? s.compactHover : s.rowHover)]}
    >
      {children}
    </PressableScale>
  );
}

export function InvoiceRow({ invoice, compact }: { invoice: Invoice; compact?: boolean }) {
  const c = useColors();
  const s = useStyles();
  const voided = invoice.status === 'anulada';
  return (
    <RowPressable onPress={() => router.push(`/factura/${invoice.id}`)} compact={compact}>
      <View style={s.icon}>
        <Ionicons name="receipt-outline" size={18} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {invoiceCode(invoice.number)} · {invoice.customer_name}
        </Text>
        <Text style={s.sub}>
          {shortDate(invoice.created_at)} · {PAYMENT_LABELS[invoice.payment_method]}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={[s.amount, voided && s.voided]}>{money(invoice.total)}</Text>
        {voided ? <Badge text="Anulada" tone="danger" /> : null}
      </View>
    </RowPressable>
  );
}

export function ProductRow({ product, supplier }: { product: Product; supplier?: Supplier }) {
  const c = useColors();
  const s = useStyles();
  const low = product.stock <= product.min_stock;
  return (
    <RowPressable onPress={() => router.push(`/producto/${product.id}`)}>
      <View style={s.icon}>
        <Ionicons name={product.sku ? 'barcode-outline' : 'cube-outline'} size={18} color={c.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {[product.category, supplier?.name, product.tax_rate ? `IVA ${product.tax_rate}%` : 'Sin IVA']
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={s.amount}>{money(product.price)}</Text>
        <Badge text={`Stock ${qty(product.stock)}`} tone={product.stock <= 0 ? 'danger' : low ? 'warning' : 'neutral'} />
      </View>
    </RowPressable>
  );
}

export function SupplierRow({ supplier, productCount }: { supplier: Supplier; productCount: number }) {
  const s = useStyles();
  return (
    <RowPressable onPress={() => router.push(`/proveedor/${supplier.id}`)}>
      <View style={[s.icon, s.supplierIcon]}>
        <Text style={s.supplierLetter}>{supplier.name.slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title} numberOfLines={1}>
          {supplier.name}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {[supplier.contact_name, supplier.phone].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
        </Text>
      </View>
      <Text style={s.sub}>
        {productCount} {productCount === 1 ? 'producto' : 'productos'}
      </Text>
    </RowPressable>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const c = useColors();
  const s = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.search, focused && { borderColor: c.primary }]}>
      <Ionicons name="search" size={18} color={c.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.faint}
        style={s.searchInput}
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityLabel="Borrar búsqueda">
          <Ionicons name="close-circle" size={18} color={c.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: c.card,
    padding: space(3.5),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
  },
  rowHover: { borderColor: c.primary, backgroundColor: c.card },
  compact: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(1.5), borderRadius: radius.sm },
  compactHover: { backgroundColor: c.cardAlt },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supplierIcon: { backgroundColor: c.infoSoft },
  supplierLetter: { color: c.info, fontWeight: '800' },
  title: { fontSize: 15, fontWeight: '700', color: c.text },
  sub: { fontSize: 13, color: c.muted },
  amount: { fontSize: 15, fontWeight: '800', color: c.text },
  voided: { color: c.faint, textDecorationLine: 'line-through' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    backgroundColor: c.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: space(3),
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, color: c.text, paddingVertical: space(2) },
}));
