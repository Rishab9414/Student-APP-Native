export interface TeacherClassInfo {
  id: string;
  className: string;
  section: string;
  classLabel: string;
  subject: string;
  studentCount: number;
  roomNumber: string;
  isClassTeacher: boolean;
}

export interface ClassStudentSummary {
  id: string;
  name: string;
  admissionNumber: string;
  className: string;
  section: string;
  rollNumber: number;
  attendancePercentage: number;
  parentName: string;
  parentMobile: string;
}

export interface HomeworkSubmissionRecord {
  id: string;
  homeworkId: string;
  studentId: string;
  studentName: string;
  rollNumber: number;
  submittedAt: string;
  attachmentName: string;
  status: 'submitted' | 'evaluated';
  marksObtained?: number;
  maxMarks: number;
  feedback?: string;
}

export interface MarksEntryRecord {
  id: string;
  examId: string;
  classLabel: string;
  subject: string;
  studentId: string;
  studentName: string;
  rollNumber: number;
  marksObtained: number;
  maxMarks: number;
  grade: string;
}

export interface LeaveRequestItem {
  id: string;
  applicantId: string;
  applicantRole: 'student' | 'teacher' | 'parent';
  applicantName: string;
  studentId?: string;
  fromDate: string;
  toDate: string;
  reason: string;
  leaveType: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedOn: string;
  reviewedBy?: string;
}
