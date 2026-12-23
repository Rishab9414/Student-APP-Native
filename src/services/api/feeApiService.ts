import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';
import { apiClient, ApiEnvelope } from '@/api/axios';
import { ENDPOINTS } from '@/api/endpoints';
import { tokenStore } from '@/api/tokenStore';
import { APP_CONFIG } from '@/config/environment';

export type FeeCollectionMode = 'monthly' | 'term';

export interface FeeSettingsResponse {
  fee_collection_mode: FeeCollectionMode;
  [key: string]: unknown;
}

export interface FeeInvoiceItem {
  id: number;
  invoice_no?: string;
  title?: string;
  total_amount: number;
  paid_amount: number;
  pending_amount?: number;
  due_date?: string;
  currency_code?: string;
  status: 'paid' | 'partial' | 'pending' | 'unpaid' | 'overdue' | string;
}

export interface FeePaymentItem {
  id: number;
  collection_id?: number;
  receipt_no?: string;
  amount: number;
  paid_at?: string;
  payment_date?: string;
  payment_method?: string;
  payment_mode?: string;
  reference_no?: string;
  status?: string;
}

export const feeApiService = {
  async getFeeSettings(): Promise<FeeSettingsResponse> {
    const { data } = await apiClient.get<ApiEnvelope<FeeSettingsResponse>>(
      ENDPOINTS.FINANCE.FEE_SETTINGS
    );
    return data.data ?? { fee_collection_mode: 'term' };
  },

  async getMonthlyLedger(params?: {
    academic_year_id?: number;
    student_id?: number | string;
    receiptbook_id?: number;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.FEE_MONTHLY.MY_LEDGER,
      { params }
    );
    return data.data ?? {};
  },

  async getMonthlyReceipt(collectionId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.FEE_MONTHLY.MY_RECEIPT(collectionId)
    );
    return data.data ?? {};
  },

  async getTermLedger(params?: {
    academic_year_id?: number;
    student_id?: number | string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.FEE_TERM.MY_LEDGER,
      { params }
    );
    return data.data ?? {};
  },

  async getTermReceipt(collectionId: string | number): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.FEE_TERM.MY_RECEIPT(collectionId)
    );
    return data.data ?? {};
  },

  async getInvoices(params?: {
    student_id?: number | string;
    status?: string;
  }): Promise<FeeInvoiceItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<FeeInvoiceItem[]>>(
      ENDPOINTS.FINANCE.INVOICES,
      { params }
    );
    return data.data ?? [];
  },

  async getPayments(params?: { student_id?: number | string }): Promise<FeePaymentItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<FeePaymentItem[]>>(
      ENDPOINTS.FINANCE.PAYMENTS,
      { params }
    );
    return data.data ?? [];
  },

  async payInvoiceOnline(
    invoiceId: string | number,
    payload: { amount: number; payment_method: string; reference_no: string }
  ) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      ENDPOINTS.FINANCE.PAY_ONLINE(invoiceId),
      payload
    );
    return data.data;
  },

  async downloadReceiptPdf(endpointPath: string, filename = 'fee_receipt.pdf'): Promise<void> {
    const url = `${APP_CONFIG.apiBaseUrl}${endpointPath}`;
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
    if (campusId) headers['X-Campus-ID'] = campusId;

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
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
        dialogTitle: filename,
      });
      return;
    }

    await Linking.openURL(downloaded.uri);
  },
};
