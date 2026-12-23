import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CustomBottomTab } from '@/components/ui/CustomBottomTab';
import { renderRegisteredScreen } from '@/navigation/ScreenRegistry';
import { useAppStore } from '@/store/useAppStore';

const TAB_ROUTES = [
  { key: 'index', name: 'index' },
  { key: 'attendance', name: 'attendance' },
  { key: 'fees', name: 'fees' },
  { key: 'homework', name: 'homework' },
  { key: 'more', name: 'more' },
];

export default function DynamicScreenRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const bottomTabs = useAppStore((s) => s.bottomTabs);

  const handleNavigateToTab = (routeKey: string) => {
    const target = routeKey === 'index' ? '/(tabs)' : `/(tabs)/${routeKey}`;
    router.replace(target as never);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{renderRegisteredScreen(key ?? '')}</View>
      {bottomTabs.length > 0 && (
        <CustomBottomTab
          state={{ index: -1, routes: TAB_ROUTES }}
          navigateToTab={handleNavigateToTab}
          tabMenus={bottomTabs}
        />
      )}
    </View>
  );
}
