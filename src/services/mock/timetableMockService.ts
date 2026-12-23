import { MOCK_TIMETABLE } from '@/mock/timetable';
import { delay } from '@/services/mock/storage';

export const timetableMockService = {
  async getByClass(classLabel: string) {
    await delay(150);
    return MOCK_TIMETABLE.filter((t) => t.classLabel === classLabel);
  },

  async getByTeacher(teacherId: string) {
    await delay(150);
    return MOCK_TIMETABLE.filter((t) => t.teacherId === teacherId);
  },
};
