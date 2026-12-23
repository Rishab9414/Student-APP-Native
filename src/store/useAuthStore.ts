import { create } from 'zustand';
import { DATA_SOURCE } from '@/config/environment';
import { authService, erpApi, parentService } from '@/services';
import { hydrateMockMutations, sessionStorage } from '@/services/mock/storage';
import { AuthSession, LoginCredentials, UserRole } from '@/types/auth';
import { ChildSummary } from '@/types/parent';
import { AnyUserProfile } from '@/types/user';

async function loadParentChildren(userId: string): Promise<ChildSummary[]> {
  if (DATA_SOURCE === 'API') {
    try {
      const data = await erpApi.parent.getChildren();
      const rawChildren = Array.isArray(data?.children) ? data.children : [];
      return rawChildren.map((c: Record<string, unknown>) => ({
        id: String(c.student_id ?? c.id ?? ''),
        name: `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim() || 'Student',
        admissionNumber: String(c.admission_no ?? ''),
        className: String(c.class_name ?? ''),
        section: String(c.section_name ?? ''),
        classSection: `${c.class_name ?? ''}${c.section_name ? `-${c.section_name}` : ''}`,
        rollNumber: Number(c.roll_no ?? 0),
        attendancePercentage: 0,
        feeStatus: 'Paid',
        pendingHomeworkCount: 0,
        upcomingExamsCount: 0,
      }));
    } catch {
      return [];
    }
  }
  return parentService.getChildren(userId);
}

interface AuthState {
  isHydrated: boolean;
  hasOnboarded: boolean;
  isLoading: boolean;
  error: string | null;
  session: AuthSession | null;
  user: AnyUserProfile | null;
  role: UserRole | null;
  children: ChildSummary[];
  selectedChildId: string | null;

  hydrate: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  login: (credentials: LoginCredentials) => Promise<void>;
  loginAsDemo: (role: UserRole) => Promise<void>;
  switchDemoUser: (role: UserRole) => Promise<void>;
  switchChild: (childId: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isHydrated: false,
  hasOnboarded: false,
  isLoading: false,
  error: null,
  session: null,
  user: null,
  role: null,
  children: [],
  selectedChildId: null,

  hydrate: async () => {
    try {
      await hydrateMockMutations();
      const [onboarded, current, savedChildId] = await Promise.all([
        sessionStorage.getOnboarded(),
        authService.getCurrentUser(),
        sessionStorage.getSelectedChild(),
      ]);

      let children: ChildSummary[] = [];
      let selectedChildId: string | null = null;

      if (current?.user.role === 'parent') {
        children = await loadParentChildren(current.user.id);
        selectedChildId =
          children.find((c) => c.id === savedChildId)?.id ?? children[0]?.id ?? null;
      }

      set({
        isHydrated: true,
        hasOnboarded: onboarded,
        session: current?.session ?? null,
        user: current?.user ?? null,
        role: current?.user.role ?? null,
        children,
        selectedChildId,
      });
    } catch {
      set({ isHydrated: true });
    }
  },

  completeOnboarding: async () => {
    await sessionStorage.setOnboarded(true);
    set({ hasOnboarded: true });
  },

  login: async (credentials) => {
    set({ isLoading: true, error: null });
    try {
      const { session, user } = await authService.login(credentials);
      let children: ChildSummary[] = [];
      let selectedChildId: string | null = null;
      if (user.role === 'parent') {
        children = await loadParentChildren(user.id);
        selectedChildId = children[0]?.id ?? null;
        if (selectedChildId) await sessionStorage.saveSelectedChild(selectedChildId);
      }
      set({
        isLoading: false,
        session,
        user,
        role: user.role,
        children,
        selectedChildId,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
      throw err;
    }
  },

  loginAsDemo: async (role) => {
    set({ isLoading: true, error: null });
    try {
      const { session, user } = await authService.loginAsDemo(role);
      let children: ChildSummary[] = [];
      let selectedChildId: string | null = null;
      if (user.role === 'parent') {
        children = await loadParentChildren(user.id);
        selectedChildId = children[0]?.id ?? null;
        if (selectedChildId) await sessionStorage.saveSelectedChild(selectedChildId);
      }
      set({
        isLoading: false,
        session,
        user,
        role: user.role,
        children,
        selectedChildId,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Demo login failed',
      });
      throw err;
    }
  },

  switchDemoUser: async (role) => {
    await get().loginAsDemo(role);
  },

  switchChild: async (childId) => {
    await sessionStorage.saveSelectedChild(childId);
    set({ selectedChildId: childId });
  },

  logout: async () => {
    set({ isLoading: true });
    await authService.logout();
    set({
      isLoading: false,
      session: null,
      user: null,
      role: null,
      children: [],
      selectedChildId: null,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
