import { useState } from 'react';
import { Text } from 'react-native';

import type { Store, StoreInput } from '@/lib/data/types';

import { useColors } from './theme';
import { Button, Field } from './ui';

const blankToNull = (v: string) => (v.trim() ? v.trim() : null);

export function StoreForm({
  initial,
  defaultOwnerName,
  submitLabel,
  onSubmit,
}: {
  initial?: Store | null;
  defaultOwnerName?: string | null;
  submitLabel: string;
  onSubmit: (input: StoreInput) => Promise<void>;
}) {
  const colors = useColors();
  const [name, setName] = useState(initial?.name ?? '');
  const [ownerName, setOwnerName] = useState(initial?.owner_name ?? defaultOwnerName ?? '');
  const [nit, setNit] = useState(initial?.nit ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (name.trim().length < 2) return setError('Escribe el nombre de tu tienda.');
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        owner_name: blankToNull(ownerName),
        nit: blankToNull(nit),
        phone: blankToNull(phone),
        address: blankToNull(address),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Field label="Nombre de la tienda *" value={name} onChangeText={setName} placeholder="Ej: Tienda Doña Rosa" />
      <Field label="Propietario" value={ownerName} onChangeText={setOwnerName} placeholder="Tu nombre" />
      <Field
        label="NIT o cédula"
        value={nit}
        onChangeText={setNit}
        placeholder="900.123.456-7"
        hint="Aparece en tus facturas."
      />
      <Field label="Teléfono" value={phone} onChangeText={setPhone} placeholder="300 123 4567" keyboardType="phone-pad" />
      <Field label="Dirección" value={address} onChangeText={setAddress} placeholder="Calle 10 # 5-20, Barrio Centro" />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={submitLabel} onPress={submit} loading={saving} icon="checkmark" />
    </>
  );
}
