import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { ProductRow, SearchBar } from '@/components/rows';
import { colors } from '@/components/theme';
import { Button, Chips, EmptyState, Fab, styles as ui } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';

const FILTERS = ['Todos', 'Stock bajo'] as const;

export default function ProductsScreen() {
  const { products, suppliers, refresh } = useData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Todos');

  const supplierById = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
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
          message="Agrega lo que vendes con su precio, IVA y cuántas unidades tienes."
          action={<Button title="Agregar producto" icon="add" onPress={() => router.push('/producto/nuevo')} />}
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
            <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar por nombre, código o categoría" />
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
          </View>
        }
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: 'center' }}>No hay resultados.</Text>}
        renderItem={({ item }) => (
          <ProductRow product={item} supplier={item.supplier_id ? supplierById.get(item.supplier_id) : undefined} />
        )}
      />
      <Fab label="Producto" onPress={() => router.push('/producto/nuevo')} />
    </View>
  );
}
