import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';

export const studentErpApi = {
  async getDashboard() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.STUDENT.DASHBOARD
    );
    return data.data;
  },

  async getHomework(classId: number, sectionId: number) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.STUDENT.HOMEWORK_LIST, {
      params: { class_id: classId, section_id: sectionId },
    });
    return data.data;
  },

  async submitHomeworkText(homeworkId: string | number, submissionText: string) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.STUDENT.HOMEWORK_SUBMIT_TEXT(homeworkId),
      { submission_text: submissionText }
    );
    return data.data;
  },

  async getTodaysTimetable(targetDate?: string) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.STUDENT.TIMETABLE_TODAY, {
      params: targetDate ? { target_date: targetDate } : undefined,
    });
    return data.data;
  },

  async getAttendanceRecords(params: {
    start_date?: string;
    end_date?: string;
    student_id?: number | string;
  }) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(
      ENDPOINTS.STUDENT.ATTENDANCE_RECORDS,
      { params }
    );
    return data.data;
  },

  async getFeeLedger(academicYearId: number, studentId?: number | string) {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.STUDENT.FEE_LEDGER, {
      params: { academic_year_id: academicYearId, student_id: studentId },
    });
    return data.data;
  },

  async getHallTickets(studentId?: number | string) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.STUDENT.HALL_TICKETS, {
      params: studentId ? { student_id: studentId } : undefined,
    });
    return data.data;
  },

  async getReportCards() {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.STUDENT.REPORT_CARDS);
    return data.data;
  },

  async getAnnouncements() {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.STUDENT.ANNOUNCEMENTS);
    return data.data;
  },
};

export const parentErpApi = {
  async getDashboard() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PARENT.DASHBOARD
    );
    return data.data;
  },

  async getChildren() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PARENT.CHILDREN
    );
    return data.data;
  },

  async selectChild(studentId: number | string) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PARENT.SELECT_CHILD,
      { student_id: Number(studentId) }
    );
    return data.data;
  },

  async getChildOverview(studentId: number | string) {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PARENT.CHILD_OVERVIEW(studentId)
    );
    return data.data;
  },

  async getNotifications(studentId?: number | string, category?: string) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(ENDPOINTS.PARENT.NOTIFICATIONS, {
      params: { student_id: studentId, category },
    });
    return data.data;
  },

  async bookPtmAppointment(payload: {
    ptm_event_id: number;
    student_id: number;
    employee_id: number;
    slot_id: number;
    appointment_subject: string;
    preferred_meeting_mode: 'in_person' | 'online';
  }) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.PARENT.PTM_BOOK,
      payload
    );
    return data.data;
  },

  async requestAuthorizedPickup(payload: Record<string, unknown>) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.PARENT.AUTHORIZED_PICKUPS,
      payload
    );
    return data.data;
  },
};

export interface TeacherMappedClass {
  class_id: number;
  class_name: string;
  section_id: number;
  section_name: string;
  label: string;
  is_class_teacher: boolean;
  subjects: string[];
  student_count: number;
}

export interface TeacherClassStudent {
  id: number;
  admission_no?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  gender?: string | null;
  dob?: string | null;
  phone?: string | null;
  email?: string | null;
  photo_url?: string | null;
  house?: string | null;
  roll_no?: string | number | null;
  class_id?: number | null;
  section_id?: number | null;
  class_name?: string | null;
  section_name?: string | null;
  academic_year_name?: string | null;
  father_name?: string | null;
  father_phone?: string | null;
}

export interface AcademicYearOption {
  id: number;
  name: string;
  is_current?: boolean | number;
}

export interface AcademicClassOption {
  id: number;
  name: string;
  code?: string;
}

export interface AcademicSectionOption {
  id: number;
  name: string;
  class_id?: number;
}

export interface SectionShuffleStudent {
  enrollment_id?: number;
  student_id: number;
  roll_no?: string | number | null;
  fee_plan_code?: string | null;
  admission_no?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  gender?: string | null;
}

export interface SectionShufflePreviewResponse {
  students: SectionShuffleStudent[];
  target_sections: AcademicSectionOption[];
}

export interface SectionShuffleExecutePayload {
  academic_year_id: number;
  class_id: number;
  from_section_id: number;
  to_section_id: number;
  student_ids: number[];
  preserve_roll_no: boolean;
  remarks?: string;
}

