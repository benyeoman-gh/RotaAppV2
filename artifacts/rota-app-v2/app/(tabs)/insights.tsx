import React from 'react';
import { ScrollView } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
export default function InsightsScreen() {
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading title="Insights" /><Notice>Coming in a later phase.</Notice></ScrollView></Page>;
}
