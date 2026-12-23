import { StudentResult } from '@/types/common';

export const MOCK_RESULTS: StudentResult[] = [
  {
    id: 'res-1',
    studentId: 'stu-aarav',
    examTitle: 'Half-Yearly Examination',
    term: 'Term 1 (2026–27)',
    publishedDate: '2026-10-25',
    percentage: 91.4,
    overallGrade: 'A1',
    rank: 3,
    subjects: [
      { subject: 'Science', marksObtained: 94, maxMarks: 100, grade: 'A1', remarks: 'Excellent' },
      { subject: 'Mathematics', marksObtained: 92, maxMarks: 100, grade: 'A1', remarks: 'Very Good' },
      { subject: 'English', marksObtained: 88, maxMarks: 100, grade: 'A2', remarks: 'Good' },
      { subject: 'Social Science', marksObtained: 90, maxMarks: 100, grade: 'A1', remarks: 'Very Good' },
      { subject: 'Hindi', marksObtained: 93, maxMarks: 100, grade: 'A1', remarks: 'Excellent' },
    ],
  },
  {
    id: 'res-2',
    studentId: 'stu-ananya',
    examTitle: 'Half-Yearly Examination',
    term: 'Term 1 (2026–27)',
    publishedDate: '2026-10-25',
    percentage: 94.0,
    overallGrade: 'A1',
    rank: 1,
    subjects: [
      { subject: 'Mathematics', marksObtained: 96, maxMarks: 100, grade: 'A1', remarks: 'Outstanding' },
      { subject: 'EVS', marksObtained: 95, maxMarks: 100, grade: 'A1', remarks: 'Excellent' },
      { subject: 'English', marksObtained: 92, maxMarks: 100, grade: 'A1', remarks: 'Very Good' },
      { subject: 'Hindi', marksObtained: 93, maxMarks: 100, grade: 'A1', remarks: 'Excellent' },
    ],
  },
];
