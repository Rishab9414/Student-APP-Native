import { DownloadItem } from '@/types/common';

export const MOCK_DOWNLOADS: DownloadItem[] = [
  {
    id: 'dl-1',
    title: 'Academic Calendar 2026–27',
    category: 'Calendar',
    fileSize: '1.2 MB',
    uploadedOn: '2026-04-01',
    fileType: 'PDF',
    targetRoles: ['student', 'teacher', 'parent'],
  },
  {
    id: 'dl-2',
    title: 'Unit Test 2 Date Sheet & Syllabus',
    category: 'Examinations',
    fileSize: '840 KB',
    uploadedOn: '2026-12-09',
    fileType: 'PDF',
    targetRoles: ['student', 'teacher', 'parent'],
  },
  {
    id: 'dl-3',
    title: 'Class 8 Science Lab Manual',
    category: 'Study Material',
    fileSize: '3.4 MB',
    uploadedOn: '2026-08-15',
    fileType: 'PDF',
    targetRoles: ['student', 'teacher'],
  },
];
