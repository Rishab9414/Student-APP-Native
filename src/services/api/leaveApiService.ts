import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export interface LeaveTypeItem {
  id: number;
  code?: string;
  name: string;
  short_name?: string;
  max_days?: number;
  is_active?: boolean;
}

export interface LeaveBalanceItem {
  leave_type_id: number;
  leave_type_name?: string;
  leave_type_code?: string;
  allocated?: number;
  total_allocated?: number;
  used?: number;
  pending?: number;
  remaining?: number;
  available?: number;
}

export interface LeaveSubstituteOption {
  id: number;
  employee_id?: number;
  full_name?: string;
  name?: string;
  employee_code?: string;
}

export interface LeaveOptionsData {
  academic_years?: Array<{ id: number; name: string; is_current?: boolean | number }>;
  leave_types?: LeaveTypeItem[];
  substitutes?: LeaveSubstituteOption[];
  substitute_teachers?: LeaveSubstituteOption[];
  [key: string]: unknown;
}

export interface LeaveSettingsData {
  allow_withdraw_pending?: boolean;
  require_cancel_approval_for_approved?: boolean;
  exclude_holidays_and_weekends?: boolean;
  [key: string]: unknown;
}

export type LeaveDurationType = 'full_day' | 'half_day' | 'multiple_days';
export type HalfDaySession = 'first_half' | 'second_half';

export interface ApplyLeavePayload {
  leave_type_id: number;
  start_date: string;
  end_date: string;
  duration_type: LeaveDurationType;
  half_day_session: HalfDaySession | null;
  reason: string;
  contact_during_leave?: string | null;
  document_path?: string | null;
  document_name?: string | null;
  is_emergency?: boolean;
  substitute_employee_id?: number | null;
}

export interface LeaveApplicationItem {
  id: number;
  leave_type_id?: number;
  leave_type_name?: string;
  leave_type_code?: string;
  applicant_name?: string;
  employee_name?: string;
  employee_code?: string;
  department_name?: string;
  start_date: string;
  end_date: string;
  total_days?: number;
  duration_type?: LeaveDurationType | string;
  half_day_session?: HalfDaySession | string | null;
  reason?: string;
  contact_during_leave?: string | null;
  document_path?: string | null;
  document_name?: string | null;
  is_emergency?: boolean;
  substitute_employee_id?: number | null;
  substitute_name?: string | null;
  approval_status?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  comments?: string | null;
  review_comments?: string | null;
  approval_chain?: Array<Record<string, unknown>>;
  history?: Array<Record<string, unknown>>;
  action_history?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export const leaveApiService = {
  async getOptions(): Promise<LeaveOptionsData> {
    const { data } = await apiClient.get<ApiEnvelope<LeaveOptionsData>>(ENDPOINTS.LEAVE.OPTIONS);
    return data.data ?? {};
  },

  async getSettings(): Promise<LeaveSettingsData> {
    const { data } = await apiClient.get<ApiEnvelope<LeaveSettingsData>>(ENDPOINTS.LEAVE.SETTINGS);
    return data.data ?? {};
  },

  async getTypes(includeInactive = false): Promise<LeaveTypeItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<LeaveTypeItem[]>>(ENDPOINTS.LEAVE.TYPES, {
      params: { include_inactive: includeInactive },
    });
    return Array.isArray(data.data) ? data.data : [];
  },

