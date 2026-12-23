import { DemoAccountInfo } from '@/types/auth';

export interface MockUserCredential {
  id: string;
  role: 'student' | 'teacher' | 'parent';
  email: string;
  mobile: string;
  admissionNo?: string;
  password: string;
  profileId: string;
}

export const MOCK_CREDENTIALS: MockUserCredential[] = [
  {
    id: 'usr-student-1',
    role: 'student',
    email: 'aarav.sharma@demo.edu',
    mobile: '9876543210',
    admissionNo: 'ADM20240012',
    password: '123456',
    profileId: 'stu-aarav',
  },
  {
    id: 'usr-teacher-1',
    role: 'teacher',
    email: 'priya.sharma@demo.edu',
    mobile: '9876543211',
    password: '123456',
    profileId: 'tch-priya',
  },
  {
    id: 'usr-parent-1',
    role: 'parent',
    email: 'rajesh.sharma@demo.edu',
    mobile: '9876543212',
    password: '123456',
    profileId: 'par-rajesh',
  },
];

export const DEMO_ACCOUNTS: DemoAccountInfo[] = [
  {
    id: 'usr-student-1',
    role: 'student',
    label: 'Student',
    email: 'aarav.sharma@demo.edu',
    mobile: '9876543210',
    password: '123456',
    name: 'Aarav Sharma',
    subtitle: 'Class 8-A • ADM20240012',
  },
  {
    id: 'usr-teacher-1',
    role: 'teacher',
    label: 'Teacher',
    email: 'priya.sharma@demo.edu',
    mobile: '9876543211',
    password: '123456',
    name: 'Priya Sharma',
    subtitle: 'PGT Science • EMP1005',
  },
  {
    id: 'usr-parent-1',
    role: 'parent',
    label: 'Parent',
    email: 'rajesh.sharma@demo.edu',
    mobile: '9876543212',
    password: '123456',
    name: 'Rajesh Sharma',
    subtitle: '2 Children (8-A & 5-B)',
  },
];
