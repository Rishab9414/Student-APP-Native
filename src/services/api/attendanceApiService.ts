import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import {
  AttendanceCorrectionItem,
  AttendanceRules,
  ErpAttendanceRecord,
  MarkAttendancePayload,
  MarkAttendanceResponse,
} from '@/types/student';

export const attendanceApiService = {
  async markAttendance(payload: MarkAttendancePayload): Promise<MarkAttendanceResponse> {
    const { data } = await apiClient.post<ApiEnvelope<MarkAttendanceResponse>>(
      ENDPOINTS.ATTENDANCE.MARK,
      payload
    );
    return data.data;
  },

  async upsertAttendance(payload: MarkAttendancePayload): Promise<MarkAttendanceResponse> {
    const { data } = await apiClient.put<ApiEnvelope<MarkAttendanceResponse>>(
      ENDPOINTS.ATTENDANCE.MARK,
      payload
    );
    return data.data;
  },

  async getRecords(params?: {
    attendance_date?: string;
    start_date?: string;
    end_date?: string;
    class_id?: number;
    section_id?: number;
    student_id?: number | string;
    subject_id?: number;
  }): Promise<ErpAttendanceRecord[]> {
    const { data } = await apiClient.get<ApiEnvelope<ErpAttendanceRecord[]>>(
      ENDPOINTS.ATTENDANCE.RECORDS,
      { params }
    );
    return data.data ?? [];
  },

  async getMonthlySummary(params: {
    year: number;
    month: number;
    start_date?: string;
    end_date?: string;
    class_id?: number;
    section_id?: number;
  }) {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ATTENDANCE.MONTHLY_SUMMARY,
      { params }
    );
    return data.data;
  },

  async getCorrections(status?: 'pending' | 'approved' | 'rejected'): Promise<AttendanceCorrectionItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<AttendanceCorrectionItem[]>>(
      ENDPOINTS.ATTENDANCE.CORRECTIONS,
      { params: status ? { status } : undefined }
    );
    return data.data ?? [];
  },

  async createCorrection(payload: {
    attendance_id: number;
    requested_status: 'present' | 'absent' | 'late' | 'excused';
    reason: string;
  }) {
    const { data } = await apiClient.post<ApiEnvelope<AttendanceCorrectionItem>>(
      ENDPOINTS.ATTENDANCE.CORRECTIONS,
      payload
    );
    return data.data;
  },

  async decideCorrection(
    correctionId: string | number,
    payload: { decision: 'approved' | 'rejected'; review_notes?: string }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<AttendanceCorrectionItem>>(
      ENDPOINTS.ATTENDANCE.CORRECTION_DECISION(correctionId),
      payload
    );
    return data.data;
  },

  async getRules(): Promise<AttendanceRules> {
    const { data } = await apiClient.get<ApiEnvelope<AttendanceRules>>(ENDPOINTS.ATTENDANCE.RULES);
    return data.data;
  },

  async updateRules(payload: AttendanceRules): Promise<AttendanceRules> {
    const { data } = await apiClient.put<ApiEnvelope<AttendanceRules>>(
      ENDPOINTS.ATTENDANCE.RULES,
      payload
    );
    return data.data;
  },

  async getParentNotifications(studentId: string | number) {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ATTENDANCE.NOTIFICATIONS,
      { params: { student_id: studentId } }
    );
    return data.data ?? [];
  },

  async getSubjects(classId: number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ATTENDANCE.SUBJECTS,
      { params: { class_id: classId } }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getTeacherRecords(params?: {
    attendance_date?: string;
    start_date?: string;
    end_date?: string;
    employee_id?: number | string;
    status?: string;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ATTENDANCE.TEACHERS_RECORDS,
      { params }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getTeacherReport(params?: {
    year?: number;
    month?: number;
    start_date?: string;
    end_date?: string;
    employee_id?: number | string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ATTENDANCE.TEACHERS_REPORT,
      { params }
    );
    return data.data ?? {};
  },

  async getTeacherMyAttendance(params?: {
    year?: number;
    month?: number;
    start_date?: string;
    end_date?: string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ATTENDANCE.TEACHERS_MY,
      { params }
    );
    return data.data ?? {};
  },

  async teacherMyCheckIn(payload: {
    latitude: number;
    longitude: number;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ATTENDANCE.TEACHERS_MY_CHECK_IN,
      payload
    );
    return data.data ?? {};
  },

  async teacherMyCheckOut(payload: {
    latitude: number;
    longitude: number;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ATTENDANCE.TEACHERS_MY_CHECK_OUT,
      payload
    );
    return data.data ?? {};
  },
};
