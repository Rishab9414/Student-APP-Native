import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/useAuthStore';

export default function IndexRoute() {
  const session = useAuthStore((s) => s.session);

  if (session) {
    return <Redirect href="/(tabs)" />;
  }
  return <Redirect href="/splash" />;
}
