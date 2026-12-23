import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { MenuItem } from '@/types/menu';
import { DynamicIcon } from './DynamicIcon';

interface TabBarStateLike {
  index: number;
  routes: Array<{ key: string; name: string }>;
}

interface CustomBottomTabProps {
  state: TabBarStateLike;
  navigateToTab?: (routeKey: string) => void;
  navigation?: { navigate: (name: string) => void };
  tabMenus: MenuItem[];
}

export function CustomBottomTab({
  state,
  navigateToTab,
  navigation,
  tabMenus,
}: CustomBottomTabProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 8) },
      ]}
    >
      {state.routes.map((route, index) => {
        const menu = tabMenus.find((m) => m.tabRoute === route.name);
        if (!menu) return null;

        const isFocused = state.index === index;

        const onPress = () => {
          if (!isFocused) {
            if (navigateToTab) {
              navigateToTab(route.key);
            } else if (navigation) {
              navigation.navigate(route.name);
            }
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            style={styles.tab}
            activeOpacity={0.8}
          >
            <View style={[styles.pill, isFocused && styles.pillActive]}>
              <DynamicIcon
                name={menu.icon}
                size={19}
                color={isFocused ? BrandColors.white : BrandColors.textSecondary}
              />
              <Text
                style={[styles.label, isFocused && styles.labelActive]}
                numberOfLines={1}
              >
                {menu.name}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: BrandColors.card,
    borderTopWidth: 1,
    borderTopColor: BrandColors.border,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    ...Shadows.elevated,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.lg,
    gap: 2,
  },
  pillActive: {
    backgroundColor: BrandColors.primary,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: BrandColors.textSecondary,
  },
  labelActive: {
    fontWeight: '700',
    color: BrandColors.white,
  },
});
