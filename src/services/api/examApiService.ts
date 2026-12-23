import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export type EntryStatus = 'present' | 'absent' | 'exempted' | 'na';

export interface BulkMarkRowPayload {
  exam_id: number;
  exam_subject_id: number;
  student_id: number;
  section_id: number;
  entry_status: EntryStatus;
  marks_obtained: number | null;
  teacher_remark: string;
  save_status: 'draft' | 'saved';
  component_scores: unknown[];
}

export const examApiService = {
  // Student & Parent
  async getMyReportCards(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(
      ENDPOINTS.ASSESSMENT.MY_REPORT_CARDS
    );
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.report_cards ?? obj.items ?? obj.cards;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async getMyHallTickets(studentId?: string | number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.HALL_TICKETS.MY, {
      params: studentId ? { student_id: studentId } : undefined,
    });
    if (Array.isArray(data.data)) return data.data as Record<string, unknown>[];
    if (data.data && typeof data.data === 'object') {
      const obj = data.data as Record<string, unknown>;
      const list = obj.hall_tickets ?? obj.items ?? obj.tickets;
      if (Array.isArray(list)) return list as Record<string, unknown>[];
    }
    return [];
  },

  async downloadHallTicketPdf(
    hallTicketId: string | number,
    studentId: string | number
  ): Promise<void> {
    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.HALL_TICKETS.DOWNLOAD(
      hallTicketId,
      studentId
    )}`;
    if (Platform.OS === 'web') {
      await Linking.openURL(url);
      return;
    }

    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const safeName = `hall_ticket_${hallTicketId}_${studentId}.pdf`;
    const destFile = new File(Paths.cache, safeName);
    const downloaded = await File.downloadFileAsync(url, destFile, {
      headers,
      idempotent: true,
    });

    const canPreview = await File.canPreview(downloaded).catch(() => false);
    if (canPreview) {
      await File.preview(downloaded);
      return;
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloaded.uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Hall Ticket',
      });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },

  async downloadReportCardPdf(
    rc: Record<string, unknown>,
    fallbackStudentId?: string | number | null
  ): Promise<void> {
    const directPath = rc.pdf_url ?? rc.pdf_path ?? rc.download_url ?? rc.report_card_pdf_url;
    const examId = rc.exam_id ?? rc.id;
    const studentId = rc.student_id ?? fallbackStudentId;

    let url = '';
    if (typeof directPath === 'string' && directPath.trim()) {
      url = /^https?:\/\//i.test(directPath)
        ? directPath
        : `${APP_CONFIG.apiBaseUrl}${directPath.startsWith('/') ? '' : '/'}${directPath}`;
    } else if (examId && studentId) {
      url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.ASSESSMENT.REPORT_CARD_PDF(
        String(examId),
        String(studentId)
      )}`;
    } else {
      throw new Error('Report card PDF link is not available yet.');
    }

    if (Platform.OS === 'web') {
      await Linking.openURL(url);
      return;
    }

    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const safeName = `report_card_${examId ?? Date.now()}_${studentId ?? 'student'}.pdf`;
    const destFile = new File(Paths.cache, safeName);
    const downloaded = await File.downloadFileAsync(url, destFile, {
      headers,
      idempotent: true,
    });

    const canPreview = await File.canPreview(downloaded).catch(() => false);
    if (canPreview) {
      await File.preview(downloaded);
      return;
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(downloaded.uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Report Card PDF',
      });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },

  // Teacher Marks Entry
  async getFormOptions() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ASSESSMENT.FORM_OPTIONS
    );
    return data.data ?? {};
  },

  async getTeacherAssignments(academicYearId?: number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ASSESSMENT.TEACHER_ASSIGNMENTS,
      { params: academicYearId ? { academic_year_id: academicYearId } : undefined }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getRemarkTemplates(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ASSESSMENT.REMARK_TEMPLATES
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getMarksSheet(examSubjectId: number, sectionId: number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ASSESSMENT.MARKS_SHEET,
      { params: { exam_subject_id: examSubjectId, section_id: sectionId } }
    );
    return data.data ?? {};
  },

  async saveMarksBulk(payload: {
    exam_id: number;
    exam_subject_id: number;
    section_id: number;
    rows: BulkMarkRowPayload[];
  }) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ASSESSMENT.MARKS_BULK,
      payload
    );
    return data.data ?? {};
  },

  // Teacher Report Cards
  async getTeacherExams(academicYearId?: number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ASSESSMENT.TEACHER_EXAMS,
      { params: academicYearId ? { academic_year_id: academicYearId } : undefined }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getReportFormats(): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ASSESSMENT.REPORT_FORMATS
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async getPublishRows(examId: number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>[]>>(
      ENDPOINTS.ASSESSMENT.PUBLISH_ROWS,
      { params: { exam_id: examId } }
    );
    return Array.isArray(data.data) ? data.data : [];
  },

  async publishReportCards(payload: {
    exam_id: number;
    report_card_ids: number[];
    publish_all: boolean;
    action: 'publish' | 'unpublish' | 'reopen_marks';
  }) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.ASSESSMENT.PUBLISH,
      payload
    );
    return data.data ?? {};
  },
};
