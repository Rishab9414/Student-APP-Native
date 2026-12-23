import { delay, getMockState, persistMockMutations } from '@/services/mock/storage';
import { PaymentHistoryItem } from '@/types/student';

export const feeMockService = {
  async getFeeDetails(studentId: string) {
    await delay(150);
    return getMockState().feeOverviews.find((f) => f.studentId === studentId) ?? null;
  },

  async getPaymentHistory(studentId: string) {
    await delay(150);
    return getMockState().paymentHistory.filter((p) => p.studentId === studentId);
  },

  async simulateFeePayment(studentId: string, amount: number, method: string): Promise<PaymentHistoryItem> {
    await delay(300);
    const state = getMockState();
    const overview = state.feeOverviews.find((f) => f.studentId === studentId);
    if (overview) {
      overview.paidAmount += amount;
      overview.pendingAmount = Math.max(0, overview.pendingAmount - amount);
      overview.status = overview.pendingAmount === 0 ? 'Paid' : 'Partial';
      overview.components.forEach((c) => {
        if (overview.pendingAmount === 0) c.status = 'paid';
      });
    }
    const child = state.children.find((c) => c.id === studentId);
    if (child && overview) {
      child.feeStatus = overview.status;
    }

    const receipt: PaymentHistoryItem = {
      id: `pay-${Date.now()}`,
      studentId,
      receiptNo: `RCPT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      amount,
      paidOn: new Date().toISOString().split('T')[0],
      method: `${method} (Demo Simulation)`,
      status: 'Success',
      term: 'Q3 Demo Payment',
    };
    state.paymentHistory.unshift(receipt);
    await persistMockMutations();
    return receipt;
  },
};
