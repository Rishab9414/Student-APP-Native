import { MOCK_PARENTS } from '@/mock/parents';
import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { ParentTeacherMessage, PTMAppointment } from '@/types/parent';

export const parentMockService = {
  async getChildren(parentId: string) {
    await delay(150);
    const parent = MOCK_PARENTS.find((p) => p.id === parentId);
    if (!parent) return [];
    return getMockState().children.filter((c) => parent.childIds.includes(c.id));
  },

  async getAuthorizedPickups(studentId: string) {
    await delay(150);
    return getMockState().authorizedPickups.filter((p) => p.studentId === studentId);
  },

  async getPTMAppointments(parentId: string, studentId?: string) {
    await delay(150);
    return getMockState().ptmAppointments.filter(
      (a) => a.parentId === parentId && (!studentId || a.studentId === studentId)
    );
  },

  async bookPTMAppointment(
    payload: Omit<PTMAppointment, 'id' | 'status'>
  ): Promise<PTMAppointment> {
    await delay(200);
    const item: PTMAppointment = {
      ...payload,
      id: `ptm-${Date.now()}`,
      status: 'scheduled',
    };
    getMockState().ptmAppointments.unshift(item);
    await persistMockMutations();
    return item;
  },

  async getMessages(parentId: string, studentId?: string) {
    await delay(150);
    return getMockState().parentMessages.filter(
      (m) => m.parentId === parentId && (!studentId || m.studentId === studentId)
    );
  },

  async sendMessage(
    payload: Omit<ParentTeacherMessage, 'id' | 'timestamp' | 'read'>
  ): Promise<ParentTeacherMessage> {
    await delay(150);
    const msg: ParentTeacherMessage = {
      ...payload,
      id: `msg-${Date.now()}`,
      timestamp: 'Just now',
      read: true,
    };
    getMockState().parentMessages.push(msg);
    await persistMockMutations();
    return msg;
  },
};
