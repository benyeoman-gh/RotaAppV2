import React from 'react';
import { Redirect } from 'expo-router';
import { Stack } from 'expo-router';
import { useAuth } from '@/lib/auth';
export default function AdminStack() {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user?.permissions.includes('manage_settings')) {
    return <Redirect href="/(tabs)" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
