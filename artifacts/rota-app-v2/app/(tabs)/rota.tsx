import React from 'react';
import { ScrollView } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
export default function RotaScreen() {
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading eyebrow="Club rota" title="Rota" subtitle="The rota workspace will live here." /><Notice>Rota planning is part of a later phase. This screen is intentionally read-only for now.</Notice></ScrollView></Page>;
}
