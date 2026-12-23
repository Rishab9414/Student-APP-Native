import { ParentProfile } from '@/types/user';
import { AuthorizedPickupPerson, ParentTeacherMessage, PTMAppointment } from '@/types/parent';

export const MOCK_PARENTS: ParentProfile[] = [
  {
    id: 'par-rajesh',
    role: 'parent',
    name: 'Rajesh Sharma',
    mobile: '9876543212',
    email: 'rajesh.sharma@example.com',
    schoolName: 'GyanTutor Public School',
    academicYear: '2026–27',
    occupation: 'Senior Software Architect',
    address: '42, Shanti Niketan, Sector 14, Gurugram, Haryana',
    childIds: ['stu-aarav', 'stu-ananya'],
  },
];

export const MOCK_PTM_APPOINTMENTS: PTMAppointment[] = [
  {
    id: 'ptm-1',
    parentId: 'par-rajesh',
    studentId: 'stu-aarav',
    teacherId: 'tch-priya',
    teacherName: 'Priya Sharma',
    subject: 'Science',
    date: '2026-12-19',
    timeSlot: '10:30 AM - 10:45 AM',
    purpose: 'Mid-term Science project discussion',
    status: 'scheduled',
  },
];

export const MOCK_AUTHORIZED_PICKUPS: AuthorizedPickupPerson[] = [
  {
    id: 'pick-1',
    studentId: 'stu-aarav',
    name: 'Rajesh Sharma',
    relation: 'Father',
    mobile: '9876543212',
    idProofType: 'Aadhaar Card',
    idProofLast4: '4821',
  },
  {
    id: 'pick-2',
    studentId: 'stu-aarav',
    name: 'Meera Sharma',
    relation: 'Mother',
    mobile: '9876543299',
    idProofType: 'Aadhaar Card',
    idProofLast4: '9104',
  },
  {
    id: 'pick-3',
    studentId: 'stu-ananya',
    name: 'Rajesh Sharma',
    relation: 'Father',
    mobile: '9876543212',
    idProofType: 'Aadhaar Card',
    idProofLast4: '4821',
  },
];

export const MOCK_PARENT_MESSAGES: ParentTeacherMessage[] = [
  {
    id: 'msg-1',
    parentId: 'par-rajesh',
    parentName: 'Rajesh Sharma',
    teacherId: 'tch-priya',
    teacherName: 'Priya Sharma',
    studentId: 'stu-aarav',
    senderRole: 'teacher',
    message: 'Aarav performed very well in the Science lab activity today!',
    timestamp: '2026-12-11 03:45 PM',
    read: false,
  },
  {
    id: 'msg-2',
    parentId: 'par-rajesh',
    parentName: 'Rajesh Sharma',
    teacherId: 'tch-priya',
    teacherName: 'Priya Sharma',
    studentId: 'stu-aarav',
    senderRole: 'parent',
    message: 'Thank you ma’am! Could you share the syllabus for next week’s quiz?',
    timestamp: '2026-12-11 06:10 PM',
    read: true,
  },
];
