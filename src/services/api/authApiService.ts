import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';
import { AuthService } from '@/services/interfaces';
import { sessionStorage } from '@/services/mock/storage';
import { AuthSession, DemoAccountInfo, ErpRoleCode, LoginCredentials, UserRole } from '@/types/auth';
import { AnyUserProfile } from '@/types/user';

interface ErpLoginResponseData {
  access_token: string;
  token_type: string;
  expires_at: string;
  session_jti: string;
  user: {
    id: number;
    email: string;
    full_name: string;
    preferred_language?: string;
  };
  active_membership: {
    membership_id: number;
    tenant_id: number;
    campus_id: number;
    role_code: ErpRoleCode;
    allowed_modules?: string[];
    school_enabled_modules?: string[];
    accessible_menus?: string[];
  };
}

function mapRoleCode(roleCode: ErpRoleCode): UserRole {
  if (roleCode === 'class_teacher' || roleCode === 'teacher') return 'teacher';
  if (roleCode === 'parent') return 'parent';
  return 'student';
}

function mapErpUserToProfile(data: ErpLoginResponseData): {
  session: AuthSession;
  user: AnyUserProfile;
} {
  const role = mapRoleCode(data.active_membership.role_code);
  const session: AuthSession = {
    token: data.access_token,
    sessionJti: data.session_jti,
    role,
    roleCode: data.active_membership.role_code,
    userId: String(data.user.id),
    tenantId: data.active_membership.tenant_id,
    campusId: data.active_membership.campus_id,
    allowedModules: data.active_membership.allowed_modules ?? [],
    schoolEnabledModules: data.active_membership.school_enabled_modules ?? [],
    accessibleMenus: data.active_membership.accessible_menus ?? [],
    expiresAt: data.expires_at,
  };

  const base = {
    id: String(data.user.id),
    name: data.user.full_name,
    mobile: '',
    email: data.user.email,
    schoolName: APP_CONFIG.schoolName,
    academicYear: APP_CONFIG.academicYear,
  };

  if (role === 'teacher') {
    return {
      session,
      user: {
        ...base,
        role: 'teacher',
        employeeId: `EMP${data.user.id}`,
        department: 'Faculty',
        designation:
          data.active_membership.role_code === 'class_teacher' ? 'Class Teacher' : 'Teacher',
        assignedClasses: [],
        subjects: [],
        joiningDate: '',
        qualification: '',
      },
    };
  }

  if (role === 'parent') {
    return {
      session,
      user: {
        ...base,
        role: 'parent',
        occupation: '',
        address: '',
        childIds: [],
      },
    };
  }

  return {
    session,
    user: {
      ...base,
      role: 'student',
      admissionNumber: '',
      className: '',
      section: '',
      rollNumber: 0,
      attendancePercentage: 0,
      dateOfBirth: '',
      fatherName: '',
      motherName: '',
      address: '',
    },
  };
}

export const authApiService: AuthService = {
  async login(credentials: LoginCredentials) {
    const payload = {
      email: credentials.email.trim(),
      password: credentials.password,
      tenant_id: credentials.tenant_id ?? null,
      mfa_code: credentials.mfa_code ?? null,
    };

    const res = await apiClient.post<ApiEnvelope<ErpLoginResponseData>>(
      ENDPOINTS.AUTH.LOGIN,
      payload
    );
    const mapped = mapErpUserToProfile(res.data.data);

    await tokenStore.setAuthTokens(mapped.session.token, mapped.session.campusId);
    await sessionStorage.saveSession(JSON.stringify(mapped.session));
    return mapped;
  },

  async loginAsDemo(_role: UserRole) {
    throw new Error('Demo login is disabled when DATA_SOURCE is API');
  },

  async logout() {
    try {
      await apiClient.post(ENDPOINTS.AUTH.LOGOUT);
    } finally {
      await tokenStore.clear();
      await sessionStorage.clearSession();
    }
  },

  async getCurrentUser() {
    const token = await tokenStore.getAccessToken();
    if (!token) return null;
    try {
      const res = await apiClient.get<ApiEnvelope<ErpLoginResponseData>>(ENDPOINTS.AUTH.ME);
      return mapErpUserToProfile(res.data.data);
    } catch {
      return null;
    }
  },

  async getDemoAccounts(): Promise<DemoAccountInfo[]> {
    return [];
  },
};
