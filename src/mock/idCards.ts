import { StudentIdCard } from '@/types/student';

export const MOCK_ID_CARDS: StudentIdCard[] = [
  {
    studentId: 'stu-aarav',
    admissionNumber: 'ADM20240012',
    name: 'Aarav Sharma',
    classSection: 'Class 8 - A',
    rollNumber: 12,
    bloodGroup: 'B+',
    dateOfBirth: '14 May 2013',
    validUpto: '31 Mar 2027',
    emergencyContact: '+91 98765 43212',
    address: '42, Shanti Niketan, Sector 14, Gurugram',
    qrValue: 'GYANTUTOR:ADM20240012:8A',
  },
  {
    studentId: 'stu-ananya',
    admissionNumber: 'ADM20250045',
    name: 'Ananya Sharma',
    classSection: 'Class 5 - B',
    rollNumber: 7,
    bloodGroup: 'O+',
    dateOfBirth: '22 Sep 2016',
    validUpto: '31 Mar 2027',
    emergencyContact: '+91 98765 43212',
    address: '42, Shanti Niketan, Sector 14, Gurugram',
    qrValue: 'GYANTUTOR:ADM20250045:5B',
  },
];
