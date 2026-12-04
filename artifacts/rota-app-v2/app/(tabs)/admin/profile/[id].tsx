import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useGetStaffProfile } from '@workspace/api-client-react';
import { Busy, Field, Heading, Notice, Page, Panel } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';
export default function StaffProfileDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useGetStaffProfile(id || '');
  const c = useColors();
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
    <Heading eyebrow="Staff record" title={query.data?.fullName ?? 'Profile detail'} subtitle="Read-only employment and contact information." />
    {query.isLoading && <Busy />}
    {query.isError && <View style={{ marginHorizontal: 18 }}><Notice error actionLabel="Retry loading staff profile" onAction={() => { void query.refetch(); }}>Profile information could not be loaded.</Notice></View>}
    {query.data && <Panel>
      <Field label="Full name" value={query.data.fullName} editable={false} />
      <Field label="Email address" value={query.data.email} editable={false} />
      <Field label="Phone" value={query.data.phone ?? 'Not provided'} editable={false} />
      <Field label="Address" value={query.data.address ?? 'Not provided'} editable={false} />
      <Field label="Postcode" value={query.data.postcode} editable={false} />
      <Field label="Emergency contact name" value={query.data.emergencyContactName ?? 'Not provided'} editable={false} />
      <Field label="Emergency contact phone" value={query.data.emergencyContactPhone ?? 'Not provided'} editable={false} />
      <Text style={{ color: c.primary, fontWeight: '700', marginBottom: 12, marginTop: 4 }}>EMPLOYMENT</Text>
      <Field label="Under 18" value={query.data.under18 ? 'Yes' : 'No'} editable={false} />
      <Field label="Contract type" value={query.data.contractType} editable={false} />
      <Field label="Contracted hours per week" value={query.data.contractedHoursPerWeek == null ? 'Not set' : String(query.data.contractedHoursPerWeek)} editable={false} />
      <Field label="Overtime entitled" value={query.data.overtimeEntitled ? 'Yes' : 'No'} editable={false} />
    </Panel>}
  </ScrollView></Page>;
}
