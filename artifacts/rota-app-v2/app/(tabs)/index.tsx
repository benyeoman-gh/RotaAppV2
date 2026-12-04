import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';
import { Heading, Page, Panel } from '@/components/Ui';

export default function HomeScreen() {
  const { user } = useAuth();
  const c = useColors();
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'there';
  return <Page>
    <ScrollView contentContainerStyle={{ paddingBottom: 105 }}>
      <View style={{ height: 4, backgroundColor: c.primary, marginBottom: 18 }} />
      <Heading eyebrow="Phyllis Court Club" title={`Hello, ${firstName}`} subtitle="Your staff account, ready when you are." />
      <Panel style={{ paddingVertical: 24 }}>
        <Text style={{ color: c.highlight, fontSize: 12, letterSpacing: 1.4, fontWeight: '700', marginBottom: 10 }}>UP NEXT</Text>
        <Text style={{ color: c.foreground, fontSize: 21, lineHeight: 28, fontWeight: '700' }}>Your next shift will appear here.</Text>
        <Text style={{ color: c.mutedForeground, fontSize: 15, lineHeight: 22, marginTop: 8 }}>Shift information will be available in a future phase.</Text>
      </Panel>
      <Panel style={{ backgroundColor: c.surfaceWarm, borderColor: c.surfaceWarm }}>
        <Text style={{ color: c.foreground, fontSize: 17, fontWeight: '700', marginBottom: 6 }}>A clear start to your shift</Text>
        <Text style={{ color: c.mutedForeground, fontSize: 15, lineHeight: 23 }}>Use Profile to keep your contact and emergency details current.</Text>
      </Panel>
    </ScrollView>
  </Page>;
}
