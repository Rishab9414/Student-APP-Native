import { DEMO_ACCOUNTS, MOCK_CREDENTIALS } from '@/mock/users';
import { MOCK_PARENTS } from '@/mock/parents';
import { MOCK_STUDENTS } from '@/mock/students';
import { MOCK_TEACHERS } from '@/mock/teachers';
import { AuthService } from '@/services/interfaces';
import { delay, sessionStorage } from '@/services/mock/storage';
import { AuthSession, DemoAccountInfo, LoginCredentials, UserRole } from '@/types/auth';
import { AnyUserProfile } from '@/types/user';

function findProfileById(role: UserRole, profileId: string): AnyUserProfile | undefined {
  if (role === 'student') return MOCK_STUDENTS.find((s) => s.id === profileId);
  if (role === 'teacher') return MOCK_TEACHERS.find((t) => t.id === profileId);
  return MOCK_PARENTS.find((p) => p.id === profileId);
}

export const authMockService: AuthService = {
  async login(credentials: LoginCredentials) {
    await delay();
    const identifier = credentials.email.trim().toLowerCase();
    const matched = MOCK_CREDENTIALS.find(
      (c) =>
        (c.mobile === identifier ||
          c.email.toLowerCase() === identifier ||
          c.admissionNo?.toLowerCase() === identifier) &&
        c.password === credentials.password &&
        (!credentials.role || c.role === credentials.role)
    );

    if (!matched) {
      throw new Error('Invalid credentials. Please check your Email / Mobile and Password.');
    }

    const user = findProfileById(matched.role, matched.profileId);
    if (!user) {
      throw new Error('User profile not found in mock data.');
    }

    const session: AuthSession = {
      token: `mock-jwt-${matched.role}-${Date.now()}`,
      refreshToken: `mock-refresh-${matched.role}`,
      role: matched.role,
      roleCode: matched.role,
      userId: user.id,
      tenantId: 1,
      campusId: 1,
      allowedModules: ['attendance', 'homework', 'exams', 'fees'],
      schoolEnabledModules: ['attendance', 'homework', 'exams', 'fees'],
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };

    await sessionStorage.saveSession(JSON.stringify(session));
    return { session, user };
  },

  async loginAsDemo(role: UserRole) {
    await delay(200);
    const matched = MOCK_CREDENTIALS.find((c) => c.role === role);
    if (!matched) {
      throw new Error(`Demo account for ${role} not configured.`);
    }
    const user = findProfileById(matched.role, matched.profileId);
    if (!user) {
      throw new Error(`Demo profile for ${role} not found.`);
    }
    const session: AuthSession = {
      token: `mock-jwt-${matched.role}-${Date.now()}`,
      refreshToken: `mock-refresh-${matched.role}`,
      role: matched.role,
      roleCode: matched.role,
      userId: user.id,
      tenantId: 1,
      campusId: 1,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    await sessionStorage.saveSession(JSON.stringify(session));
    return { session, user };
  },

  async logout() {
    await delay(150);
    await sessionStorage.clearSession();
  },

  async getCurrentUser() {
    const raw = await sessionStorage.getSession();
    if (!raw) return null;
    try {
      const session = JSON.parse(raw) as AuthSession;
      const user = findProfileById(session.role, session.userId);
      if (!user) return null;
      return { session, user };
    } catch {
      return null;
    }
  },

  async getDemoAccounts(): Promise<DemoAccountInfo[]> {
    return DEMO_ACCOUNTS;
  },
};
