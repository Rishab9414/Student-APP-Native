import { MOCK_PARENTS } from '@/mock/parents';
import { MOCK_STUDENTS } from '@/mock/students';
import { MOCK_TEACHERS } from '@/mock/teachers';
import { delay } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';
import { AnyUserProfile } from '@/types/user';

export const userMockService = {
  async getProfile(role: UserRole, userId: string): Promise<AnyUserProfile | null> {
    await delay(150);
    if (role === 'student') return MOCK_STUDENTS.find((s) => s.id === userId) ?? null;
    if (role === 'teacher') return MOCK_TEACHERS.find((t) => t.id === userId) ?? null;
    return MOCK_PARENTS.find((p) => p.id === userId) ?? null;
  },
};
