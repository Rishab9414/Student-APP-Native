import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { APP_CONFIG } from '@/config/environment';
import { DayOfWeekCode, ErpTimetableSlot, TimetableSubstitutionItem } from '@/types/common';

export interface TimetableQueryParams {
  class_id?: number;
  section_id?: number;
  teacher_user_id?: number | string;
  day_of_week?: DayOfWeekCode;
}

export const timetableApiService = {
  async getTimetable(params?: TimetableQueryParams): Promise<ErpTimetableSlot[]> {
    const { data } = await apiClient.get<ApiEnvelope<ErpTimetableSlot[]>>(
      ENDPOINTS.TIMETABLE.LIST,
      { params }
    );
    return (data.data ?? []).sort((a, b) => a.period_no - b.period_no);
  },

  async getSubstitutions(substitutionDate?: string): Promise<TimetableSubstitutionItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<TimetableSubstitutionItem[]>>(
      ENDPOINTS.TIMETABLE.SUBSTITUTIONS,
      { params: substitutionDate ? { substitution_date: substitutionDate } : undefined }
    );
    return data.data ?? [];
  },

  getExportCsvUrl(params?: TimetableQueryParams): string {
    const query = new URLSearchParams();
    if (params?.class_id) query.set('class_id', String(params.class_id));
    if (params?.section_id) query.set('section_id', String(params.section_id));
    if (params?.teacher_user_id) query.set('teacher_user_id', String(params.teacher_user_id));
    if (params?.day_of_week) query.set('day_of_week', params.day_of_week);
    const qs = query.toString();
    return `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.TIMETABLE.EXPORT}${qs ? `?${qs}` : ''}`;
  },
};
