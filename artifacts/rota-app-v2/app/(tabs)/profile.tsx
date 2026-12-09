import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getGetMyProfileQueryKey, useGetMyProfile, useUpdateStaffProfile } from '@workspace/api-client-react';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';
import { Action, Busy, Field, Heading, Notice, Page, Panel } from '@/components/Ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const weekdays = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ProfileScreen() {
  const c = useColors();
  const router = useRouter();
  const client = useQueryClient();
  const { logout, user } = useAuth();
  const canEditContact = user?.permissions.includes('edit_own_contact_details') ?? false;
  const profile = useGetMyProfile();
  const update = useUpdateStaffProfile();
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (profile.data) {
      setPhone(profile.data.phone ?? '');
      setAddress(profile.data.address ?? '');
      setPostcode(profile.data.postcode ?? '');
      setEmergencyName(profile.data.emergencyContactName ?? '');
      setEmergencyPhone(profile.data.emergencyContactPhone ?? '');
    }
  }, [profile.data]);
  const save = async () => {
    if (!profile.data) return;
    setMessage('');
    try {
      const result = await update.mutateAsync({ userId: profile.data.userId, data: { phone: phone || null, address: address || null, postcode, emergencyContactName: emergencyName || null, emergencyContactPhone: emergencyPhone || null } });
      client.setQueryData(getGetMyProfileQueryKey(), result);
      await client.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      setMessage('Profile details saved.');
    } catch { setMessage('Your details could not be saved. Please try again.'); }
  };
  const signOut = async () => { await logout(); router.replace('/login'); };
  return <Page>
    <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 115 }}>
      <Heading eyebrow="Your account" title="Profile" subtitle="Keep your contact details up to date." />
      {profile.isLoading && <Busy />}
      {profile.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading profile" onAction={() => { void profile.refetch(); }}>Your profile could not be loaded.</Notice></View>}
      {!!message && <View style={{ marginBottom: 12 }}><Notice>{message}</Notice></View>}
      {!!profile.data && <>
        <Panel>
          <Text style={{ color: c.primary, fontWeight: '700', letterSpacing: 1, fontSize: 12, marginBottom: 14 }}>ACCOUNT DETAILS</Text>
          <Field label="Full name" value={profile.data.fullName} editable={false} />
          <Field label="Email address" value={profile.data.email} editable={false} />
        </Panel>
        <Panel>
          <Text style={{ color: c.primary, fontWeight: '700', letterSpacing: 1, fontSize: 12, marginBottom: 14 }}>CONTACT DETAILS</Text>
          <Field label="Phone" value={phone} onChangeText={setPhone} editable={canEditContact} keyboardType="phone-pad" placeholder="Add a phone number" />
          <Field label="Address" value={address} onChangeText={setAddress} editable={canEditContact} placeholder="Street and town" multiline />
          <Field label="Postcode" value={postcode} onChangeText={setPostcode} editable={canEditContact} placeholder="Postcode" />
          <Field label="Emergency contact name" value={emergencyName} onChangeText={setEmergencyName} editable={canEditContact} placeholder="Contact name" />
          <Field label="Emergency contact phone" value={emergencyPhone} onChangeText={setEmergencyPhone} editable={canEditContact} keyboardType="phone-pad" placeholder="Contact number" />
          {canEditContact ? <Action label={update.isPending ? 'Saving…' : 'Save contact details'} onPress={save} disabled={update.isPending} /> : <Notice>Your contact details are read-only for your current role.</Notice>}
        </Panel>
        <Panel>
          <Text style={{ color: c.primary, fontWeight: '700', letterSpacing: 1, fontSize: 12, marginBottom: 14 }}>EMPLOYMENT DETAILS · READ ONLY</Text>
          <Field label="Under 18" value={profile.data.under18 ? 'Yes' : 'No'} editable={false} />
          <Field label="Contract type" value={profile.data.contractType === 'contracted' ? 'Contracted' : 'Casual'} editable={false} />
          <Field label="Contracted hours per week" value={profile.data.contractedHoursPerWeek == null ? 'Not set' : String(profile.data.contractedHoursPerWeek)} editable={false} />
          <Field label="Overtime entitled" value={profile.data.overtimeEntitled ? 'Yes' : 'No'} editable={false} />
          <Field label="Home team" value={profile.data.homeAreaName ?? 'Not set'} editable={false} />
          <Field label="Approved areas" value={profile.data.approvedAreas.map(area => area.name).join(', ') || 'None set'} editable={false} />
          <Field label="Shift type" value={profile.data.shiftType === 'fixed' ? 'Fixed shifts' : profile.data.shiftType === 'short' ? 'Short shifts' : 'Standard'} editable={false} />
          {profile.data.roles.includes('Manager') && <Notice>Managers are not counted in coverage or hours checks.</Notice>}
        </Panel>
        {profile.data.shiftType !== 'standard' ? (
          <Panel>
            <Text style={{ color: c.primary, fontWeight: '700', letterSpacing: 1, fontSize: 12, marginBottom: 14 }}>SET SHIFTS · READ ONLY</Text>
            {profile.data.setShifts.length === 0 ? <Text style={{ color: c.mutedForeground }}>No set shifts have been added.</Text> : profile.data.setShifts.map(shift => (
              <Field
                key={shift.id}
                label={`${weekdays[shift.weekday]} · ${shift.areaName}`}
                value={`${shift.startTime}–${shift.endTime}`}
                editable={false}
              />
            ))}
          </Panel>
        ) : profile.data.contractType === 'contracted' && !profile.data.roles.includes('Manager') ? (
          <Panel>
            <Text style={{ color: c.primary, fontWeight: '700', letterSpacing: 1, fontSize: 12, marginBottom: 14 }}>USUAL PATTERN · READ ONLY</Text>
            {profile.data.usualPatterns.length === 0 ? <Text style={{ color: c.mutedForeground }}>No usual pattern has been added.</Text> : profile.data.usualPatterns.map(pattern => (
              <Field
                key={pattern.id}
                label={`${weekdays[pattern.weekday]} · ${pattern.areaName}`}
                value={`${pattern.startTime}–${pattern.endTime}`}
                editable={false}
              />
            ))}
          </Panel>
        ) : null}
      </>}
      <View style={{ marginHorizontal: 18 }}><Action label="Sign out" onPress={signOut} secondary /></View>
    </KeyboardAwareScrollViewCompat>
  </Page>;
}
