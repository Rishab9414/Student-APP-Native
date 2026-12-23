import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { HomeworkItem } from '@/types/student';

export const homeworkMockService = {
  async getHomeworkByClass(className: string, section: string) {
    await delay(150);
    return getMockState().homework.filter(
      (h) => h.className === className && h.section === section
    );
  },

  async getHomeworkByTeacher(teacherId: string) {
    await delay(150);
    return getMockState().homework.filter((h) => h.teacherId === teacherId);
  },

  async getHomeworkById(id: string) {
    await delay(100);
    return getMockState().homework.find((h) => h.id === id) ?? null;
  },

  async submitHomework(homeworkId: string, attachmentName: string) {
    await delay(250);
    const item = getMockState().homework.find((h) => h.id === homeworkId);
    if (!item) throw new Error('Homework not found');
    item.status = 'submitted';
    item.attachmentName = attachmentName;
    item.submittedAt = new Date().toISOString().split('T')[0];
    await persistMockMutations();
    return item;
  },

  async createHomework(payload: Omit<HomeworkItem, 'id' | 'status' | 'assignedDate'>) {
    await delay(200);
    const newItem: HomeworkItem = {
      ...payload,
      id: `hw-${Date.now()}`,
      assignedDate: new Date().toISOString().split('T')[0],
      status: 'pending',
    };
    getMockState().homework.unshift(newItem);
    await persistMockMutations();
    return newItem;
  },

  async updateHomework(id: string, updates: Partial<HomeworkItem>) {
    await delay(200);
    const item = getMockState().homework.find((h) => h.id === id);
    if (!item) throw new Error('Homework not found');
    Object.assign(item, updates);
    await persistMockMutations();
    return item;
  },

  async getSubmissions(homeworkId: string) {
    await delay(150);
    return getMockState().homeworkSubmissions.filter((s) => s.homeworkId === homeworkId);
  },

  async evaluateSubmission(submissionId: string, marksObtained: number, feedback: string) {
    await delay(200);
    const sub = getMockState().homeworkSubmissions.find((s) => s.id === submissionId);
    if (!sub) throw new Error('Submission not found');
    sub.status = 'evaluated';
    sub.marksObtained = marksObtained;
    sub.feedback = feedback;
    await persistMockMutations();
    return sub;
  },
};
