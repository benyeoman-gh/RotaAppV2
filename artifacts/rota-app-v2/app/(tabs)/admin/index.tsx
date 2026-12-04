import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Heading, Page, Panel, RowButton } from '@/components/Ui';
export default function AdminHome() {
  const router = useRouter();
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
    <Heading eyebrow="Club configuration" title="Admin" subtitle="The essentials that keep the club setup in order." />
    <Panel style={{ padding: 0, overflow: 'hidden' }}>
      <RowButton label="Users & Roles" detail="Manage staff access and view profiles" onPress={() => router.push('/admin/users')} />
      <RowButton label="Roles & Permissions" detail="Set what each role can access" onPress={() => router.push('/admin/roles')} />
      <RowButton label="Areas" detail="Maintain club work areas" onPress={() => router.push('/admin/areas')} />
      <RowButton label="Opening Hours" detail="Set weekday hours for each area" onPress={() => router.push('/admin/opening-hours')} />
      <RowButton label="Settings" detail="Configure rota foundations" onPress={() => router.push('/admin/settings')} />
    </Panel>
  </ScrollView></Page>;
}
