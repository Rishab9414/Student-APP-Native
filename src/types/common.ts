import { UserRole } from './auth';

export type DayOfWeekCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface ErpTimetableSlot {
  id: number;
  tenant_id?: number;
  timetable_id?: number | null;
  academic_year_id?: number;
  class_id: number;
  section_id: number | null;
  day_of_week: DayOfWeekCode;
  period_no: number;
  start_time: string;
  end_time: string;
  subject_id?: number | null;
  teacher_user_id?: number | null;
  room_no?: string | null;
  class_name?: string;
  section_name?: string;
  subject_name?: string;
  teacher_name?: string;
}

export interface TimetableSubstitutionItem {
  id: number;
  substitution_date: string;
  period_no?: number;
  start_time?: string;
  end_time?: string;
  class_name?: string;
  section_name?: string;
  subject_name?: string;
  original_teacher_name?: string;
  substitute_teacher_name?: string;
  room_no?: string;
  remarks?: string;
}

export interface ErpAnnouncementItem {
  id: number;
  tenant_id?: number;
  academic_year_id?: number | null;
  title: string;
  body: string;
  audience_type?: 'all' | 'class' | 'section' | 'parents' | 'staff' | 'emergency' | string;
  start_date?: string | null;
  end_date?: string | null;
  need_acknowledgement?: boolean;
  require_consent?: boolean;
  audience_sections?: Array<{ class_id: number; section_id: number }>;
  attachment_paths: string[];
  status?: 'sent' | 'published' | 'pending_otp' | 'draft' | string;
  created_at?: string;
  publish_requires_otp?: boolean;
  requires_otp_to_publish?: boolean;
}

export interface CreateAnnouncementPayload {
  title: string;
  body: string;
  audience_type?: 'all' | 'class' | 'section' | 'parents' | 'staff' | 'emergency';
  academic_year_id?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  need_acknowledgement?: boolean;
  require_consent?: boolean;
  audience_sections?: Array<{ class_id: number; section_id: number }>;
  attachment_paths?: string[];
}

export interface ErpHolidayItem {
  id: number;
  title?: string;
  name?: string;
  holiday_name?: string;
  holiday_date?: string;
  start_date?: string;
  end_date?: string;
  date?: string;
  holiday_type?: string;
  category?: string;
  audience?: string;
  description?: string | null;
  is_active?: boolean;
}

export interface ErpNotificationItem {
  key: string;
  source: string;
  title: string;
  body: string;
  route?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ErpNotificationsResponse {
  unread_count: number;
  items: ErpNotificationItem[];
}

export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  period: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  classLabel: string;
  room: string;
}

export interface ExaminationItem {
  id: string;
  title: string;
  classLabel: string;
  subject: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
  maxMarks: number;
  syllabus: string;
}

export interface SubjectResult {
  subject: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  remarks: string;
}

export interface StudentResult {
  id: string;
  studentId: string;
  examTitle: string;
  term: string;
  publishedDate: string;
  percentage: number;
  overallGrade: string;
  rank: number;
  subjects: SubjectResult[];
}

export interface NoticeItem {
  id: string;
  title: string;
  category: 'Academic' | 'General' | 'Event' | 'Fee' | 'Holiday';
  date: string;
  summary: string;
  content: string;
  targetRoles: UserRole[];
  isNew: boolean;
  publishedBy: string;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  category: string;
  description: string;
}

export interface TransportInfo {
  studentId: string;
  routeNumber: string;
  routeName: string;
  busNumber: string;
  driverName: string;
  driverMobile: string;
  attendantName: string;
  pickupStop: string;
  pickupTime: string;
  dropTime: string;
}

export interface NotificationItem {
  id: string;
  role: UserRole;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'attendance' | 'fee' | 'homework' | 'notice' | 'exam' | 'message';
  targetScreen?: string;
}

export interface DownloadItem {
  id: string;
  title: string;
  category: string;
  fileSize: string;
  uploadedOn: string;
  fileType: 'PDF' | 'DOCX' | 'IMG';
  targetRoles: UserRole[];
}
