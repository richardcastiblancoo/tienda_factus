import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, Text, View, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import type { PasswordCheck } from '@/lib/auth/passwordPolicy';

import { space, useColors } from './theme';
import { Field } from './ui';

type PasswordFieldProps = Omit<TextInputProps, 'secureTextEntry'> & {
  label: string;
  hint?: string;
  error?: string | null;
};

/** Campo de contraseña con botón para verla u ocultarla y aviso de Bloq Mayús (en el computador). */
export function PasswordField({ hint, style, onKeyPress, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const c = useColors();

  return (
    <Field
      {...props}
      hint={capsLock ? 'Bloq Mayús está activado.' : hint}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      style={[{ paddingRight: 52 }, style]}
      onKeyPress={(e) => {
        if (Platform.OS === 'web') {
          const native = e.nativeEvent as unknown as { getModifierState?: (key: string) => boolean };
          if (typeof native.getModifierState === 'function') setCapsLock(native.getModifierState('CapsLock'));
        }
        onKeyPress?.(e);
      }}
      right={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          hitSlop={6}
          style={({ pressed }) => ({
            position: 'absolute',
            right: 4,
            width: 46,
            height: 50,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={c.muted} />
        </Pressable>
      }
    />
  );
}

/** Barra de seguridad de la contraseña con las reglas que faltan. */
export function PasswordStrength({ check }: { check: PasswordCheck }) {
  const c = useColors();
  const tone = [c.border, c.danger, c.warning, c.primary, c.primary][check.score];

  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition} style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }} accessibilityRole="progressbar" accessibilityLabel={`Seguridad de la contraseña: ${check.label}`}>
        <View style={{ flex: 1, flexDirection: 'row', gap: space(1.5) }}>
          {[1, 2, 3, 4].map((step) => (
            <View
              key={step}
              style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: check.score >= step ? tone : c.border }}
            />
          ))}
        </View>
        <Text style={{ fontSize: 13, fontWeight: '700', color: tone, minWidth: 74, textAlign: 'right' }}>{check.label}</Text>
      </View>
      <View style={{ gap: space(1) }}>
        {check.rules.map((rule) => (
          <View key={rule.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
            <Ionicons
              name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={rule.ok ? c.primary : c.faint}
            />
            <Text style={{ fontSize: 13, color: rule.ok ? c.text : c.muted }}>{rule.text}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}
