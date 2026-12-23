import { UserRole } from './auth';

export interface BaseUserProfile {
  id: string;
  role: UserRole;
  name: string;
  mobile: string;
  email: string;
  avatarUrl?: string;
  schoolName: string;
  academicYear: string;
}

export interface StudentProfile extends BaseUserProfile {
  role: 'student';
  admissionNumber: string;
  className: string;
  section: string;
  rollNumber: number;
  attendancePercentage: number;
  house?: string;
  bloodGroup?: string;
  dateOfBirth: string;
  fatherName: string;
  motherName: string;
  address: string;
}

export interface TeacherProfile extends BaseUserProfile {
  role: 'teacher';
  employeeId: string;
  department: string;
  designation: string;
  assignedClasses: string[];
  subjects: string[];
  joiningDate: string;
  qualification: string;
}

export interface ParentProfile extends BaseUserProfile {
  role: 'parent';
  occupation: string;
  address: string;
  childIds: string[];
}

export type AnyUserProfile = StudentProfile | TeacherProfile | ParentProfile;
