import { TeacherProfile } from '@/types/user';
import { TeacherClassInfo } from '@/types/teacher';

export const MOCK_TEACHERS: TeacherProfile[] = [
  {
    id: 'tch-priya',
    role: 'teacher',
    name: 'Priya Sharma',
    mobile: '9876543211',
    email: 'priya.sharma@gyantutor.edu.in',
    schoolName: 'GyanTutor Public School',
    academicYear: '2026–27',
    employeeId: 'EMP1005',
    department: 'Science',
    designation: 'PGT Teacher',
    assignedClasses: ['8-A', '9-A', '10-B'],
    subjects: ['Science', 'Biology'],
    joiningDate: '2019-07-01',
    qualification: 'M.Sc. Biology, B.Ed.',
  },
];

export const MOCK_TEACHER_CLASSES: TeacherClassInfo[] = [
  {
    id: 'tc-8a',
    className: '8',
    section: 'A',
    classLabel: '8-A',
    subject: 'Science',
    studentCount: 40,
    roomNumber: 'Room 204',
    isClassTeacher: true,
  },
  {
    id: 'tc-9a',
    className: '9',
    section: 'A',
    classLabel: '9-A',
    subject: 'Science',
    studentCount: 42,
    roomNumber: 'Room 301',
    isClassTeacher: false,
  },
  {
    id: 'tc-10b',
    className: '10',
    section: 'B',
    classLabel: '10-B',
    subject: 'Biology',
    studentCount: 38,
    roomNumber: 'Bio Lab 1',
    isClassTeacher: false,
  },
];
