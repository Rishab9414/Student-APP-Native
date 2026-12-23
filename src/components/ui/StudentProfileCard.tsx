import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { ParentProfile, StudentProfile, TeacherProfile } from '@/types/user';

function AvatarCircle({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{initials}</Text>
    </View>
  );
}

export function StudentProfileCard({
  student,
  onPress,
}: {
  student: StudentProfile;
  onPress?: () => void;
}) {
  const firstName = student.name.split(' ')[0];
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      style={styles.card}
    >
      <AvatarCircle name={student.name} />
      <View style={styles.info}>
        <Text style={styles.greeting}>Hello, {firstName}!</Text>
        <Text style={styles.name}>{student.name}</Text>
        <Text style={styles.meta}>
          Class {student.className}-{student.section} • Roll No. {student.rollNumber}
        </Text>
      </View>
      {onPress ? <ChevronRight size={20} color={BrandColors.textSecondary} /> : null}
    </TouchableOpacity>
  );
}

export function TeacherProfileCard({
  teacher,
  onPress,
}: {
  teacher: TeacherProfile;
  onPress?: () => void;
}) {
  const firstName = teacher.name.split(' ')[0];
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      style={styles.card}
    >
      <AvatarCircle name={teacher.name} />
      <View style={styles.info}>
        <Text style={styles.greeting}>Good Morning, {firstName}!</Text>
        <Text style={styles.name}>{teacher.name}</Text>
        <Text style={styles.meta}>
          {teacher.designation} • {teacher.department} Dept ({teacher.employeeId})
        </Text>
      </View>
      {onPress ? <ChevronRight size={20} color={BrandColors.textSecondary} /> : null}
    </TouchableOpacity>
  );
}

export function ParentProfileCard({
  parent,
  onPress,
}: {
  parent: ParentProfile;
  onPress?: () => void;
}) {
  const firstName = parent.name.split(' ')[0];
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      style={styles.card}
    >
      <AvatarCircle name={parent.name} />
      <View style={styles.info}>
        <Text style={styles.greeting}>Hello, {firstName}!</Text>
        <Text style={styles.name}>{parent.name}</Text>
        <Text style={styles.meta}>
          Parent Portal • {parent.childIds.length} Enrolled Children
        </Text>
      </View>
      {onPress ? <ChevronRight size={20} color={BrandColors.textSecondary} /> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    ...Shadows.card,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: BrandColors.white,
    fontSize: 18,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  name: {
    ...Typography.h3,
  },
  meta: {
    ...Typography.caption,
  },
});
