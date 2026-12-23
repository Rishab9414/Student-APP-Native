import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';

export const profileApiService = {
  async getAuthMe(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(ENDPOINTS.AUTH.ME);
    return data.data ?? {};
  },

  async getStudentProfile(studentId?: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PROFILE.STUDENT_MY_PROFILE,
      { params: studentId ? { student_id: studentId } : undefined }
    );
    return data.data ?? {};
  },

  async getParentFamily(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PARENT.FAMILY
    );
    return data.data ?? {};
  },

  async getTeacherScope(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PROFILE.TEACHER_SCOPE
    );
    return data.data ?? {};
  },

  async getTeacherHrProfile(employeeId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.PROFILE.HR_EMPLOYEE(employeeId)
    );
    return data.data ?? {};
  },
};
