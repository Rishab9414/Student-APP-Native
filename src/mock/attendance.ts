import { AttendanceRecord, AttendanceSummary } from '@/types/student';

export const MOCK_ATTENDANCE_SUMMARIES: AttendanceSummary[] = [
  {
    studentId: 'stu-aarav',
    month: 'December 2026',
    totalDays: 25,
    presentDays: 23,
    absentDays: 1,
    lateDays: 1,
    percentage: 92,
  },
  {
    studentId: 'stu-ananya',
    month: 'December 2026',
    totalDays: 25,
    presentDays: 24,
    absentDays: 1,
    lateDays: 0,
    percentage: 96,
  },
];

export const MOCK_ATTENDANCE_RECORDS: AttendanceRecord[] = [
  { id: 'att-1', studentId: 'stu-aarav', date: '2026-12-01', status: 'present' },
  { id: 'att-2', studentId: 'stu-aarav', date: '2026-12-02', status: 'present' },
  { id: 'att-3', studentId: 'stu-aarav', date: '2026-12-03', status: 'present' },
  { id: 'att-4', studentId: 'stu-aarav', date: '2026-12-04', status: 'absent', remarks: 'Medical leave' },
  { id: 'att-5', studentId: 'stu-aarav', date: '2026-12-05', status: 'present' },
  { id: 'att-6', studentId: 'stu-aarav', date: '2026-12-07', status: 'present' },
  { id: 'att-7', studentId: 'stu-aarav', date: '2026-12-08', status: 'late', remarks: 'Bus delayed by 10 mins' },
  { id: 'att-8', studentId: 'stu-aarav', date: '2026-12-09', status: 'present' },
  { id: 'att-9', studentId: 'stu-aarav', date: '2026-12-10', status: 'present' },
  { id: 'att-10', studentId: 'stu-aarav', date: '2026-12-11', status: 'present' },
  { id: 'att-11', studentId: 'stu-ananya', date: '2026-12-01', status: 'present' },
  { id: 'att-12', studentId: 'stu-ananya', date: '2026-12-02', status: 'present' },
  { id: 'att-13', studentId: 'stu-ananya', date: '2026-12-03', status: 'absent', remarks: 'Family function' },
  { id: 'att-14', studentId: 'stu-ananya', date: '2026-12-04', status: 'present' },
  { id: 'att-15', studentId: 'stu-ananya', date: '2026-12-05', status: 'present' },
];