export const teacherErpApi = {
  async getDashboard() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.TEACHER.DASHBOARD
    );
    return data.data;
  },

  async getScope() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.TEACHER.SCOPE
    );
    return data.data;
  },

  async getMyClasses(): Promise<TeacherMappedClass[]> {
    const { data } = await apiClient.get<ApiEnvelope<TeacherMappedClass[]>>(
      ENDPOINTS.TEACHER.MY_CLASSES
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getMyClassStudents(params?: {
    class_id?: number;
    section_id?: number;
    search?: string;
  }): Promise<TeacherClassStudent[]> {
    const { data } = await apiClient.get<ApiEnvelope<TeacherClassStudent[]>>(
      ENDPOINTS.TEACHER.MY_CLASS_STUDENTS,
      { params }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getMyClassStudentDetail(studentId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.TEACHER.MY_CLASS_STUDENT_DETAIL(studentId)
    );
    return data.data ?? {};
  },

  async getAcademicYears(): Promise<AcademicYearOption[]> {
    const { data } = await apiClient.get<ApiEnvelope<AcademicYearOption[]>>(
      ENDPOINTS.TEACHER.ACADEMIC_YEARS
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getAcademicClasses(): Promise<AcademicClassOption[]> {
    const { data } = await apiClient.get<ApiEnvelope<AcademicClassOption[]>>(
      ENDPOINTS.TEACHER.ACADEMIC_CLASSES
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getAcademicSections(classId: number): Promise<AcademicSectionOption[]> {
    const { data } = await apiClient.get<ApiEnvelope<AcademicSectionOption[]>>(
      ENDPOINTS.TEACHER.ACADEMIC_SECTIONS,
      { params: { class_id: classId } }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async previewSectionShuffle(params: {
    academic_year_id: number;
    class_id: number;
    from_section_id: number;
  }): Promise<SectionShufflePreviewResponse> {
    const { data } = await apiClient.get<
      ApiEnvelope<
        | SectionShuffleStudent[]
        | {
            students?: SectionShuffleStudent[];
            items?: SectionShuffleStudent[];
            target_sections?: AcademicSectionOption[];
            available_sections?: AcademicSectionOption[];
            sections?: AcademicSectionOption[];
          }
      >
    >(ENDPOINTS.TEACHER.SECTION_SHUFFLE_PREVIEW, { params });
    const raw = data.data;
    if (Array.isArray(raw)) {
      return { students: raw, target_sections: [] };
    }
    const students = raw?.students ?? raw?.items ?? [];
    const targetSections =
      raw?.target_sections ?? raw?.available_sections ?? raw?.sections ?? [];
    return {
      students: Array.isArray(students) ? students : [],
      target_sections: Array.isArray(targetSections) ? targetSections : [],
    };
  },

  async executeSectionShuffle(payload: SectionShuffleExecutePayload): Promise<unknown> {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.TEACHER.SECTION_SHUFFLE_EXECUTE,
      payload
    );
    return data.data;
  },

  async markAttendance(payload: {
    attendance_date: string;
    class_id: number;
    section_id: number;
    subject_id?: number | null;
    academic_year_id: number;
    entries: Array<{ student_id: number; status: string; remarks?: string }>;
  }) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.TEACHER.ATTENDANCE_MARK,
      payload
    );
    return data.data;
  },

  async createHomework(payload: {
    class_id: number;
    section_id: number;
    subject_id: number;
    title: string;
    description: string;
    due_date: string;
  }) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.TEACHER.HOMEWORK_CREATE,
      payload
    );
    return data.data;
  },

  async saveMarksBulk(payload: {
    exam_id: number;
    exam_subject_id: number;
    section_id: number;
    rows: Array<{
      student_id: number;
      marks_obtained: number;
      is_absent: boolean;
      remarks?: string;
    }>;
  }) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.TEACHER.MARKS_BULK,
      payload
    );
    return data.data;
  },
};

export const chatErpApi = {
  async getMyConversations(params?: {
    status_filter?: string;
    student_id?: number;
    unread_only?: boolean;
    limit?: number;
    offset?: number;
  }) {
    const { data } = await apiClient.get<ApiEnvelope<unknown[]>>(
      ENDPOINTS.CHAT.MY_CONVERSATIONS,
      { params }
    );
    return data.data;
  },

  async sendMessage(
    conversationId: string | number,
    payload: {
      message_content: string;
      message_type?: string;
      reply_to_message_id?: number | null;
      attachment_ids?: number[];
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.CHAT.MESSAGES(conversationId),
      payload
    );
    return data.data;
  },
};
