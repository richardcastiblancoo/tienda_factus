import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useAuthSession } from '@/lib/auth/AuthProvider';
import { useData } from '@/lib/data/DataProvider';
import { pickProfilePhoto } from '@/lib/pickPhoto';

import { Avatar } from './Avatar';
import { makeStyles, space, type Palette } from './theme';
import { Badge, notify } from './ui';

const METHOD_LABEL = { email: 'Correo · Supabase', google: 'Google · Clerk', apple: 'Apple · Clerk' } as const;

/** Tarjeta con la foto y los datos del usuario; tocar la foto permite cambiarla. */
export function ProfileHeader() {
  const { user, isDemo } = useAuthSession();
  const { avatarUrl, displayName, profile, changeAvatar } = useData();
  const s = useStyles();
  const [uploading, setUploading] = useState(false);

  const onChangePhoto = async () => {
    try {
      const image = await pickProfilePhoto();
      if (!image) return;
      setUploading(true);
      await changeAvatar(image);
    } catch (e) {
      notify('No se pudo cambiar la foto', e instanceof Error ? e.message : undefined);
    } finally {
      setUploading(false);
    }
  };

  const since = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
    : null;

  return (
    <View style={s.wrap}>
      <Pressable
        onPress={onChangePhoto}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel="Cambiar foto de perfil"
        style={({ pressed }) => [s.photo, pressed && { opacity: 0.85 }]}
      >
        <Avatar uri={avatarUrl} name={displayName} email={user?.email} size={104} />
        <View style={s.camera}>
          {uploading ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="camera" size={16} color="#fff" />}
        </View>
      </Pressable>
      <Text style={s.name}>{displayName ?? 'Tendero'}</Text>
      {user?.email ? <Text style={s.email}>{user.email}</Text> : null}
      <View style={s.badges}>
        {user ? <Badge text={METHOD_LABEL[user.method]} tone="success" /> : null}
        {isDemo ? <Badge text="Modo demo" tone="warning" /> : null}
      </View>
      {since ? <Text style={s.since}>Tendero desde {since}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((c: Palette) => ({
  wrap: { alignItems: 'center', gap: space(1.5) },
  photo: { marginBottom: space(1) },
  camera: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.primaryDark,
    borderWidth: 2,
    borderColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 22, fontWeight: '800', color: c.text, textAlign: 'center' },
  email: { fontSize: 14, color: c.muted },
  badges: { flexDirection: 'row', gap: space(2), marginTop: space(1) },
  since: { fontSize: 12, color: c.faint, marginTop: space(1) },
}));
