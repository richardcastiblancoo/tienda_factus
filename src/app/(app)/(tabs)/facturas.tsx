import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { ResponsiveList } from '@/components/ResponsiveList';
import { InvoiceRow, SearchBar } from '@/components/rows';
import { space, useColors } from '@/components/theme';
import { Badge, Button, Chips, EmptyState, Fab, useUiStyles } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';
import type { PaymentMethod } from '@/lib/data/types';
import { PAYMENT_LABELS, invoiceCode, isSameDay, isSameMonth, money } from '@/lib/format';

const PERIODS = ['Hoy', 'Este mes', 'Todas'] as const;

export default function InvoicesScreen() {
  const { invoices, refresh } = useData();
  const c = useColors();
  const ui = useUiStyles();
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

  const summary = useMemo(() => {
    const paid = filtered.filter((i) => i.status === 'pagada');
    const byMethod = new Map<PaymentMethod, number>();
    for (const i of paid) byMethod.set(i.payment_method, (byMethod.get(i.payment_method) ?? 0) + i.total);
    return {
      total: paid.reduce((sum, i) => sum + i.total, 0),
      voided: filtered.length - paid.length,
      byMethod: [...byMethod.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [filtered]);

  if (invoices.length === 0) {
    return (
      <View style={ui.center}>
        <EmptyState
          icon="receipt-outline"
          title="Aún no tienes facturas"
          message="Cuando vendas algo, crea la factura aquí. Puedes escanear el código de barras de cada producto."
          action={<Button title="Crear primera factura" icon="add" onPress={() => router.push('/factura/nueva')} />}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ResponsiveList
        data={filtered}
        keyExtractor={(item) => item.id}
        onRefresh={refresh}
        header={
          <View style={{ gap: space(3), marginBottom: space(1) }}>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar por número, cliente o cédula" />
            <Chips options={PERIODS} value={period} onChange={setPeriod} />
            <Text style={{ color: c.muted }}>
              {filtered.length} {filtered.length === 1 ? 'factura' : 'facturas'} · Total vendido{' '}
              <Text style={{ fontWeight: '800', color: c.text }}>{money(summary.total)}</Text>
              {summary.voided ? ` · ${summary.voided} anulada${summary.voided === 1 ? '' : 's'}` : ''}
            </Text>
            {summary.byMethod.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                {summary.byMethod.map(([method, total]) => (
                  <Badge key={method} text={`${PAYMENT_LABELS[method]} ${money(total)}`} tone="success" />
                ))}
              </View>
            ) : null}
          </View>
        }
        empty={<Text style={{ color: c.muted, textAlign: 'center' }}>No hay resultados.</Text>}
        renderItem={(item) => <InvoiceRow invoice={item} />}
      />
      <Fab label="Facturar" onPress={() => router.push('/factura/nueva')} />
    </View>
  );
}
