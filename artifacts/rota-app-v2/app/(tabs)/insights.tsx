import React from 'react';
import { ScrollView } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
export default function InsightsScreen() {
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading eyebrow="At a glance" title="Insights" subtitle="Useful rota summaries, when they are ready." /><Notice>Insights are not available in this phase.</Notice></ScrollView></Page>;
}
