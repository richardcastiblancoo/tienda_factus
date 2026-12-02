import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { InvoiceRow, SearchBar } from '@/components/rows';
import { colors } from '@/components/theme';
import { Button, Chips, EmptyState, Fab, styles as ui } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';
import { invoiceCode, isSameDay, isSameMonth, money } from '@/lib/format';

const PERIODS = ['Hoy', 'Este mes', 'Todas'] as const;

export default function InvoicesScreen() {
  const { invoices, refresh } = useData();
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Todas');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (period === 'Hoy' && !isSameDay(inv.created_at)) return false;
      if (period === 'Este mes' && !isSameMonth(inv.created_at)) return false;
      if (!q) return true;
      return (
        invoiceCode(inv.number).toLowerCase().includes(q) ||
        inv.customer_name.toLowerCase().includes(q) ||
        (inv.customer_doc ?? '').includes(q)
      );
    });
  }, [invoices, search, period]);

  const total = filtered.filter((i) => i.status === 'pagada').reduce((sum, i) => sum + i.total, 0);

  if (invoices.length === 0) {
    return (
      <View style={ui.center}>
        <EmptyState
          icon="receipt-outline"
          title="Aún no tienes facturas"
          message="Cuando vendas algo, crea la factura aquí. El inventario se descuenta solo."
          action={<Button title="Crear primera factura" icon="add" onPress={() => router.push('/factura/nueva')} />}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={ui.listContent}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar por número o cliente" />
            <Chips options={PERIODS} value={period} onChange={setPeriod} />
            <Text style={{ color: colors.muted }}>
              {filtered.length} {filtered.length === 1 ? 'factura' : 'facturas'} · Total vendido{' '}
              <Text style={{ fontWeight: '800', color: colors.text }}>{money(total)}</Text>
            </Text>
          </View>
        }
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: 'center' }}>No hay resultados.</Text>}
        renderItem={({ item }) => <InvoiceRow invoice={item} />}
      />
      <Fab label="Facturar" onPress={() => router.push('/factura/nueva')} />
    </View>
  );
}
