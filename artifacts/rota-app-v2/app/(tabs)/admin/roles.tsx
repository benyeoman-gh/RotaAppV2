import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { getListRolesAndPermissionsQueryKey, useListRolesAndPermissions, useSetRolePermissions } from '@workspace/api-client-react';
import { Action, Busy, Field, Heading, Notice, Page, Panel, RowButton, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';

export default function RolesAdmin() {
  const c = useColors();
  const qc = useQueryClient();
  const query = useListRolesAndPermissions();
  const mutation = useSetRolePermissions();
  const [roleId, setRoleId] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const selected = query.data?.roles.find(role => role.id === roleId);
  const choose = (id: string, ids: string[]) => { setRoleId(id); setPermissions(ids); setNotice(''); };
  const save = async () => {
    if (!roleId) return;
    try { await mutation.mutateAsync({ roleId, data: { permissionIds: permissions } }); await qc.invalidateQueries({ queryKey: getListRolesAndPermissionsQueryKey() }); setNotice('Permissions saved.'); }
    catch { setNotice('Permissions could not be saved. Try again.'); }
  };
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
    <Heading eyebrow="Admin" title="Roles & Permissions" subtitle="Choose a role, then review its access one permission at a time." />
    {query.isLoading && <Busy />}
    {query.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading roles" onAction={() => { void query.refetch(); }}>Roles could not be loaded.</Notice></View>}
    {!!notice && <View style={{ marginBottom: 12 }}><Notice>{notice}</Notice></View>}
    {!!query.data && <Panel style={{ padding: 0, overflow: 'hidden' }}>
      {query.data.roles.map(role => <RowButton key={role.id} label={role.name} detail={`${role.permissions.length} permissions`} onPress={() => choose(role.id, role.permissions.map(p => p.id))} />)}
    </Panel>}
    {!!selected && <Panel>
      <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 12 }}>{selected.name.toUpperCase()} ACCESS</Text>
      {(query.data?.permissionCatalog ?? []).map(permission => <SwitchRow key={permission.id} label={permission.name} value={permissions.includes(permission.id)} onChange={on => setPermissions(current => on ? [...current, permission.id] : current.filter(id => id !== permission.id))} />)}
      <Action label={mutation.isPending ? 'Saving…' : 'Save permissions'} onPress={save} disabled={mutation.isPending} />
    </Panel>}
    {!query.isLoading && !query.isError && !query.data?.roles.length && <View style={{ marginTop: 4 }}><Notice>No roles are configured yet.</Notice></View>}
  </ScrollView></Page>;
}
