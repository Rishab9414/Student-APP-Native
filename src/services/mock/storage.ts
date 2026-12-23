import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_CONFIG } from '@/config/environment';
import { MOCK_ATTENDANCE_RECORDS, MOCK_ATTENDANCE_SUMMARIES } from '@/mock/attendance';
import { MOCK_CHILDREN } from '@/mock/children';
import { MOCK_FEE_OVERVIEWS, MOCK_PAYMENT_HISTORY } from '@/mock/fees';
import { MOCK_HOMEWORK, MOCK_HOMEWORK_SUBMISSIONS } from '@/mock/homework';
import { MOCK_LEAVE_REQUESTS } from '@/mock/leave';
import { MOCK_NOTIFICATIONS } from '@/mock/notifications';
import { MOCK_AUTHORIZED_PICKUPS, MOCK_PARENT_MESSAGES, MOCK_PTM_APPOINTMENTS } from '@/mock/parents';

const STORAGE_KEYS = {
  SESSION: '@gyantutor/session',
  ONBOARDED: '@gyantutor/onboarded',
  SELECTED_CHILD: '@gyantutor/selected_child',
  MUTATIONS: '@gyantutor/demo_mutations',
} as const;

export const delay = (ms: number = APP_CONFIG.mockDelayMs) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const clone = <T>(data: T): T => JSON.parse(JSON.stringify(data));

export interface MockStoreState {
  attendanceRecords: typeof MOCK_ATTENDANCE_RECORDS;
  attendanceSummaries: typeof MOCK_ATTENDANCE_SUMMARIES;
  feeOverviews: typeof MOCK_FEE_OVERVIEWS;
  paymentHistory: typeof MOCK_PAYMENT_HISTORY;
  homework: typeof MOCK_HOMEWORK;
  homeworkSubmissions: typeof MOCK_HOMEWORK_SUBMISSIONS;
  leaveRequests: typeof MOCK_LEAVE_REQUESTS;
  notifications: typeof MOCK_NOTIFICATIONS;
  ptmAppointments: typeof MOCK_PTM_APPOINTMENTS;
  parentMessages: typeof MOCK_PARENT_MESSAGES;
  authorizedPickups: typeof MOCK_AUTHORIZED_PICKUPS;
  children: typeof MOCK_CHILDREN;
}

const createInitialState = (): MockStoreState => ({
  attendanceRecords: clone(MOCK_ATTENDANCE_RECORDS),
  attendanceSummaries: clone(MOCK_ATTENDANCE_SUMMARIES),
  feeOverviews: clone(MOCK_FEE_OVERVIEWS),
  paymentHistory: clone(MOCK_PAYMENT_HISTORY),
  homework: clone(MOCK_HOMEWORK),
  homeworkSubmissions: clone(MOCK_HOMEWORK_SUBMISSIONS),
  leaveRequests: clone(MOCK_LEAVE_REQUESTS),
  notifications: clone(MOCK_NOTIFICATIONS),
  ptmAppointments: clone(MOCK_PTM_APPOINTMENTS),
  parentMessages: clone(MOCK_PARENT_MESSAGES),
  authorizedPickups: clone(MOCK_AUTHORIZED_PICKUPS),
  children: clone(MOCK_CHILDREN),
});

let state: MockStoreState = createInitialState();

export const getMockState = (): MockStoreState => state;

export const persistMockMutations = async (): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.MUTATIONS, JSON.stringify(state));
  } catch {
    // Ignore storage write errors in demo mode
  }
};

export const hydrateMockMutations = async (): Promise<void> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.MUTATIONS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockStoreState>;
      state = { ...createInitialState(), ...parsed };
    }
  } catch {
    state = createInitialState();
  }
};

export const resetDemoData = async (): Promise<void> => {
  state = createInitialState();
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.MUTATIONS);
  } catch {
    // Ignore
  }
};

export const sessionStorage = {
  KEYS: STORAGE_KEYS,
  async saveSession(sessionJson: string) {
    await AsyncStorage.setItem(STORAGE_KEYS.SESSION, sessionJson);
  },
  async getSession() {
    return AsyncStorage.getItem(STORAGE_KEYS.SESSION);
  },
  async clearSession() {
    await AsyncStorage.removeItem(STORAGE_KEYS.SESSION);
  },
  async setOnboarded(value: boolean) {
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDED, value ? 'true' : 'false');
  },
  async getOnboarded() {
    const val = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDED);
    return val === 'true';
  },
  async saveSelectedChild(childId: string) {
    await AsyncStorage.setItem(STORAGE_KEYS.SELECTED_CHILD, childId);
  },
  async getSelectedChild() {
    return AsyncStorage.getItem(STORAGE_KEYS.SELECTED_CHILD);
  },
};
