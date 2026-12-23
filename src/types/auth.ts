export type UserRole = 'student' | 'teacher' | 'parent';

export type ErpRoleCode = 'student' | 'parent' | 'teacher' | 'class_teacher';

export interface LoginCredentials {
  /** Email, admission number, parent username, or mobile number (3-255 chars) */
  email: string;
  password: string;
  tenant_id?: number | null;
  mfa_code?: string | null;
  role?: UserRole;
}

export interface AuthSession {
  token: string;
  refreshToken?: string;
  sessionJti?: string;
  role: UserRole;
  roleCode?: ErpRoleCode;
  userId: string;
  tenantId?: number;
  campusId?: number;
  allowedModules?: string[];
  schoolEnabledModules?: string[];
  accessibleMenus?: string[];
  expiresAt: string;
}

export interface DemoAccountInfo {
  id: string;
  role: UserRole;
  label: string;
  email: string;
  mobile: string;
  password: string;
  name: string;
  subtitle: string;
}
