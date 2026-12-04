import React from 'react';
import { ScrollView } from 'react-native';
import { Heading, Notice, Page } from '@/components/Ui';
export default function RotaScreen() {
  return <Page><ScrollView contentContainerStyle={{ paddingBottom: 100 }}><Heading title="Rota" /><Notice>Coming in a later phase.</Notice></ScrollView></Page>;
}
