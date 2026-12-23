import { MOCK_EXAMINATIONS } from '@/mock/examinations';
import { MOCK_RESULTS } from '@/mock/results';
import { delay } from '@/services/mock/storage';

export const examinationMockService = {
  async getExamsByClass(classLabel: string) {
    await delay(150);
    return MOCK_EXAMINATIONS.filter((e) => e.classLabel === classLabel);
  },

  async getExamsByClasses(classLabels: string[]) {
    await delay(150);
    return MOCK_EXAMINATIONS.filter((e) => classLabels.includes(e.classLabel));
  },

  async getResultsByStudent(studentId: string) {
    await delay(150);
    return MOCK_RESULTS.filter((r) => r.studentId === studentId);
  },
};