  async getMySummary(academicYearId?: number): Promise<LeaveBalanceItem[]> {
    const { data } = await apiClient.get<
      ApiEnvelope<LeaveBalanceItem[] | { balances?: LeaveBalanceItem[]; items?: LeaveBalanceItem[] }>
    >(ENDPOINTS.LEAVE.MY_SUMMARY, {
      params: academicYearId != null ? { academic_year_id: academicYearId } : undefined,
    });
    const raw = data.data;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.balances)) return raw.balances;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return [];
  },

  async uploadDocument(
    asset: DocumentPicker.DocumentPickerAsset
  ): Promise<{ file_path: string; file_name: string }> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const form = new FormData();
    if (Platform.OS === 'web' && asset.file) {
      form.append('file', asset.file);
    } else {
      form.append('file', {
        uri: asset.uri,
        name: asset.name || `leave_doc_${Date.now()}.pdf`,
        type: asset.mimeType || 'application/octet-stream',
      } as unknown as Blob);
    }

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.LEAVE.UPLOAD_DOCUMENT}`;
    const res = await fetch(url, { method: 'POST', headers, body: form });
    const json = (await res.json().catch(() => ({}))) as {
      data?: { file_path?: string; file_name?: string };
      detail?: string;
      message?: string;
    };
    if (!res.ok) {
      throw new Error(json.detail || json.message || `Document upload failed (${res.status})`);
    }
    const filePath = json.data?.file_path ?? '';
    const fileName = json.data?.file_name ?? asset.name ?? 'document';
    if (!filePath) {
      throw new Error('Server did not return a file path.');
    }
    return { file_path: filePath, file_name: fileName };
  },

  async applyLeave(payload: ApplyLeavePayload): Promise<LeaveApplicationItem> {
    const { data } = await apiClient.post<ApiEnvelope<LeaveApplicationItem>>(
      ENDPOINTS.LEAVE.APPLICATIONS,
      payload
    );
    return data.data;
  },

  async getMyApplications(approvalStatus?: string): Promise<LeaveApplicationItem[]> {
    const { data } = await apiClient.get<
      ApiEnvelope<LeaveApplicationItem[] | { items?: LeaveApplicationItem[] }>
    >(ENDPOINTS.LEAVE.MY_APPLICATIONS, {
      params:
        approvalStatus && approvalStatus !== 'all'
          ? { approval_status: approvalStatus }
          : undefined,
    });
    const raw = data.data;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return [];
  },

  async getApplicationDetail(leaveId: string | number): Promise<LeaveApplicationItem> {
    const { data } = await apiClient.get<ApiEnvelope<LeaveApplicationItem>>(
      ENDPOINTS.LEAVE.APPLICATION_DETAIL(leaveId)
    );
    return data.data;
  },

  async downloadDocument(leaveId: string | number, filename = 'leave-document'): Promise<void> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);
    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.LEAVE.APPLICATION_DOCUMENT(leaveId)}`;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    if (Platform.OS === 'web') {
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      return;
    }

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dest = `${FileSystem.cacheDirectory ?? ''}${Date.now()}_${safeName}`;
    const result = await FileSystem.downloadAsync(url, dest, { headers });
    if (result.status !== 200) {
      throw new Error(`Download failed (${result.status})`);
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(result.uri);
    }
  },

  async resubmitApplication(
    leaveId: string | number,
    payload: ApplyLeavePayload
  ): Promise<LeaveApplicationItem> {
    const { data } = await apiClient.put<ApiEnvelope<LeaveApplicationItem>>(
      ENDPOINTS.LEAVE.RESUBMIT(leaveId),
      payload
    );
    return data.data;
  },

  async cancelApplication(leaveId: string | number, reason: string): Promise<unknown> {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.LEAVE.CANCEL(leaveId),
      { reason }
    );
    return data.data;
  },

  async getPendingApprovals(): Promise<LeaveApplicationItem[]> {
    const { data } = await apiClient.get<
      ApiEnvelope<LeaveApplicationItem[] | { items?: LeaveApplicationItem[] }>
    >(ENDPOINTS.LEAVE.APPROVALS_PENDING);
    const raw = data.data;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return [];
  },

  async submitApprovalAction(
    leaveId: string | number,
    payload: {
      action: 'approved' | 'rejected' | 'returned' | 'forwarded';
      comments?: string;
      forward_to_user_id?: number | null;
    }
  ): Promise<unknown> {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(
      ENDPOINTS.LEAVE.APPLICATION_ACTION(leaveId),
      payload
    );
    return data.data;
  },

  async getApprovalHistory(): Promise<LeaveApplicationItem[]> {
    const { data } = await apiClient.get<
      ApiEnvelope<LeaveApplicationItem[] | { items?: LeaveApplicationItem[] }>
    >(ENDPOINTS.LEAVE.APPROVALS_HISTORY);
    const raw = data.data;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return [];
  },

  async getLeaveNotifications(): Promise<Array<Record<string, unknown>>> {
    const { data } = await apiClient.get<
      ApiEnvelope<Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }>
    >(ENDPOINTS.LEAVE.NOTIFICATIONS);
    const raw = data.data;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.items)) return raw.items;
    return [];
  },
};
