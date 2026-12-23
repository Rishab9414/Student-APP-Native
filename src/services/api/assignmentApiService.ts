import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';
import {
  AssignmentFormOptions,
  AssignmentPublishPolicy,
  AssignmentSubmissionItem,
  CreateAssignmentPayload,
  ErpAssignmentItem,
} from '@/types/student';

function extractPathsFromValue(candidate: unknown): string[] {
  if (!candidate) return [];

  let list: unknown[] = [];
  if (Array.isArray(candidate)) {
    list = candidate;
  } else if (typeof candidate === 'string' && candidate.trim()) {
    const trimmed = candidate.trim();
    try {
      const parsed = JSON.parse(trimmed);
      list = Array.isArray(parsed) ? parsed : [trimmed];
    } catch {
      list = trimmed.includes(',') ? trimmed.split(',') : [trimmed];
    }
  } else if (typeof candidate === 'object') {
    list = [candidate];
  }

  return list
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim();
      if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        return String(
          obj.path ??
            obj.file_path ??
            obj.url ??
            obj.download_url ??
            obj.attachment_path ??
            obj.file_url ??
            ''
        ).trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeAttachmentPaths(raw: Record<string, unknown>): string[] {
  const results = new Set<string>();
  const knownKeys = [
    'attachments_json',
    'attachment_paths',
    'attachment_paths_json',
    'attachments',
    'attachment_path',
    'attachment_url',
    'file_paths',
    'file_path',
    'files',
    'pdf_url',
    'pdf_path',
    'document_url',
    'document_path',
  ];

  for (const key of knownKeys) {
    if (key in raw) {
      for (const p of extractPathsFromValue(raw[key])) {
        results.add(p);
      }
    }
  }

  for (const [key, val] of Object.entries(raw)) {
    if (
      !knownKeys.includes(key) &&
      /(attach|file|pdf|doc|media|upload)/i.test(key) &&
      val != null
    ) {
      for (const p of extractPathsFromValue(val)) {
        results.add(p);
      }
    }
  }

  return Array.from(results);
}

function normalizeSubmission(sub: AssignmentSubmissionItem): AssignmentSubmissionItem {
  return {
    ...sub,
    attachment_paths: normalizeAttachmentPaths(sub as unknown as Record<string, unknown>),
  };
}

function normalizeAssignment(item: ErpAssignmentItem): ErpAssignmentItem {
  const paths = normalizeAttachmentPaths(item as unknown as Record<string, unknown>);
  return {
    ...item,
    attachment_paths: paths,
    my_submission: item.my_submission ? normalizeSubmission(item.my_submission) : null,
  };
}

export const assignmentApiService = {
  async list(params?: { student_id?: number | string }): Promise<ErpAssignmentItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<ErpAssignmentItem[]>>(
      ENDPOINTS.ASSIGNMENTS.LIST,
      { params }
    );
    return (data.data ?? []).map(normalizeAssignment);
  },

  async getFormOptions(): Promise<AssignmentFormOptions> {
    const { data } = await apiClient.get<ApiEnvelope<AssignmentFormOptions>>(
      ENDPOINTS.ASSIGNMENTS.FORM_OPTIONS
    );
    return data.data ?? {};
  },

  async getPublishPolicy(): Promise<AssignmentPublishPolicy> {
    const { data } = await apiClient.get<ApiEnvelope<AssignmentPublishPolicy>>(
      ENDPOINTS.ASSIGNMENTS.PUBLISH_POLICY
    );
    return data.data ?? {};
  },

  async create(
    payload: CreateAssignmentPayload,
    assets?: DocumentPicker.DocumentPickerAsset[]
  ): Promise<ErpAssignmentItem> {
    if (assets && assets.length > 0) {
      return this.sendMultipart(ENDPOINTS.ASSIGNMENTS.CREATE, 'POST', payload, assets);
    }
    const { data } = await apiClient.post<ApiEnvelope<ErpAssignmentItem>>(
      ENDPOINTS.ASSIGNMENTS.CREATE,
      payload
    );
    return normalizeAssignment(data.data);
  },

  async update(
    assignmentId: string | number,
    payload: Partial<CreateAssignmentPayload>,
    assets?: DocumentPicker.DocumentPickerAsset[]
  ): Promise<ErpAssignmentItem> {
    if (assets && assets.length > 0) {
      return this.sendMultipart(
        ENDPOINTS.ASSIGNMENTS.UPDATE(assignmentId),
        'PATCH',
        payload,
        assets
      );
    }
    const { data } = await apiClient.patch<ApiEnvelope<ErpAssignmentItem>>(
      ENDPOINTS.ASSIGNMENTS.UPDATE(assignmentId),
      payload
    );
    return normalizeAssignment(data.data);
  },

  async sendMultipart(
    endpointPath: string,
    method: 'POST' | 'PATCH',
    payload: Partial<CreateAssignmentPayload>,
    assets: DocumentPicker.DocumentPickerAsset[]
  ): Promise<ErpAssignmentItem> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const form = new FormData();
    if (payload.academic_year_id != null) {
      form.append('academic_year_id', String(payload.academic_year_id));
    }
    if (payload.teacher_employee_id != null) {
      form.append('teacher_employee_id', String(payload.teacher_employee_id));
    }
    if (payload.subject_id != null) {
      form.append('subject_id', String(payload.subject_id));
    }
    if (payload.assignment_tag) form.append('assignment_tag', payload.assignment_tag);
    if (payload.body) form.append('body', payload.body);
    if (payload.start_at) form.append('start_at', payload.start_at);
    if (payload.end_date) form.append('end_date', payload.end_date);
    form.append(
      'student_upload_required',
      payload.student_upload_required ? 'true' : 'false'
    );
    if (payload.upload_due_date) form.append('upload_due_date', payload.upload_due_date);
    if (payload.max_marks != null) form.append('max_marks', String(payload.max_marks));
    if (payload.audience_sections) {
      form.append('audience_sections_json', JSON.stringify(payload.audience_sections));
    }

    for (const asset of assets) {
      if (Platform.OS === 'web' && asset.file) {
        form.append('files', asset.file);
      } else {
        form.append('files', {
          uri: asset.uri,
          name: asset.name || `file_${Date.now()}.pdf`,
          type: asset.mimeType || 'application/octet-stream',
        } as unknown as Blob);
      }
    }

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const res = await fetch(`${APP_CONFIG.apiBaseUrl}${endpointPath}`, {
      method,
      headers,
      body: form,
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: ErpAssignmentItem;
      detail?: string;
    };
    if (!res.ok) {
      throw new Error(json.detail || `Failed to save assignment (${res.status})`);
    }
    return normalizeAssignment(json.data as ErpAssignmentItem);
  },

  async publishWithOtp(
    assignmentId: string | number,
    otp: string | null
  ): Promise<ErpAssignmentItem> {
    const { data } = await apiClient.post<ApiEnvelope<ErpAssignmentItem>>(
      ENDPOINTS.ASSIGNMENTS.PUBLISH_OTP(assignmentId),
      { otp }
    );
    return normalizeAssignment(data.data);
  },

  async submitAssignment(
    assignmentId: string | number,
    assets: DocumentPicker.DocumentPickerAsset[],
    studentId?: string | number
  ): Promise<AssignmentSubmissionItem> {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    const form = new FormData();
    for (const asset of assets) {
      if (Platform.OS === 'web' && asset.file) {
        form.append('files', asset.file);
      } else {
        form.append('files', {
          uri: asset.uri,
          name: asset.name || `upload_${Date.now()}.pdf`,
          type: asset.mimeType || 'application/octet-stream',
        } as unknown as Blob);
      }
    }
    if (studentId !== undefined && studentId !== null && String(studentId).trim() !== '') {
      form.append('student_id', String(studentId));
    }

    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (campusId && /^\d+$/.test(campusId)) headers['X-Campus-ID'] = campusId;

    const url = `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.ASSIGNMENTS.SUBMIT(assignmentId)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: form,
    });

    const json = (await response.json().catch(() => ({}))) as {
      data?: AssignmentSubmissionItem;
      detail?: string;
    };
    if (!response.ok) {
      throw new Error(json.detail || `Upload failed (${response.status})`);
    }
    return normalizeSubmission(json.data ?? ({ id: 0, student_id: 0 } as AssignmentSubmissionItem));
  },

  async getSubmissions(assignmentId: string | number): Promise<AssignmentSubmissionItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<AssignmentSubmissionItem[]>>(
      ENDPOINTS.ASSIGNMENTS.SUBMISSIONS(assignmentId)
    );
    return (data.data ?? []).map(normalizeSubmission);
  },

  async gradeSubmission(
    assignmentId: string | number,
    submissionId: string | number,
    payload: { marks_obtained: number; remarks: string }
  ): Promise<AssignmentSubmissionItem> {
    const { data } = await apiClient.post<ApiEnvelope<AssignmentSubmissionItem>>(
      ENDPOINTS.ASSIGNMENTS.GRADE_SUBMISSION(assignmentId, submissionId),
      payload
    );
    return normalizeSubmission(data.data);
  },

  async markRead(assignmentId: string | number, studentId?: string | number): Promise<void> {
    await apiClient.post(
      ENDPOINTS.ASSIGNMENTS.MARK_READ(assignmentId),
      studentId ? { student_id: Number(studentId) } : {}
    );
  },

  getAttachmentDownloadUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    return `${APP_CONFIG.apiBaseUrl}${ENDPOINTS.ASSIGNMENTS.DOWNLOAD_ATTACHMENT}?path=${encodeURIComponent(path)}`;
  },

  async downloadAndOpenAttachment(path: string): Promise<void> {
    const url = this.getAttachmentDownloadUrl(path);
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

    const rawName = path.split('/').pop() || `assignment_${Date.now()}.pdf`;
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
      await Sharing.shareAsync(downloaded.uri, {
        mimeType: safeName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : undefined,
        dialogTitle: rawName,
      });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },
};
