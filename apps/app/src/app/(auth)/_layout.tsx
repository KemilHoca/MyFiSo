import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/auth/auth-context';

/** Sign-in screens. Signed-in users are sent to the app, except for link-based flows. */
export default function AuthLayout() {
  const { state } = useAuth();
  if (state.status === 'signedIn') return <Redirect href="/home" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
