import React, { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

export function Page({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[s.page, { backgroundColor: c.background, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>{children}</View>;
}

export function Heading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  const c = useColors();
  return <View style={s.heading}>
    {!!eyebrow && <Text style={[s.eyebrow, { color: c.primary }]}>{eyebrow.toUpperCase()}</Text>}
    <Text accessibilityRole="header" style={[s.title, { color: c.foreground }]}>{title}</Text>
    {!!subtitle && <Text style={[s.subtitle, { color: c.mutedForeground }]}>{subtitle}</Text>}
  </View>;
}

export function Panel({ children, style }: { children: ReactNode; style?: object }) {
  const c = useColors();
  return <View style={[s.panel, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function Action({ label, onPress, secondary = false, disabled = false, testID }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; testID?: string }) {
  const c = useColors();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={({ pressed }) => [s.action, { backgroundColor: secondary ? c.secondary : c.primary, opacity: disabled ? 0.55 : pressed ? 0.78 : 1 }]}>
    {disabled && <ActivityIndicator color={c.primaryForeground} size="small" />}
    <Text style={[s.actionText, { color: secondary ? c.secondaryForeground : c.primaryForeground }]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, editable = true, multiline = false, autoCapitalize, autoCorrect, autoComplete, returnKeyType, onSubmitEditing }: {
  label: string; value: string; onChangeText?: (value: string) => void; placeholder?: string; secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric'; editable?: boolean; multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; autoCorrect?: boolean;
  autoComplete?: 'email' | 'current-password'; returnKeyType?: 'done' | 'go' | 'next' | 'search';
  onSubmitEditing?: () => void;
}) {
  const c = useColors();
  return <View style={s.fieldWrap}>
    <Text style={[s.label, { color: c.foreground }]}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} onSubmitEditing={onSubmitEditing} returnKeyType={returnKeyType} autoCapitalize={autoCapitalize} autoCorrect={autoCorrect} autoComplete={autoComplete} placeholder={placeholder} placeholderTextColor={c.mutedForeground} secureTextEntry={secureTextEntry} keyboardType={keyboardType} editable={editable} multiline={multiline} textAlignVertical={multiline ? 'top' : 'center'} style={[s.input, { color: c.foreground, backgroundColor: editable ? c.card : c.muted, borderColor: c.input, minHeight: multiline ? 88 : 48 }]} />
  </View>;
}

export function RowButton({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.row, { borderBottomColor: c.border, opacity: pressed ? 0.72 : 1 }]}>
    <View style={{ flex: 1 }}><Text style={[s.rowTitle, { color: c.foreground }]}>{label}</Text>{!!detail && <Text style={[s.rowDetail, { color: c.mutedForeground }]}>{detail}</Text>}</View>
    <Text style={[s.chevron, { color: c.primary }]} accessibilityElementsHidden>›</Text>
  </Pressable>;
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} onPress={() => onChange(!value)} style={[s.switchRow, { borderBottomColor: c.border }]}>
    <Text style={[s.rowTitle, { color: c.foreground, flex: 1 }]}>{label}</Text>
    <View style={[s.switchTrack, { backgroundColor: value ? c.primary : c.muted, borderColor: value ? c.primary : c.input }]}><View style={[s.switchKnob, { backgroundColor: c.card, alignSelf: value ? 'flex-end' : 'flex-start' }]} /></View>
    <Text style={[s.switchValue, { color: c.mutedForeground }]}>{value ? 'On' : 'Off'}</Text>
  </Pressable>;
}

export function Notice({
  children,
  error = false,
  actionLabel,
  onAction,
}: {
  children: ReactNode;
  error?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return <Panel style={{ padding: 16, borderLeftWidth: 4, borderLeftColor: error ? c.destructive : c.highlight }}>
    <Text style={{ color: error ? c.destructive : c.foreground, fontSize: 15, lineHeight: 22 }}>{children}</Text>
    {actionLabel && onAction ? <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 8 }}>
      <Text style={{ color: error ? c.destructive : c.primary, fontSize: 15, fontWeight: '700' }}>{actionLabel}</Text>
    </Pressable> : null}
  </Panel>;
}

export function Busy() {
  const c = useColors();
  return <View accessibilityLabel="Loading" style={{ padding: 28, alignItems: 'center' }}><ActivityIndicator color={c.primary} /><Text style={{ color: c.mutedForeground, marginTop: 10 }}>Loading your information…</Text></View>;
}

const s = StyleSheet.create({
  page: { flex: 1 },
  heading: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 16 },
  eyebrow: { fontSize: 12, letterSpacing: 1.6, fontWeight: '700', marginBottom: 8 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 16, lineHeight: 23, marginTop: 7 },
  panel: { borderRadius: 14, borderWidth: 1, padding: 18, marginHorizontal: 18, marginBottom: 14 },
  action: { minHeight: 48, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 18, marginTop: 10 },
  actionText: { fontSize: 16, fontWeight: '700' },
  fieldWrap: { marginBottom: 15 },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 7 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 9, paddingHorizontal: 13, fontSize: 16, lineHeight: 23 },
  row: { minHeight: 60, paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  rowDetail: { fontSize: 14, marginTop: 3 },
  chevron: { fontSize: 26, fontWeight: '400' },
  switchRow: { minHeight: 58, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1 },
  switchTrack: { borderWidth: 1, borderRadius: 20, width: 48, height: 28, padding: 3, justifyContent: 'center' },
  switchKnob: { width: 20, height: 20, borderRadius: 12 },
  switchValue: { width: 31, fontSize: 12, textAlign: 'right' },
});
