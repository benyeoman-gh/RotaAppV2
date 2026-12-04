import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { getListAreasQueryKey, useCreateArea, useListAreas, useUpdateArea } from '@workspace/api-client-react';
import { Action, Busy, Field, Heading, Notice, Page, Panel, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

export default function AreasAdmin() {
  const c = useColors();
  const qc = useQueryClient();
  const query = useListAreas();
  const create = useCreateArea();
  const update = useUpdateArea();
  const [newName, setNewName] = useState('');
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: getListAreasQueryKey() });
  const addArea = async () => {
    if (!newName.trim()) { setNotice('Enter an area name before adding it.'); return; }
    try { await create.mutateAsync({ data: { name: newName.trim() } }); setNewName(''); setNotice('Area added.'); await refresh(); }
    catch { setNotice('Area could not be added. Try again.'); }
  };
  const renameArea = async (areaId: string) => {
    const name = renames[areaId]?.trim();
    if (!name) { setNotice('Enter a name to rename this area.'); return; }
    try { await update.mutateAsync({ areaId, data: { name } }); setNotice('Area name updated.'); await refresh(); }
    catch { setNotice('Area could not be updated. Try again.'); }
  };
  const retire = async (areaId: string, retired: boolean) => {
    try { await update.mutateAsync({ areaId, data: { retired } }); setNotice(retired ? 'Area retired.' : 'Area restored.'); await refresh(); }
    catch { setNotice('Area status could not be changed. Try again.'); }
  };
  return <Page><KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 115 }}>
    <Heading eyebrow="Admin" title="Areas" subtitle="Maintain the work areas used across the club." />
    {!!notice && <View style={{ marginBottom: 12 }}><Notice>{notice}</Notice></View>}
    <Panel>
      <Text style={{ color: c.primary, fontSize: 12, letterSpacing: 1, fontWeight: '700', marginBottom: 12 }}>ADD AN AREA</Text>
      <Field label="Area name" value={newName} onChangeText={setNewName} placeholder="For example, Terrace" />
      <Action label={create.isPending ? 'Adding…' : 'Add area'} onPress={addArea} disabled={create.isPending} />
    </Panel>
    {query.isLoading && <Busy />}
    {query.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading areas" onAction={() => { void query.refetch(); }}>Areas could not be loaded.</Notice></View>}
    {query.data?.map(area => <Panel key={area.id}>
      <Text style={{ color: c.primary, fontSize: 12, letterSpacing: 1, fontWeight: '700', marginBottom: 10 }}>{area.retired ? 'RETIRED AREA' : 'ACTIVE AREA'}</Text>
      <Field label={`Rename ${area.name}`} value={renames[area.id] ?? area.name} onChangeText={value => setRenames(current => ({ ...current, [area.id]: value }))} />
      <Action label="Save name" onPress={() => renameArea(area.id)} secondary disabled={update.isPending} />
      <SwitchRow label={area.retired ? 'Area is retired' : 'Area is active'} value={!area.retired} onChange={active => retire(area.id, !active)} />
    </Panel>)}
  </KeyboardAwareScrollViewCompat></Page>;
}
