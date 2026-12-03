import { useState } from 'react';
import { Text } from 'react-native';

import { ProfileHeader } from '@/components/ProfileHeader';
import { useColors, space } from '@/components/theme';
import { Button, Card, Field, Screen, notify } from '@/components/ui';
import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';
import { goBack } from '@/lib/nav';

export default function ProfileScreen() {
  const { user } = useAuthSession();
  const colors = useColors();
  const { displayName, profile, updateProfile } = useData();
  const [name, setName] = useState(displayName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (name.trim().length < 2) return setError('Escribe tu nombre.');
    setError(null);
    setSaving(true);
    try {
      await updateProfile({ full_name: name.trim() });
      goBack('/cuenta');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const onRemovePhoto = async () => {
    try {
      await updateProfile({ avatar_url: null });
    } catch (e) {
      notify('No se pudo quitar la foto', e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <Screen>
      <Card style={{ paddingVertical: space(6) }}>
        <ProfileHeader />
        <Text style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>Toca la foto para cambiarla.</Text>
        {profile?.avatar_url ? (
          <Button
            title={profile.provider_avatar_url ? 'Usar mi foto de Google' : 'Quitar foto'}
            variant="ghost"
            onPress={onRemovePhoto}
          />
        ) : null}
      </Card>

      <Card>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Tu nombre" autoComplete="name" />
        <Field
          label="Correo"
          value={user?.email ?? ''}
          editable={false}
          hint={
            user?.method === 'google'
              ? 'Lo administra tu cuenta de Google.'
              : user?.method === 'apple'
                ? 'Lo administra tu cuenta de Apple (puede ser un correo privado de Apple).'
                : 'Es el correo con el que entras.'
          }
          style={{ color: colors.muted }}
        />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Button title="Guardar" icon="checkmark" onPress={onSave} loading={saving} />
      </Card>
    </Screen>
  );
}
