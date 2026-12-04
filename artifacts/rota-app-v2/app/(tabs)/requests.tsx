import React from 'react';
import { ScrollView } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
export default function RequestsScreen() {
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading eyebrow="Staff tools" title="Requests" subtitle="A place for rota-related requests." /><Notice>Requests are planned for a later phase. Nothing needs your attention here yet.</Notice></ScrollView></Page>;
}
