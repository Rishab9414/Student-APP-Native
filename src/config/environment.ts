export type DataSource = 'MOCK' | 'API';

export const DATA_SOURCE: DataSource =
  process.env.EXPO_PUBLIC_DATA_SOURCE === 'MOCK' ? 'MOCK' : 'API';

export const APP_CONFIG = {
  appName: 'GyanTutor',
  tagline: 'Learn • Practice • Excel',
  schoolName: 'GyanTutor Public School',
  academicYear: '2026–27',
  version: '1.0.0',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.gyantutor.in/api/v1/erp',
  apiTimeoutMs: 15000,
  mockDelayMs: 250,
} as const;
