import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { BarcodeScanner } from '@/components/LazyBarcodeScanner';
import { useToast } from '@/components/Toast';
import { useColors } from '@/components/theme';
import { Button, Card, Chips, Field, IconButton, Screen, confirmAction, notify } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { useData } from '@/lib/data/DataProvider';
import { TAX_RATES } from '@/lib/data/types';
import { money, parseNumber } from '@/lib/format';

const NO_SUPPLIER = 'Ninguno';
const blankToNull = (v: string) => (v.trim() ? v.trim() : null);
const numText = (n: number | undefined) => (n === undefined ? '' : String(n));

export default function ProductFormScreen() {
  const { id, sku: skuParam } = useLocalSearchParams<{ id: string; sku?: string }>();
  const colors = useColors();
  const isNew = id === 'nuevo';
  const { products, suppliers, saveProduct, deleteProduct } = useData();
  const product = products.find((p) => p.id === id);

  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? skuParam ?? '');
  const [scannerOpen, setScannerOpen] = useState(false);
  const toast = useToast();
  const [category, setCategory] = useState(product?.category ?? '');
  const [price, setPrice] = useState(numText(product?.price));
  const [cost, setCost] = useState(numText(product?.cost));
  const [stock, setStock] = useState(numText(product?.stock));
  const [minStock, setMinStock] = useState(numText(product?.min_stock ?? 5));
  const [taxRate, setTaxRate] = useState<number>(product?.tax_rate ?? 19);
  const [supplierId, setSupplierId] = useState<string>(product?.supplier_id ?? NO_SUPPLIER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isNew && !product) {
    return (
      <Screen>
        <Text style={{ color: colors.muted }}>Este producto ya no existe.</Text>
      </Screen>
    );
  }

  const skuKey = sku.trim().toLowerCase();
  const duplicate = skuKey ? products.find((p) => p.id !== id && (p.sku ?? '').trim().toLowerCase() === skuKey) : undefined;

  const priceN = parseNumber(price);
  const costN = cost ? parseNumber(cost) : 0;
  const margin = priceN > 0 && costN > 0 ? Math.round(((priceN - costN) / priceN) * 100) : null;

  const onSave = async () => {
    const stockN = stock ? parseNumber(stock) : 0;
    const minN = minStock ? parseNumber(minStock) : 0;
    if (name.trim().length < 2) return setError('Escribe el nombre del producto.');
    if (duplicate) return setError(`El código ${sku.trim()} ya lo tiene "${duplicate.name}".`);
    if (!(priceN > 0)) return setError('Escribe un precio de venta válido.');
    if (Number.isNaN(costN) || costN < 0) return setError('El costo no es válido.');
    if (Number.isNaN(stockN) || stockN < 0) return setError('El stock no es válido.');
    if (Number.isNaN(minN) || minN < 0) return setError('El stock mínimo no es válido.');
    setError(null);
    setSaving(true);
    try {
      await saveProduct(
        {
          name: name.trim(),
          sku: blankToNull(sku),
          category: blankToNull(category),
          price: priceN,
          cost: costN,
          stock: stockN,
          min_stock: minN,
          tax_rate: taxRate,
          supplier_id: supplierId === NO_SUPPLIER ? null : supplierId,
        },
        isNew ? undefined : id,
      );
      toast.show({ message: isNew ? `${name.trim()} agregado` : 'Cambios guardados' });
      goBack('/productos');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!(await confirmAction('Eliminar producto', `¿Eliminar "${product?.name}"? Las facturas pasadas no cambian.`, 'Eliminar'))) return;
    try {
      await deleteProduct(id);
      goBack('/productos');
    } catch (e) {
      notify('No se pudo eliminar', e instanceof Error ? e.message : undefined);
    }
  };

  const supplierOptions = [NO_SUPPLIER, ...suppliers.map((s) => s.id)];
  const supplierName = (value: string) => suppliers.find((s) => s.id === value)?.name ?? NO_SUPPLIER;

  return (
    <Screen maxWidth={720}>
      <Stack.Screen options={{ title: isNew ? 'Nuevo producto' : 'Editar producto' }} />
      <Card>
        <Field label="Nombre *" value={name} onChangeText={setName} placeholder="Ej: Gaseosa 400 ml" />
        <Field
          label="Código de barras"
          value={sku}
          onChangeText={setSku}
          placeholder="Escanéalo o escríbelo (opcional)"
          autoCapitalize="characters"
          autoCorrect={false}
          error={duplicate ? `Ya lo tiene "${duplicate.name}".` : null}
          hint="Con el código podrás agregar el producto a la factura escaneándolo."
          right={<IconButton icon="scan-outline" label="Escanear código de barras" tone="primary" size={50} onPress={() => setScannerOpen(true)} />}
        />
        <Field label="Categoría" value={category} onChangeText={setCategory} placeholder="Ej: Bebidas" />
      </Card>

      <Card>
        <Field
          label="Precio de venta (IVA incluido) *"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="2500"
          hint={priceN > 0 ? money(priceN) : undefined}
        />
        <Field
          label="Costo (lo que te cuesta)"
          value={cost}
          onChangeText={setCost}
          keyboardType="decimal-pad"
          placeholder="1800"
          hint={margin !== null ? `Ganancia: ${money(priceN - costN)} por unidad (${margin}%)` : undefined}
        />
        <Chips label="IVA" options={TAX_RATES} value={taxRate as (typeof TAX_RATES)[number]} onChange={setTaxRate} format={(v) => (v ? `${v}%` : 'Exento')} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="Stock actual" value={stock} onChangeText={setStock} keyboardType="decimal-pad" placeholder="0" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Avisar cuando queden" value={minStock} onChangeText={setMinStock} keyboardType="decimal-pad" placeholder="5" />
          </View>
        </View>
        {suppliers.length ? (
          <Chips label="Proveedor" options={supplierOptions} value={supplierId} onChange={setSupplierId} format={supplierName} />
        ) : (
          <Button title="Agregar un proveedor primero" variant="ghost" icon="people-outline" onPress={() => router.push('/proveedor/nuevo')} />
        )}
      </Card>

      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={isNew ? 'Guardar producto' : 'Guardar cambios'} icon="checkmark" onPress={onSave} loading={saving} />
      {!isNew ? <Button title="Eliminar producto" icon="trash-outline" variant="danger" onPress={onDelete} /> : null}
      <BarcodeScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Código del producto"
        onScan={(code) => {
          setSku(code);
          toast.show({ message: `Código ${code} listo` });
        }}
      />
    </Screen>
  );
}
