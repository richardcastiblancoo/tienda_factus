import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Invoice, Product, Supplier } from '@/lib/data/types';
import { PAYMENT_LABELS, invoiceCode, money, qty, shortDate } from '@/lib/format';

import { colors, radius, space } from './theme';
import { Badge } from './ui';

export function InvoiceRow({ invoice, compact }: { invoice: Invoice; compact?: boolean }) {
  const voided = invoice.status === 'anulada';
  return (
    <Pressable
      style={({ pressed }) => [compact ? s.compact : s.row, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/factura/${invoice.id}`)}
      accessibilityRole="button"
    >
      <View style={s.icon}>
        <Ionicons name="receipt-outline" size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>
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
    </Pressable>
  );
}

export function ProductRow({ product, supplier }: { product: Product; supplier?: Supplier }) {
  const low = product.stock <= product.min_stock;
  return (
    <Pressable
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/producto/${product.id}`)}
      accessibilityRole="button"
    >
      <View style={s.icon}>
        <Ionicons name="cube-outline" size={18} color={colors.primary} />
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
    </Pressable>
  );
}

export function SupplierRow({ supplier, productCount }: { supplier: Supplier; productCount: number }) {
  return (
    <Pressable
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/proveedor/${supplier.id}`)}
      accessibilityRole="button"
    >
      <View style={[s.icon, { backgroundColor: colors.infoSoft }]}>
        <Text style={{ color: colors.info, fontWeight: '800' }}>{supplier.name.slice(0, 1).toUpperCase()}</Text>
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
    </Pressable>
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
  return (
    <View style={s.search}>
      <Ionicons name="search" size={18} color={colors.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        style={s.searchInput}
        autoCorrect={false}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10}>
          <Ionicons name="close-circle" size={18} color={colors.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: colors.card,
    padding: space(3.5),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compact: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(1) },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '800', color: colors.text },
  voided: { color: colors.faint, textDecorationLine: 'line-through' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space(3),
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: space(2) },
});
