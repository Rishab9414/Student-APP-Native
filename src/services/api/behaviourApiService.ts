import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export type BehaviourScope = 'all' | 'my_recorded' | 'received' | 'forwarded' | 'closed';

export interface CreateBehaviourIncidentPayload {
  academic_year_id?: number | null;
  student_ids: number[];
  behaviour_type_id: number;
  behaviour_category_id: number;
  severity_id: number;
  location_id?: number | null;
  incident_date: string;
  incident_time?: string;
  incident_title: string;
  incident_description: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  points?: number;
  witness_details?: string | null;
  action_master_ids?: number[];
  teacher_remarks?: string | null;
  student_visibility?: boolean;
  parent_visibility?: boolean;
  notify_parent?: boolean;
  followup_required?: boolean;
  followup_date?: string | null;
  submit_mode?: 'draft' | 'submit' | 'close' | 'forward';
  closure_reason_id?: number | null;
  closure_remarks?: string | null;
  forward_to_role_code?: string | null;
  forward_to_user_id?: number | null;
  forward_remarks?: string | null;
}

function extractList(raw: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(obj[k])) return obj[k] as Record<string, unknown>[];
    }
  }
  return [];
}

export const behaviourApiService = {
  async getBootstrap(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.BOOTSTRAP
    );
    return data.data ?? {};
  },

  async getDashboard(params?: {
    academic_year_id?: number;
    from_date?: string;
    to_date?: string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.DASHBOARD,
      { params }
    );
    return data.data ?? {};
  },

  async getStudents(params?: {
    academic_year_id?: number;
    class_id?: number;
    section_id?: number;
    search?: string;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.BEHAVIOUR.STUDENTS, {
      params,
    });
    return extractList(data.data, ['students', 'items', 'rows']);
  },

  async getIncidents(params?: {
    scope?: BehaviourScope;
    academic_year_id?: number;
    class_id?: number;
    section_id?: number;
    student_id?: string | number;
    behaviour_type_id?: number;
    category_id?: number;
    severity_id?: number;
    status?: string;
    priority?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.BEHAVIOUR.INCIDENTS, {
      params,
    });
    return extractList(data.data, ['incidents', 'items', 'rows']);
  },

  async getIncidentDetail(incidentId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.INCIDENT_DETAIL(incidentId)
    );
    return data.data ?? {};
  },

  async getStudentHistory(studentId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.STUDENT_HISTORY(studentId)
    );
    return data.data ?? {};
  },

  async createIncident(
    payload: CreateBehaviourIncidentPayload,
    assets: DocumentPicker.DocumentPickerAsset[] = []
  ): Promise<Record<string, unknown>> {
    if (assets.length === 0) {
      const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        ENDPOINTS.BEHAVIOUR.INCIDENTS,
        payload
      );
      return data.data ?? {};
    }

    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const form = new FormData();
    form.append('payload_json', JSON.stringify(payload));
    for (const asset of assets) {
      if (Platform.OS === 'web' && asset.file) {
        form.append('files', asset.file);
      } else {
        form.append('files', {
          uri: asset.uri,
          name: asset.name || `attachment_${Date.now()}.pdf`,
          type: asset.mimeType || 'application/octet-stream',
        } as unknown as Blob);
      }
    }

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.BEHAVIOUR.INCIDENTS}`;
    const res = await fetch(url, { method: 'POST', headers, body: form });
    const json = (await res.json().catch(() => ({}))) as {
      data?: Record<string, unknown>;
      detail?: string;
      message?: string;
    };
    if (!res.ok) {
      throw new Error(json.detail || json.message || `Failed to create incident (${res.status})`);
    }
    return json.data ?? {};
  },

  async acknowledgeIncident(incidentId: string | number, remarks?: string) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.ACKNOWLEDGE(incidentId),
      remarks ? { remarks } : {}
    );
    return data.data ?? {};
  },

  async acceptIncident(incidentId: string | number) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.ACCEPT(incidentId),
      {}
    );
    return data.data ?? {};
  },

  async addRemarks(
    incidentId: string | number,
    payload: {
      remarks: string;
      severity_id?: number | null;
      severity_change_reason?: string | null;
      action_master_ids?: number[];
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.REMARKS(incidentId),
      payload
    );
    return data.data ?? {};
  },

  async forwardIncident(
    incidentId: string | number,
    payload: {
      forward_to_role_code?: string;
      forward_to_user_id: number;
      priority?: string;
      reason: string;
      recommended_action?: string;
      expected_response_date?: string | null;
      notify_authority?: boolean;
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.FORWARD(incidentId),
      payload
    );
    return data.data ?? {};
  },

  async returnIncident(
    incidentId: string | number,
    payload: {
      return_to_user_id?: number;
      return_reason: string;
      additional_info_required?: string;
      expected_response_date?: string | null;
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.RETURN(incidentId),
      payload
    );
    return data.data ?? {};
  },

  async closeIncident(
    incidentId: string | number,
    payload: {
      closure_reason_id?: number | null;
      closure_remarks?: string;
      action_master_ids?: number[];
      notify_reporting_teacher?: boolean;
      notify_parent?: boolean;
      student_visibility?: boolean;
      parent_visibility?: boolean;
      followup_required_after_closure?: boolean;
      followup_date?: string | null;
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.CLOSE(incidentId),
      payload
    );
    return data.data ?? {};
  },

  async reopenIncident(
    incidentId: string | number,
    payload: {
      reopen_reason: string;
      reopen_remarks?: string;
      assign_to_role_code?: string;
      assign_to_user_id?: number | null;
      new_priority?: string;
      followup_date?: string | null;
    }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.REOPEN(incidentId),
      payload
    );
    return data.data ?? {};
  },

  async getFollowups(status?: string): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.BEHAVIOUR.FOLLOWUPS, {
      params: status && status !== 'all' ? { status } : undefined,
    });
    return extractList(data.data, ['followups', 'items', 'rows']);
  },

  async createFollowup(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.FOLLOWUPS,
      payload
    );
    return data.data ?? {};
  },

  async updateFollowup(
    followupId: string | number,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const { data } = await apiClient.patch<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.FOLLOWUP_UPDATE(followupId),
      payload
    );
    return data.data ?? {};
  },

  async getCounselling(studentId?: string | number): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(ENDPOINTS.BEHAVIOUR.COUNSELLING, {
      params: studentId ? { student_id: studentId } : undefined,
    });
    return extractList(data.data, ['counselling', 'records', 'items', 'rows']);
  },

  async createCounselling(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.COUNSELLING,
      payload
    );
    return data.data ?? {};
  },

  async updateCounselling(
    counsellingId: string | number,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const { data } = await apiClient.patch<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.COUNSELLING_UPDATE(counsellingId),
      payload
    );
    return data.data ?? {};
  },

  async getParentMeetings(params?: {
    student_id?: string | number;
    incident_id?: string | number;
  }): Promise<Record<string, unknown>[]> {
    const { data } = await apiClient.get<ApiEnvelope<unknown>>(
      ENDPOINTS.BEHAVIOUR.PARENT_MEETINGS,
      { params }
    );
    return extractList(data.data, ['meetings', 'items', 'rows']);
  },

  async createParentMeeting(payload: {
    student_id: number;
    incident_id?: number | null;
    reason: string;
    meeting_date: string;
    meeting_time: string;
    location?: string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.BEHAVIOUR.PARENT_MEETINGS,
      payload
    );
    return data.data ?? {};
  },

  async downloadAttachment(path: string): Promise<void> {
    const url = /^https?:\/\//i.test(path)
      ? path
      : `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.BEHAVIOUR.ATTACHMENT_DOWNLOAD}?path=${encodeURIComponent(
          path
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

    const rawName = path.split('/').pop() || `behaviour_${Date.now()}.pdf`;
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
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
      await Sharing.shareAsync(downloaded.uri, { dialogTitle: rawName });
      return;
    }
    await Linking.openURL(downloaded.uri);
  },
};
