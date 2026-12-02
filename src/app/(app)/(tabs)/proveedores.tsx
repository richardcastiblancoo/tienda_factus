import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';

import { SearchBar, SupplierRow } from '@/components/rows';
import { colors } from '@/components/theme';
import { Button, EmptyState, Fab, styles as ui } from '@/components/ui';
import { useData } from '@/lib/data/DataProvider';

export default function SuppliersScreen() {
  const { suppliers, products, refresh } = useData();
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) if (p.supplier_id) map.set(p.supplier_id, (map.get(p.supplier_id) ?? 0) + 1);
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => [s.name, s.contact_name, s.nit, s.phone].some((v) => (v ?? '').toLowerCase().includes(q)));
  }, [suppliers, search]);

  if (suppliers.length === 0) {
    return (
      <View style={ui.center}>
        <EmptyState
          icon="people-outline"
          title="Agrega tus proveedores"
          message="Guarda quién te surte (Postobón, Alpina, el mayorista…) y cómo contactarlos."
          action={<Button title="Agregar proveedor" icon="add" onPress={() => router.push('/proveedor/nuevo')} />}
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
          <View style={{ marginBottom: 4 }}>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Buscar proveedor" />
          </View>
        }
        ListEmptyComponent={<Text style={{ color: colors.muted, textAlign: 'center' }}>No hay resultados.</Text>}
        renderItem={({ item }) => <SupplierRow supplier={item} productCount={counts.get(item.id) ?? 0} />}
      />
      <Fab label="Proveedor" onPress={() => router.push('/proveedor/nuevo')} />
    </View>
  );
}
