import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { getListOpeningHoursQueryKey, useListOpeningHours, useUpdateOpeningHours } from '@workspace/api-client-react';
import { Action, Busy, Field, Heading, Notice, Page, Panel, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';

type LocalHours = { opensAt: string; closesAt: string; closed: boolean };
export default function OpeningHoursAdmin() {
  const c = useColors();
  const qc = useQueryClient();
  const query = useListOpeningHours();
  const update = useUpdateOpeningHours();
  const [edited, setEdited] = useState<Record<string, LocalHours>>({});
  const [notice, setNotice] = useState('');
  const valueFor = (hour: NonNullable<typeof query.data>[number]): LocalHours => edited[hour.id] ?? { opensAt: hour.opensAt, closesAt: hour.closesAt, closed: hour.closed };
  const change = (id: string, patch: Partial<LocalHours>, source: LocalHours) => setEdited(current => ({ ...current, [id]: { ...source, ...patch } }));
  const save = async (id: string, value: LocalHours) => {
    if (!value.closed && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.opensAt + '') ) { setNotice('Use 24-hour time, for example 09:00.'); return; }
    if (!value.closed && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.closesAt + '')) { setNotice('Use 24-hour time, for example 17:30.'); return; }
    try { await update.mutateAsync({ hoursId: id, data: value }); await qc.invalidateQueries({ queryKey: getListOpeningHoursQueryKey() }); setNotice('Opening hours saved.'); }
    catch { setNotice('Opening hours could not be saved. Try again.'); }
  };
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
    <Heading eyebrow="Admin" title="Opening Hours" subtitle="Set the usual weekday hours for each area." />
    <View style={{ marginHorizontal: 18, marginBottom: 14 }}><Notice>Times use 24-hour format. Mark a day closed when the area is not open.</Notice></View>
    {!!notice && <View style={{ marginBottom: 12 }}><Notice>{notice}</Notice></View>}
    {query.isLoading && <Busy />}
    {query.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading opening hours" onAction={() => { void query.refetch(); }}>Opening hours could not be loaded.</Notice></View>}
    {query.data?.map(hour => {
      const value = valueFor(hour);
      return <Panel key={hour.id}>
        <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 12 }}>{hour.areaName.toUpperCase()}</Text>
        <Text style={{ color: c.foreground, fontWeight: '700', fontSize: 19, marginBottom: 12 }}>{hour.dayName}</Text>
        <SwitchRow label="Closed this day" value={value.closed} onChange={closed => change(hour.id, { closed }, value)} />
        {!value.closed && <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Opens at" value={value.opensAt} onChangeText={opensAt => change(hour.id, { opensAt }, value)} placeholder="09:00" /></View>
          <View style={{ flex: 1 }}><Field label="Closes at" value={value.closesAt} onChangeText={closesAt => change(hour.id, { closesAt }, value)} placeholder="17:00" /></View>
        </View>}
        <Action label={update.isPending ? 'Saving…' : 'Save hours'} onPress={() => save(hour.id, value)} disabled={update.isPending} />
      </Panel>;
    })}
  </ScrollView></Page>;
}
