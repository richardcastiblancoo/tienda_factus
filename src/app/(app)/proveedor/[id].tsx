import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { ProductRow } from '@/components/rows';
import { useColors } from '@/components/theme';
import { Button, Card, Field, Screen, SectionTitle, confirmAction, notify } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { useData } from '@/lib/data/DataProvider';

const blankToNull = (v: string) => (v.trim() ? v.trim() : null);

export default function SupplierFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const isNew = id === 'nuevo';
  const { suppliers, products, saveSupplier, deleteSupplier } = useData();
  const supplier = suppliers.find((s) => s.id === id);

  const [name, setName] = useState(supplier?.name ?? '');
  const [nit, setNit] = useState(supplier?.nit ?? '');
  const [contact, setContact] = useState(supplier?.contact_name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [email, setEmail] = useState(supplier?.email ?? '');
  const [address, setAddress] = useState(supplier?.address ?? '');
  const [notes, setNotes] = useState(supplier?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isNew && !supplier) {
    return (
      <Screen>
        <Text style={{ color: colors.muted }}>Este proveedor ya no existe.</Text>
      </Screen>
    );
  }

  const linkedProducts = products.filter((p) => p.supplier_id === id);

  const onSave = async () => {
    if (name.trim().length < 2) return setError('Escribe el nombre del proveedor.');
    setError(null);
    setSaving(true);
    try {
      await saveSupplier(
        {
          name: name.trim(),
          nit: blankToNull(nit),
          contact_name: blankToNull(contact),
          phone: blankToNull(phone),
          email: blankToNull(email),
          address: blankToNull(address),
          notes: blankToNull(notes),
        },
        isNew ? undefined : id,
      );
      goBack('/proveedores');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirmAction(
      'Eliminar proveedor',
      linkedProducts.length
        ? `Sus ${linkedProducts.length} productos quedarán sin proveedor. ¿Eliminar "${supplier?.name}"?`
        : `¿Eliminar "${supplier?.name}"?`,
      'Eliminar',
    );
    if (!ok) return;
    try {
      await deleteSupplier(id);
      goBack('/proveedores');
    } catch (e) {
      notify('No se pudo eliminar', e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'Nuevo proveedor' : 'Editar proveedor' }} />
      <Card>
        <Field label="Nombre o empresa *" value={name} onChangeText={setName} placeholder="Ej: Distribuidora El Mayorista" />
        <Field label="NIT" value={nit} onChangeText={setNit} placeholder="800.123.456-1" />
        <Field label="Persona de contacto" value={contact} onChangeText={setContact} placeholder="Ej: Carlos (vendedor)" />
        <Field label="Teléfono / WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="310 000 0000" />
        <Field label="Correo" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="ventas@proveedor.com" />
        <Field label="Dirección" value={address} onChangeText={setAddress} placeholder="Opcional" />
        <Field label="Notas" value={notes} onChangeText={setNotes} placeholder="Ej: Pasa los martes. Pedido mínimo $200.000" multiline style={{ minHeight: 80, paddingTop: 12 }} />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Button title={isNew ? 'Guardar proveedor' : 'Guardar cambios'} icon="checkmark" onPress={onSave} loading={saving} />
      </Card>

      {!isNew ? (
        <>
          {linkedProducts.length ? (
            <>
              <SectionTitle>Productos de este proveedor</SectionTitle>
              {linkedProducts.map((p) => (
                <ProductRow key={p.id} product={p} />
              ))}
            </>
          ) : null}
          <Button title="Eliminar proveedor" icon="trash-outline" variant="danger" onPress={onDelete} />
        </>
      ) : null}
    </Screen>
  );
}
