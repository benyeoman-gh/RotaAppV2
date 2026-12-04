import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Redirect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/lib/auth';

const tabItems = [
  ['index', 'Home', 'home'],
  ['my-shifts', 'My Shifts', 'calendar'],
  ['rota', 'Rota', 'grid'],
  ['requests', 'Requests', 'corner-up-right'],
  ['insights', 'Insights', 'bar-chart-2'],
  ['profile', 'Profile', 'user'],
  ['admin', 'Admin', 'settings'],
] as const;

export default function TabLayout() {
  const colors = useColors();
  const { user, isAuthenticated, isLoading } = useAuth();
  const permissions = user?.permissions ?? [];
  const showRota = permissions.includes('view_rota') || permissions.includes('build_rota');
  const showAdmin = permissions.includes('manage_settings');
  const isWeb = Platform.OS === 'web';
  const isIOS = Platform.OS === 'ios';
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect href="/login" />;
  return <Tabs screenOptions={{
    headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.mutedForeground,
    tabBarStyle: { position: 'absolute', height: isWeb ? 84 : 62, paddingTop: 5, backgroundColor: isIOS ? 'transparent' : colors.card, borderTopColor: colors.border, borderTopWidth: isWeb ? 1 : StyleSheet.hairlineWidth },
    tabBarBackground: () => isIOS ? <BlurView intensity={85} tint="light" style={StyleSheet.absoluteFill} /> : isWeb ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card }]} /> : null,
    tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
  }}>
    {tabItems.map(([name, title, icon]) => {
      const visible = name !== 'rota' || showRota;
      const allowed = name !== 'admin' || showAdmin;
      return <Tabs.Screen key={name} name={name as string} options={{
        title, href: visible && allowed ? undefined : null,
        tabBarIcon: ({ color, size }) => <Feather name={icon as any} color={String(color)} size={size} />,
      }} />;
    })}
  </Tabs>;
}
