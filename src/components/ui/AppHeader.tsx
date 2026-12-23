import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, Menu } from 'lucide-react-native';
import { BrandColors, Radius, Spacing } from '@/constants/theme';
import { APP_CONFIG } from '@/config/environment';

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  erpBrand?: boolean;
  avatarInitials?: string;
  showBack?: boolean;
  showMenu?: boolean;
  showNotifications?: boolean;
  unreadCount?: number;
  onBackPress?: () => void;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
  onAvatarPress?: () => void;
  rightElement?: React.ReactNode;
}

export function AppHeader({
  title = APP_CONFIG.appName,
  subtitle,
  erpBrand = false,
  avatarInitials,
  showBack = false,
  showMenu = false,
  showNotifications = true,
  unreadCount = 0,
  onBackPress,
  onMenuPress,
  onNotificationPress,
  onAvatarPress,
  rightElement,
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
      <View style={styles.left}>
        {showBack ? (
          <TouchableOpacity onPress={onBackPress} style={styles.iconBtn} hitSlop={8}>
            <ArrowLeft size={22} color={BrandColors.white} />
          </TouchableOpacity>
        ) : showMenu ? (
          <TouchableOpacity onPress={onMenuPress} style={styles.iconBtn} hitSlop={8}>
            <Menu size={22} color={BrandColors.white} />
          </TouchableOpacity>
        ) : null}

        {erpBrand ? (
          <View style={styles.erpCenter}>
            <View style={styles.logoPill}>
              <Image
                source={require('../../../assets/images/gyantutor-logo.png')}
                style={styles.logoImg}
                resizeMode="contain"
              />
            </View>
            {subtitle ? (
              <Text style={styles.erpSubtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.titleWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        )}
      </View>

      <View style={styles.right}>
        {rightElement}
        {showNotifications ? (
          <TouchableOpacity onPress={onNotificationPress} style={styles.iconBtn} hitSlop={8}>
            <Bell size={20} color={BrandColors.white} />
            {unreadCount > 0 ? <View style={styles.dotBadge} /> : null}
          </TouchableOpacity>
        ) : null}
        {avatarInitials ? (
          <TouchableOpacity onPress={onAvatarPress} style={styles.avatarBtn} hitSlop={8}>
            <Text style={styles.avatarText}>{avatarInitials}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: BrandColors.primary,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  titleWrap: {
    flex: 1,
  },
  erpCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  logoPill: {
    backgroundColor: BrandColors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  logoImg: {
    width: 120,
    height: 24,
  },
  erpSubtitle: {
    fontSize: 12,
    color: '#D6E4F7',
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#8FB5E3',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: BrandColors.white,
  },
  subtitle: {
    fontSize: 12,
    color: '#D6E4F7',
    marginTop: 1,
  },
  dotBadge: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: BrandColors.danger,
    borderWidth: 1.5,
    borderColor: BrandColors.primary,
  },
});
