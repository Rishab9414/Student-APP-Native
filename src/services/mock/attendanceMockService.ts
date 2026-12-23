import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { AttendanceRecord, AttendanceStatus } from '@/types/student';

export const attendanceMockService = {
  async getSummary(studentId: string) {
    await delay(150);
    return (
      getMockState().attendanceSummaries.find((s) => s.studentId === studentId) ?? {
        studentId,
        month: 'December 2026',
        totalDays: 25,
        presentDays: 22,
        absentDays: 2,
        lateDays: 1,
        percentage: 88,
      }
    );
  },

  async getRecords(studentId: string) {
    await delay(150);
    return getMockState().attendanceRecords.filter((r) => r.studentId === studentId);
  },

  async markClassAttendance(
    entries: { studentId: string; date: string; status: AttendanceStatus }[]
  ) {
    await delay(200);
    const state = getMockState();
    for (const entry of entries) {
      const existing = state.attendanceRecords.find(
        (r) => r.studentId === entry.studentId && r.date === entry.date
      );
      if (existing) {
        existing.status = entry.status;
      } else {
        const record: AttendanceRecord = {
          id: `att-${Date.now()}-${entry.studentId}`,
          studentId: entry.studentId,
          date: entry.date,
          status: entry.status,
        };
        state.attendanceRecords.unshift(record);
      }
    }
    await persistMockMutations();
    return true;
  },
};
