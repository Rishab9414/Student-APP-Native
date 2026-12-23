import { MOCK_CLASS_STUDENTS } from '@/mock/students';
import { MOCK_TEACHER_CLASSES } from '@/mock/teachers';
import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { LeaveRequestItem } from '@/types/teacher';

export const teacherMockService = {
  async getAssignedClasses() {
    await delay(150);
    return MOCK_TEACHER_CLASSES;
  },

  async getStudentsByClass(classLabel: string) {
    await delay(150);
    const [className, section] = classLabel.split('-');
    return MOCK_CLASS_STUDENTS.filter(
      (s) => s.className === className && s.section === section
    );
  },

  async getAllAssignedStudents() {
    await delay(150);
    return MOCK_CLASS_STUDENTS;
  },

  async getLeaveRequests(teacherId: string) {
    await delay(150);
    return getMockState().leaveRequests.filter((l) => l.applicantId === teacherId);
  },

  async submitLeaveRequest(payload: Omit<LeaveRequestItem, 'id' | 'status' | 'appliedOn'>) {
    await delay(200);
    const item: LeaveRequestItem = {
      ...payload,
      id: `lv-${Date.now()}`,
      status: 'pending',
      appliedOn: new Date().toISOString().split('T')[0],
    };
    getMockState().leaveRequests.unshift(item);
    await persistMockMutations();
    return item;
  },
};
