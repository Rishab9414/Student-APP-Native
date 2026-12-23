export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused' | 'holiday';

export interface ErpAttendanceRecord {
  id: number;
  tenant_id: number;
  student_id: number;
  class_id: number;
  section_id: number | null;
  subject_id: number | null;
  attendance_date: string;
  status: Exclude<AttendanceStatus, 'holiday'>;
  remarks: string;
  first_name: string;
  last_name: string;
  admission_no: string;
  class_name: string;
  section_name: string;
  subject_name: string | null;
}

export interface MarkAttendanceEntry {
  student_id: number;
  status: Exclude<AttendanceStatus, 'holiday'>;
  remarks?: string;
}

export interface MarkAttendancePayload {
  attendance_date: string;
  class_id: number;
  section_id?: number | null;
  subject_id?: number | null;
  academic_year_id?: number | null;
  entries: MarkAttendanceEntry[];
}

export interface MarkAttendanceResponse {
  marked_count: number;
  notifications_sent: number;
}

export interface AttendanceCorrectionItem {
  id: number;
  tenant_id?: number;
  attendance_id: number;
  student_id?: number;
  student_name?: string;
  first_name?: string;
  last_name?: string;
  admission_no?: string;
  attendance_date?: string;
  current_status?: string;
  requested_status: Exclude<AttendanceStatus, 'holiday'>;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_by_user_id?: number;
  reviewed_by_user_id?: number | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  created_at?: string;
}

export interface AttendanceRules {
  mode: string;
  late_cutoff_minutes: number;
  allow_teacher_edit_days: number;
  require_correction_approval: boolean;
  auto_notify_parent_on_absent: boolean;
  working_days: string[];
}

export interface AssignmentAudienceSection {
  class_id: number;
  section_id: number;
}

export interface AssignmentSubmissionItem {
  id: number;
  assignment_id?: number;
  student_id: number;
  student_name?: string;
  first_name?: string;
  last_name?: string;
  admission_no?: string;
  roll_no?: string | number | null;
  status?: string;
  submitted_at?: string;
  attachment_paths?: string[];
  attachments_json?: string[];
  file_paths?: string[];
  marks_obtained?: number | null;
  remarks?: string | null;
}

export interface ErpAssignmentItem {
  id: number;
  tenant_id?: number;
  academic_year_id?: number | null;
  teacher_employee_id: number;
  teacher_name?: string;
  subject_id?: number | null;
  subject_name?: string;
  assignment_tag: string;
  body: string;
  start_at: string;
  end_date?: string | null;
  student_upload_required?: boolean | number;
  upload_due_date?: string | null;
  max_marks?: number | null;
  my_submission?: AssignmentSubmissionItem | null;
  attachment_paths: string[];
  audience_sections: AssignmentAudienceSection[];
  status: 'published' | 'pending_otp' | 'draft' | string;
  created_at?: string;
  publish_requires_otp?: boolean;
  requires_otp_to_publish?: boolean;
}

export interface CreateAssignmentPayload {
  academic_year_id?: number | null;
  teacher_employee_id: number;
  subject_id?: number | null;
  assignment_tag: string;
  body: string;
  start_at: string;
  end_date?: string | null;
  student_upload_required?: boolean;
  upload_due_date?: string | null;
  max_marks?: number | null;
  audience_sections: AssignmentAudienceSection[];
  attachment_paths?: string[];
}

export interface AssignmentFormOptions {
  academic_years?: Array<{ id: number; name?: string; title?: string }>;
  teacher_employee_id?: number;
  teacher?: { id: number; employee_id?: number; full_name?: string };
  allocations?: Array<{
    class_id: number;
    class_name?: string;
    section_id: number;
    section_name?: string;
    subject_id?: number;
    subject_name?: string;
  }>;
  class_sections?: Array<{
    class_id: number;
    section_id: number;
    class_name?: string;
    section_name?: string;
    label?: string;
  }>;
  classes?: Array<{ id: number; name: string }>;
  sections?: Array<{ id: number; name: string; class_id?: number }>;
  subjects?: Array<{ id: number; name: string }>;
}

export interface AssignmentPublishPolicy {
  publish_requires_otp?: boolean;
  requires_otp_to_publish?: boolean;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  subject?: string;
  remarks?: string;
}

export interface AttendanceSummary {
  studentId: string;
  month: string;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  percentage: number;
}

export interface FeeComponent {
  id: string;
  title: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
}

export interface FeeOverview {
  studentId: string;
  academicYear: string;
  totalFee: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  status: 'Paid' | 'Pending' | 'Partial';
  components: FeeComponent[];
}

export interface PaymentHistoryItem {
  id: string;
  studentId: string;
  receiptNo: string;
  amount: number;
  paidOn: string;
  method: string;
  status: 'Success' | 'Failed';
  term: string;
}

export interface HomeworkItem {
  id: string;
  className: string;
  section: string;
  subject: string;
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
  teacherId: string;
  teacherName: string;
  status: 'pending' | 'submitted' | 'evaluated';
  attachmentName?: string;
  submittedAt?: string;
  marksObtained?: number;
  maxMarks?: number;
  feedback?: string;
}

export interface StudentIdCard {
  studentId: string;
  admissionNumber: string;
  name: string;
  classSection: string;
  rollNumber: number;
  bloodGroup: string;
  dateOfBirth: string;
  validUpto: string;
  emergencyContact: string;
  address: string;
  qrValue: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  issuedToStudentId?: string;
  issueDate?: string;
  dueDate?: string;
  status: 'issued' | 'available' | 'returned';
}
