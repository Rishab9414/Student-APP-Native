import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { ErpHolidayItem } from '@/types/common';

function extractHolidayArray(raw: unknown): ErpHolidayItem[] {
  if (Array.isArray(raw)) return raw as ErpHolidayItem[];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.holidays ?? obj.items ?? obj.days ?? obj.records;
    if (Array.isArray(candidate)) return candidate as ErpHolidayItem[];
  }
  return [];
}

export const holidayApiService = {
  async getCalendar(params: {
    year: number;
    month: number;
    student_id?: number | string;
    audience?: string;
  }): Promise<ErpHolidayItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.HOLIDAYS.CALENDAR, {
      params,
    });
    return extractHolidayArray(data.data);
  },

  async list(params?: {
    year?: number;
    month?: number;
    student_id?: number | string;
    audience?: string;
    active_only?: boolean;
  }): Promise<ErpHolidayItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.HOLIDAYS.LIST, {
      params,
    });
    return extractHolidayArray(data.data);
  },

  async checkDate(targetDate: string, audience?: string) {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.HOLIDAYS.CHECK,
      { params: { target_date: targetDate, audience } }
    );
    return data.data ?? {};
  },

  async getOptions() {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.HOLIDAYS.OPTIONS
    );
    return data.data ?? {};
  },
};
