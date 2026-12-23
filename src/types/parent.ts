export interface ChildSummary {
  id: string;
  name: string;
  admissionNumber: string;
  className: string;
  section: string;
  classSection: string;
  rollNumber: number;
  attendancePercentage: number;
  feeStatus: 'Paid' | 'Pending' | 'Partial';
  pendingHomeworkCount: number;
  upcomingExamsCount: number;
  avatarUrl?: string;
}

export interface PTMAppointment {
  id: string;
  parentId: string;
  studentId: string;
  teacherId: string;
  teacherName: string;
  subject: string;
  date: string;
  timeSlot: string;
  purpose: string;
  status: 'scheduled' | 'completed' | 'cancelled';
}

export interface AuthorizedPickupPerson {
  id: string;
  studentId: string;
  name: string;
  relation: string;
  mobile: string;
  idProofType: string;
  idProofLast4: string;
}

export interface ParentTeacherMessage {
  id: string;
  parentId: string;
  parentName: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  senderRole: 'parent' | 'teacher';
  message: string;
  timestamp: string;
  read: boolean;
}
