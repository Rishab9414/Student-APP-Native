import { FeeOverview, PaymentHistoryItem } from '@/types/student';

export const MOCK_FEE_OVERVIEWS: FeeOverview[] = [
  {
    studentId: 'stu-aarav',
    academicYear: '2026–27',
    totalFee: 45000,
    paidAmount: 45000,
    pendingAmount: 0,
    dueDate: '2026-10-15',
    status: 'Paid',
    components: [
      { id: 'fc-1', title: 'Tuition Fee (Q1–Q3)', amount: 30000, status: 'paid' },
      { id: 'fc-2', title: 'Science Lab & Library Fee', amount: 6000, status: 'paid' },
      { id: 'fc-3', title: 'Transport Fee', amount: 9000, status: 'paid' },
    ],
  },
  {
    studentId: 'stu-ananya',
    academicYear: '2026–27',
    totalFee: 40000,
    paidAmount: 28000,
    pendingAmount: 12000,
    dueDate: '2026-12-20',
    status: 'Pending',
    components: [
      { id: 'fc-4', title: 'Tuition Fee (Q1–Q2)', amount: 22000, status: 'paid' },
      { id: 'fc-5', title: 'Activity & Smart Class Fee', amount: 6000, status: 'paid' },
      { id: 'fc-6', title: 'Tuition Fee (Q3)', amount: 12000, status: 'pending' },
    ],
  },
];

export const MOCK_PAYMENT_HISTORY: PaymentHistoryItem[] = [
  {
    id: 'pay-1',
    studentId: 'stu-aarav',
    receiptNo: 'RCPT-2026-0812',
    amount: 15000,
    paidOn: '2026-10-10',
    method: 'UPI (Demo)',
    status: 'Success',
    term: 'Term 3',
  },
  {
    id: 'pay-2',
    studentId: 'stu-aarav',
    receiptNo: 'RCPT-2026-0419',
    amount: 30000,
    paidOn: '2026-04-12',
    method: 'NetBanking (Demo)',
    status: 'Success',
    term: 'Term 1 & 2',
  },
  {
    id: 'pay-3',
    studentId: 'stu-ananya',
    receiptNo: 'RCPT-2026-0520',
    amount: 28000,
    paidOn: '2026-05-08',
    method: 'UPI (Demo)',
    status: 'Success',
    term: 'Term 1 & 2',
  },
];
