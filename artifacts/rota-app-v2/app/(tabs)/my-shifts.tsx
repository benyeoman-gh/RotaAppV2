import React from 'react';
import { ScrollView, Text } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
import { useColors } from '@/hooks/useColors';
export default function MyShiftsScreen() {
  const c = useColors();
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading eyebrow="Your work" title="My Shifts" subtitle="A personal view of your upcoming rota." /><Notice>Shift details are not part of this phase. They will appear here when rota scheduling is introduced.</Notice><Text style={{ color: c.mutedForeground, fontSize: 14, marginHorizontal: 22, marginTop: 4 }}>For now, your profile and account details are available from the Profile tab.</Text></ScrollView></Page>;
}
