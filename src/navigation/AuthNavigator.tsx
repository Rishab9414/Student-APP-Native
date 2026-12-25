import { useEffect } from 'react';
import { router, useSegments } from 'expo-router';
import { useAuthStore } from '@/store/useAuthStore';
import { useAppStore } from '@/store/useAppStore';

export function useAuthNavigationGuard() {
  const segments = useSegments();
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasOnboarded = useAuthStore((s) => s.hasOnboarded);
  const session = useAuthStore((s) => s.session);
  const role = useAuthStore((s) => s.role);
  const loadRoleConfig = useAppStore((s) => s.loadRoleConfig);
  const clearRoleConfig = useAppStore((s) => s.clearRoleConfig);

  useEffect(() => {
    if (role) {
      loadRoleConfig(role);
    } else {
      clearRoleConfig();
    }
  }, [role, loadRoleConfig, clearRoleConfig]);

  useEffect(() => {
    if (!isHydrated) return;

    const first = segments[0];
    const inAuthGroup =
      first === 'splash' ||
      first === 'onboarding' ||
      first === 'login' ||
      first === 'forgot-password';

    if (!session) {
      if (!hasOnboarded && first !== 'onboarding' && first !== 'splash') {
        router.replace('/onboarding');
      } else if (hasOnboarded && !inAuthGroup) {
        router.replace('/login');
      }
    } else if (inAuthGroup || !first) {
      router.replace('/(tabs)');
    }
  }, [isHydrated, hasOnboarded, session, segments]);
}
