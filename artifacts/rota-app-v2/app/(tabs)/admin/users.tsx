import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getListUsersAndRolesQueryKey, useListUsersAndRoles, useListRolesAndPermissions, useSetUserRoles } from '@workspace/api-client-react';
import { Action, Busy, Heading, Notice, Page, Panel, RowButton, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';

export default function UsersAdmin() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const users = useListUsersAndRoles();
  const roles = useListRolesAndPermissions();
  const setRoles = useSetUserRoles();
  const [selected, setSelected] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const begin = (id: string, ids: string[]) => { setSelected(id); setChosen(ids); setNotice(''); };
  const save = async () => {
    if (!selected) return;
    try {
      await setRoles.mutateAsync({ userId: selected, data: { roleIds: chosen } });
      await qc.invalidateQueries({ queryKey: getListUsersAndRolesQueryKey() });
      setNotice('Role assignments saved.');
    } catch { setNotice('Changes could not be saved. Please try again.'); }
  };
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
    <Heading eyebrow="Admin" title="Users & Roles" subtitle="Assign one or more roles to existing staff accounts." />
    {(users.isLoading || roles.isLoading) && <Busy />}
    {(users.isError || roles.isError) && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading users and roles" onAction={() => { void users.refetch(); void roles.refetch(); }}>Could not load users or roles.</Notice></View>}
    {!!notice && <View style={{ marginBottom: 10 }}><Notice>{notice}</Notice></View>}
    {!!users.data && users.data.map(person => <Panel key={person.id} style={{ padding: 0, overflow: 'hidden' }}>
      <RowButton label={person.fullName} detail={person.email} onPress={() => { begin(person.id, person.roleIds); }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: 4, marginBottom: 8 }}>Assigned: {person.roleNames.length ? person.roleNames.join(', ') : 'No roles'}</Text>
        <Action label="View profile" secondary onPress={() => router.push(`/admin/profile/${person.id}`)} />
        {selected === person.id && <View style={{ marginTop: 10 }}>
          <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 5 }}>ROLE ASSIGNMENTS</Text>
          {!roles.data?.roles.length && <Text style={{ color: c.mutedForeground }}>No roles are configured yet.</Text>}
          {roles.data?.roles.map(role => <SwitchRow key={role.id} label={role.name} value={chosen.includes(role.id)} onChange={on => setChosen(current => on ? [...current, role.id] : current.filter(id => id !== role.id))} />)}
          <Action label={setRoles.isPending ? 'Saving…' : 'Save roles'} onPress={save} disabled={setRoles.isPending} />
        </View>}
      </View>
    </Panel>)}
  </ScrollView></Page>;
}
