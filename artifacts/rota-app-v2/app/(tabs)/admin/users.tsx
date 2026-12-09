import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  getListUsersAndRolesQueryKey,
  useCreateAdminUser,
  useListUsersAndRoles,
  useListRolesAndPermissions,
  useSetUserActive,
  useSetUserRoles,
} from '@workspace/api-client-react';
import { Action, Busy, Field, Heading, Notice, Page, Panel, RowButton, SwitchRow } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

export default function UsersAdmin() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const users = useListUsersAndRoles();
  const roles = useListRolesAndPermissions();
  const setRoles = useSetUserRoles();
  const createUser = useCreateAdminUser();
  const setUserActive = useSetUserActive();
  const [selected, setSelected] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [postcode, setPostcode] = useState('');
  const [newRoleIds, setNewRoleIds] = useState<string[]>([]);
  const [confirmStatus, setConfirmStatus] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [noticeIsError, setNoticeIsError] = useState(false);
  const begin = (id: string, ids: string[]) => { setSelected(id); setChosen(ids); setNotice(''); };
  const create = async () => {
    setNotice('');
    setNoticeIsError(false);
    if (newRoleIds.length === 0) {
      setNotice('Choose at least one role for the new account.');
      setNoticeIsError(true);
      return;
    }
    try {
      await createUser.mutateAsync({
        data: {
          fullName,
          email,
          temporaryPassword,
          postcode,
          roleIds: newRoleIds,
        },
      });
      await qc.invalidateQueries({ queryKey: getListUsersAndRolesQueryKey() });
      setFullName('');
      setEmail('');
      setTemporaryPassword('');
      setPostcode('');
      setNewRoleIds([]);
      setNotice('Staff account created. No email or invitation was sent.');
    } catch {
      setNotice('Account could not be created. Check the details and whether the email is already in use.');
      setNoticeIsError(true);
    }
  };
  const save = async () => {
    if (!selected) return;
    try {
      await setRoles.mutateAsync({ userId: selected, data: { roleIds: chosen } });
      await qc.invalidateQueries({ queryKey: getListUsersAndRolesQueryKey() });
      setNotice('Role assignments saved.');
      setNoticeIsError(false);
    } catch { setNotice('Changes could not be saved. Please try again.'); setNoticeIsError(true); }
  };
  const changeActive = async (id: string, active: boolean) => {
    setNotice('');
    try {
      await setUserActive.mutateAsync({ userId: id, data: { active } });
      await qc.invalidateQueries({ queryKey: getListUsersAndRolesQueryKey() });
      setConfirmStatus(null);
      setNotice(active ? 'Account reactivated.' : 'Account deactivated and existing sessions signed out.');
      setNoticeIsError(false);
    } catch {
      setNotice('Account status could not be changed. Please try again.');
      setNoticeIsError(true);
    }
  };
  return <Page><KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
    <Heading eyebrow="Admin" title="Users & Roles" subtitle="Assign one or more roles to existing staff accounts." />
    {(users.isLoading || roles.isLoading) && <Busy />}
    {(users.isError || roles.isError) && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading users and roles" onAction={() => { void users.refetch(); void roles.refetch(); }}>Could not load users or roles.</Notice></View>}
    {!!notice && <View style={{ marginBottom: 10 }}><Notice error={noticeIsError}>{notice}</Notice></View>}
    <Panel>
      <Text style={{ color: c.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 12 }}>CREATE STAFF ACCOUNT</Text>
      <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Staff member name" autoCapitalize="words" />
      <Field label="Email address" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
      <Field label="Temporary password" value={temporaryPassword} onChangeText={setTemporaryPassword} placeholder="At least 12 characters" secureTextEntry autoComplete="current-password" />
      <Field label="Postcode" value={postcode} onChangeText={setPostcode} placeholder="Required staff profile field" autoCapitalize="characters" />
      <Text style={{ color: c.foreground, fontWeight: '700', marginBottom: 4 }}>Roles</Text>
      {roles.data?.roles.map(role => (
        <SwitchRow
          key={`new-${role.id}`}
          label={role.name}
          value={newRoleIds.includes(role.id)}
          onChange={on => setNewRoleIds(current => on ? [...current, role.id] : current.filter(id => id !== role.id))}
        />
      ))}
      <Action label={createUser.isPending ? 'Creating…' : 'Create account'} onPress={create} disabled={createUser.isPending || !fullName.trim() || !email.trim() || temporaryPassword.length < 12 || !postcode.trim()} />
      <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 8 }}>Accounts are created by an Administrator. The temporary password is not sent by email. Staff can update their postcode in Profile.</Text>
    </Panel>
    {!!users.data && users.data.map(person => <Panel key={person.id} style={{ padding: 0, overflow: 'hidden' }}>
      <RowButton label={`${person.fullName}${person.active ? '' : ' · Inactive'}`} detail={person.email} onPress={() => { begin(person.id, person.roleIds); }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: 4, marginBottom: 8 }}>Assigned: {person.roleNames.length ? person.roleNames.join(', ') : 'No roles'}</Text>
        <Action label="View profile" secondary onPress={() => router.push(`/admin/profile/${person.id}`)} />
        {person.active ? (
          confirmStatus === person.id ? (
            <View>
              <Notice>Deactivating this account signs out its existing sessions.</Notice>
              <Action label={setUserActive.isPending ? 'Saving…' : 'Confirm deactivate'} onPress={() => { void changeActive(person.id, false); }} disabled={setUserActive.isPending} secondary />
              <Action label="Keep account active" onPress={() => setConfirmStatus(null)} secondary />
            </View>
          ) : (
            <Action label="Deactivate account" onPress={() => setConfirmStatus(person.id)} secondary />
          )
        ) : (
          <Action label={setUserActive.isPending ? 'Saving…' : 'Reactivate account'} onPress={() => { void changeActive(person.id, true); }} disabled={setUserActive.isPending} secondary />
        )}
        {selected === person.id && <View style={{ marginTop: 10 }}>
          <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 5 }}>ROLE ASSIGNMENTS</Text>
          {!roles.data?.roles.length && <Text style={{ color: c.mutedForeground }}>No roles are configured yet.</Text>}
          {roles.data?.roles.map(role => <SwitchRow key={role.id} label={role.name} value={chosen.includes(role.id)} onChange={on => setChosen(current => on ? [...current, role.id] : current.filter(id => id !== role.id))} />)}
          <Action label={setRoles.isPending ? 'Saving…' : 'Save roles'} onPress={save} disabled={setRoles.isPending} />
        </View>}
      </View>
    </Panel>)}
  </KeyboardAwareScrollViewCompat></Page>;
}
