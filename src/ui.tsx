import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

export const C = { primary: '#2B6CB0', text: '#1A202C', muted: '#4A5568', bg: '#FFFFFF', line: '#E2E8F0', danger: '#C53030' };

export const Screen = ({ children }: PropsWithChildren) => (
  <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.screen}>{children}</ScrollView>
);

export const H1 = ({ children }: PropsWithChildren) => <Text style={s.h1} accessibilityRole="header">{children}</Text>;
export const P = ({ children, muted }: PropsWithChildren<{ muted?: boolean }>) => (
  <Text style={[s.p, muted && { color: C.muted }]}>{children}</Text>
);
export const ErrorText = ({ children }: PropsWithChildren) =>
  children ? <Text style={[s.p, { color: C.danger }]} accessibilityRole="alert">{children}</Text> : null;

export function Button({ title, onPress, busy, secondary }: { title: string; onPress: () => void; busy?: boolean; secondary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [s.btn, secondary && s.btn2, (pressed || busy) && { opacity: 0.7 }]}
    >
      {busy ? <ActivityIndicator color={secondary ? C.primary : '#fff'} /> : <Text style={[s.btnText, secondary && { color: C.primary }]}>{title}</Text>}
    </Pressable>
  );
}

export const Loading = () => <Screen><ActivityIndicator size="large" color={C.primary} /></Screen>;

const s = StyleSheet.create({
  screen: { padding: 20, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  h1: { fontSize: 24, fontWeight: '700', color: C.text },
  p: { fontSize: 16, lineHeight: 22, color: C.text },
  btn: { backgroundColor: C.primary, borderRadius: 12, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  btn2: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.primary },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
