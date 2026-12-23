import { MOCK_ID_CARDS } from '@/mock/idCards';
import { MOCK_LIBRARY_BOOKS } from '@/mock/library';
import { MOCK_DOWNLOADS } from '@/mock/profile';
import { MOCK_STUDENTS } from '@/mock/students';
import { MOCK_TRANSPORT } from '@/mock/transport';
import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { UserRole } from '@/types/auth';
import { LeaveRequestItem } from '@/types/teacher';

export const studentMockService = {
  async getStudentById(studentId: string) {
    await delay(150);
    return MOCK_STUDENTS.find((s) => s.id === studentId) ?? null;
  },

  async getIdCard(studentId: string) {
    await delay(150);
    return MOCK_ID_CARDS.find((c) => c.studentId === studentId) ?? null;
  },

  async getTransport(studentId: string) {
    await delay(150);
    return MOCK_TRANSPORT.find((t) => t.studentId === studentId) ?? null;
  },

  async getLibraryBooks(studentId: string) {
    await delay(150);
    return MOCK_LIBRARY_BOOKS.filter(
      (b) => b.issuedToStudentId === studentId || b.status === 'available'
    );
  },

  async getDownloads(role: UserRole) {
    await delay(150);
    return MOCK_DOWNLOADS.filter((d) => d.targetRoles.includes(role));
  },

  async getLeaveRequests(studentId: string) {
    await delay(150);
    return getMockState().leaveRequests.filter(
      (l) => l.studentId === studentId || l.applicantId === studentId
    );
  },

  async submitLeaveRequest(payload: Omit<LeaveRequestItem, 'id' | 'status' | 'appliedOn'>) {
    await delay(200);
    const newLeave: LeaveRequestItem = {
      ...payload,
      id: `lv-${Date.now()}`,
      status: 'pending',
      appliedOn: new Date().toISOString().split('T')[0],
    };
    getMockState().leaveRequests.unshift(newLeave);
    await persistMockMutations();
    return newLeave;
  },
};
