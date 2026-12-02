import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { ResponsiveList } from '@/components/ResponsiveList';
import { ProductRow, SearchBar } from '@/components/rows';
import { space, useColors } from '@/components/theme';
import { Button, Chips, EmptyState, Fab, useUiStyles } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';

const FILTERS = ['Todos', 'Stock bajo'] as const;

export default function ProductsScreen() {
  const { products, suppliers, refresh } = useData();
  const c = useColors();
  const ui = useUiStyles();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos');

  const supplierById = useMemo(() => new Map(suppliers.map((sup) => [sup.id, sup])), [suppliers]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'Stock bajo' && p.stock > p.min_stock) return false;
      if (!q) return true;
      return [p.name, p.sku, p.category].some((v) => (v ?? '').toLowerCase().includes(q));
    });
  }, [products, search, filter]);

  if (products.length === 0) {
    return (
      <View style={ui.center}>
        <EmptyState
          icon="cube-outline"
          title="Registra tus productos"
          message="Agrega lo que vendes con su precio, IVA, stock y código de barras."
          action={<Button title="Agregar producto" icon="add" onPress={() => router.push('/producto/nuevo')} />}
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
            <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar por nombre, código o categoría" />
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
          </View>
        }
        empty={<Text style={{ color: c.muted, textAlign: 'center' }}>No hay resultados.</Text>}
        renderItem={(item) => (
          <ProductRow product={item} supplier={item.supplier_id ? supplierById.get(item.supplier_id) : undefined} />
        )}
      />
      <Fab label="Producto" onPress={() => router.push('/producto/nuevo')} />
    </View>
  );
}
