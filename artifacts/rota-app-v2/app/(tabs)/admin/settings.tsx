import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { getGetSettingsQueryKey, useGetSettings, useUpdateSettings } from '@workspace/api-client-react';
import type { Settings } from '@workspace/api-client-react';
import { Action, Busy, Field, Heading, Notice, Page, Panel, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

type FormState = { weeklyHoursCap: string; withdrawalNoticeHours: string; autoSelectHours: string; urgentShiftHours: string; contractedFirstPriority: boolean; contractedHoursPresets: string; weekStarts: 'Monday' | 'Sunday'; shiftLengthHours: string; paidBreakMinutes: string; minRestHours: string; minDaysOffPerWeek: string };
const toForm = (s: Settings): FormState => ({ weeklyHoursCap: String(s.weeklyHoursCap), withdrawalNoticeHours: String(s.withdrawalNoticeHours), autoSelectHours: String(s.autoSelectHours), urgentShiftHours: String(s.urgentShiftHours), contractedFirstPriority: s.contractedFirstPriority, contractedHoursPresets: s.contractedHoursPresets.join(', '), weekStarts: s.weekStarts, shiftLengthHours: String(s.shiftLengthHours), paidBreakMinutes: String(s.paidBreakMinutes), minRestHours: String(s.minRestHours), minDaysOffPerWeek: String(s.minDaysOffPerWeek) });
export default function SettingsAdmin() {
  const c = useColors();
  const qc = useQueryClient();
  const query = useGetSettings();
  const mutation = useUpdateSettings();
  const [form, setForm] = useState<FormState | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (query.data && !form) setForm(toForm(query.data)); }, [query.data, form]);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm(current => current ? { ...current, [key]: value } : current);
  const save = async () => {
    if (!form) return;
    const numbers = [form.weeklyHoursCap, form.withdrawalNoticeHours, form.autoSelectHours, form.urgentShiftHours, form.shiftLengthHours, form.paidBreakMinutes, form.minRestHours, form.minDaysOffPerWeek].map(Number);
    const presets = form.contractedHoursPresets.split(',').map(v => Number(v.trim())).filter(v => Number.isFinite(v));
    if (numbers.some(n => !Number.isFinite(n)) || numbers[0] < 1 || numbers.slice(1, 4).some(n => n < 0) || !Number.isInteger(numbers[4]) || numbers[4] < 1 || numbers[4] > 24 || !Number.isInteger(numbers[5]) || numbers[5] < 0 || numbers[5] > 1440 || numbers[6] < 0 || !Number.isInteger(numbers[7]) || numbers[7] < 0 || numbers[7] > 7 || !form.contractedHoursPresets.trim() || presets.length !== form.contractedHoursPresets.split(',').length || presets.some(n => n < 0)) {
      setNotice('Check that every value is a valid number and within the allowed range.'); return;
    }
    const data: Settings = { weeklyHoursCap: numbers[0], withdrawalNoticeHours: numbers[1], autoSelectHours: numbers[2], urgentShiftHours: numbers[3], contractedFirstPriority: form.contractedFirstPriority, contractedHoursPresets: presets, weekStarts: form.weekStarts, shiftLengthHours: numbers[4], paidBreakMinutes: numbers[5], minRestHours: numbers[6], minDaysOffPerWeek: numbers[7] };
    try { const result = await mutation.mutateAsync({ data }); qc.setQueryData(getGetSettingsQueryKey(), result); await qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() }); setNotice('Settings saved.'); }
    catch { setNotice('Settings could not be saved. Please try again.'); }
  };
  return <Page><KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 115 }}>
    <Heading eyebrow="Admin" title="Settings" subtitle="Set the club-wide rules that guide rota planning." />
    {query.isLoading && <Busy />}
    {query.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading settings" onAction={() => { void query.refetch(); }}>Settings could not be loaded.</Notice></View>}
    {!!notice && <View style={{ marginBottom: 12 }}><Notice>{notice}</Notice></View>}
    {!!form && <Panel>
      <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 14 }}>HOURS & NOTICE</Text>
      <Field label="Weekly hours cap" value={form.weeklyHoursCap} onChangeText={v => set('weeklyHoursCap', v)} keyboardType="numeric" />
      <Field label="Withdrawal notice (hours)" value={form.withdrawalNoticeHours} onChangeText={v => set('withdrawalNoticeHours', v)} keyboardType="numeric" />
      <Field label="Auto-select window (hours)" value={form.autoSelectHours} onChangeText={v => set('autoSelectHours', v)} keyboardType="numeric" />
      <Field label="Urgent shift threshold (hours)" value={form.urgentShiftHours} onChangeText={v => set('urgentShiftHours', v)} keyboardType="numeric" />
      <SwitchRow label="Contracted staff receive first priority" value={form.contractedFirstPriority} onChange={v => set('contractedFirstPriority', v)} />
      <Field label="Contracted hours presets" value={form.contractedHoursPresets} onChangeText={v => set('contractedHoursPresets', v)} placeholder="16, 24, 32" />
      <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: -8, marginBottom: 14 }}>Separate preset values with commas.</Text>
      <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10 }}>WEEK START</Text>
      <SwitchRow label="Week starts Monday" value={form.weekStarts === 'Monday'} onChange={v => set('weekStarts', v ? 'Monday' : 'Sunday')} />
      <Text style={{ color: c.mutedForeground, fontSize: 14, marginTop: 8 }}>Current selection: {form.weekStarts}</Text>
      <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 24, marginBottom: 14 }}>SHIFT RULES</Text>
      <Field label="Shift length (hours)" value={form.shiftLengthHours} onChangeText={v => set('shiftLengthHours', v)} keyboardType="numeric" />
      <Field label="Paid break (minutes, information only)" value={form.paidBreakMinutes} onChangeText={v => set('paidBreakMinutes', v)} keyboardType="numeric" />
      <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: -8, marginBottom: 14 }}>The full shift length remains paid.</Text>
      <Field label="Minimum rest between shifts (hours)" value={form.minRestHours} onChangeText={v => set('minRestHours', v)} keyboardType="numeric" />
      <Field label="Minimum days off per week" value={form.minDaysOffPerWeek} onChangeText={v => set('minDaysOffPerWeek', v)} keyboardType="numeric" />
      <Action label={mutation.isPending ? 'Saving…' : 'Save settings'} onPress={save} disabled={mutation.isPending} />
    </Panel>}
  </KeyboardAwareScrollViewCompat></Page>;
}
