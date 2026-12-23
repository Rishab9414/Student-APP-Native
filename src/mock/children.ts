import { ChildSummary } from '@/types/parent';

export const MOCK_CHILDREN: ChildSummary[] = [
  {
    id: 'stu-aarav',
    name: 'Aarav Sharma',
    admissionNumber: 'ADM20240012',
    className: '8',
    section: 'A',
    classSection: 'Class 8-A',
    rollNumber: 12,
    attendancePercentage: 92,
    feeStatus: 'Paid',
    pendingHomeworkCount: 3,
    upcomingExamsCount: 2,
  },
  {
    id: 'stu-ananya',
    name: 'Ananya Sharma',
    admissionNumber: 'ADM20250045',
    className: '5',
    section: 'B',
    classSection: 'Class 5-B',
    rollNumber: 7,
    attendancePercentage: 96,
    feeStatus: 'Pending',
    pendingHomeworkCount: 2,
    upcomingExamsCount: 1,
  },
];
