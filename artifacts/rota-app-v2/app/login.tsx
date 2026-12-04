import React, { createElement, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/hooks/useColors';
import { Action, Field, Heading, Notice, Page } from '@/components/Ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

export default function LoginScreen() {
  const router = useRouter();
  const { login, isLoading } = useAuth();
  const c = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    if (!email.trim() || !password) { setError('Enter your email address and password to continue.'); return; }
    setError(''); setSubmitting(true);
    try { await login(email.trim(), password); router.replace('/'); }
    catch { setError('We could not sign you in. Check your details and try again.'); }
    finally { setSubmitting(false); }
  };
  const fields = <>
      <View style={{ height: 5, width: 56, backgroundColor: c.highlight, marginHorizontal: 22, marginBottom: 24, borderRadius: 3 }} />
      <Heading eyebrow="Phyllis Court Club · Staff" title="Welcome back" subtitle="Sign in with the account provided by your club administrator." />
      {!!error && <View style={{ marginBottom: 12 }}><Notice error>{error}</Notice></View>}
      <Field label="Email address" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="next" />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="Enter your password" secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => { void submit(); }} />
      <Action label={submitting || isLoading ? 'Signing in…' : 'Sign in'} onPress={submit} disabled={submitting || isLoading} />
      <Text style={{ color: c.mutedForeground, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 20 }}>Your account is created by a club administrator.</Text>
  </>;
  const form =
    Platform.OS === 'web'
      ? createElement(
          'form',
          {
            onSubmit: (event: any) => {
              event.preventDefault();
              void submit();
            },
            style: {
              flexGrow: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            },
          },
          fields,
        )
      : <View style={{ flexGrow: 1, justifyContent: 'center' }}>{fields}</View>;
  return <Page>
    <KeyboardAwareScrollViewCompat contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingTop: 24, paddingBottom: Platform.OS === 'web' ? 34 : 44 }}>
      {form}
    </KeyboardAwareScrollViewCompat>
  </Page>;
}
