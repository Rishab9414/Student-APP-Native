import React from 'react';
import { Tabs } from 'expo-router';
import { CustomBottomTab } from '@/components/ui/CustomBottomTab';
import { useAppStore } from '@/store/useAppStore';

export function DynamicTabNavigator() {
  const bottomTabs = useAppStore((s) => s.bottomTabs);

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomBottomTab {...props} tabMenus={bottomTabs} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance' }} />
      <Tabs.Screen name="fees" options={{ title: 'Fees' }} />
      <Tabs.Screen name="homework" options={{ title: 'Assignments' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
