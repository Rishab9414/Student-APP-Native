import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Receipt,
  Wallet,
  X,
} from 'lucide-react-native';
import { ENDPOINTS } from '@/api/endpoints';
import { APP_CONFIG, DATA_SOURCE } from '@/config/environment';
import { AppHeader } from '@/components/ui/AppHeader';
import { ChildSelector } from '@/components/ui/ChildSelector';
import { SuccessModal } from '@/components/ui/ConfirmationModal';
import { CustomButton } from '@/components/ui/CustomButton';
import { CustomInput } from '@/components/ui/CustomInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { navigateToScreenKey } from '@/navigation/ScreenRegistry';
import { erpApi, feeService } from '@/services';
import {
  FeeCollectionMode,
  FeeInvoiceItem,
  FeePaymentItem,
} from '@/services/api/feeApiService';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

type FeeTab = 'ledger' | 'invoices' | 'receipts';

interface LedgerRowItem {
  id: string;
  title: string;
  gross: number;
  paid: number;
  fine: number;
  pending: number;
  status: string;
  dueDate?: string;
}

function formatINR(val: number) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`;
}

function extractLedgerRows(
  ledgerRoot: Record<string, unknown>,
  mode: FeeCollectionMode
): LedgerRowItem[] {
  const inner = (ledgerRoot.ledger as Record<string, unknown>) ?? ledgerRoot;
  const candidateArrays = [
    inner.months,
    inner.terms,
    inner.demands,
    inner.items,
    inner.records,
    ledgerRoot.demands,
    ledgerRoot.terms,
    ledgerRoot.months,
  ];
  const rawList = candidateArrays.find((a) => Array.isArray(a)) as
    | Record<string, unknown>[]
    | undefined;

  if (!rawList) return [];

  return rawList.map((row, idx) => {
    const gross = Number(
      row.net_principal_amount ??
        row.standard_amount ??
        row.adjusted_amount ??
        row.gross_amount ??
        row.total_amount ??
        row.amount ??
        0
    );
    const paid = Number(
      row.paid_principal_amount ??
        row.paid_amount ??
        row.collected_amount ??
        0
    );
    const fine = Number(row.fine_amount ?? row.fine ?? 0);
    const pending = Number(
      row.balance_amount ??
        row.pending_amount ??
        Math.max(0, gross + fine - paid)
    );
    const titleParts = [
      row.feecode_name ?? row.fee_head_name ?? row.title,
      row.term_name ?? row.month_name ?? row.month_label,
    ].filter(Boolean);
    const title =
      titleParts.length > 0
        ? titleParts.join(' — ')
        : mode === 'monthly'
          ? `Month ${idx + 1}`
          : `Term ${idx + 1}`;
    const status = String(
      row.status ?? (pending <= 0 ? 'paid' : paid > 0 ? 'partial' : 'pending')
    );

    return {
      id: String(row.id ?? row.demand_id ?? idx),
      title,
      gross,
      paid,
      fine,
      pending,
      status,
      dueDate: row.due_date ? String(row.due_date) : undefined,
    };
  });
}

function extractLedgerCollections(ledgerRoot: Record<string, unknown>): FeePaymentItem[] {
  const inner = (ledgerRoot.ledger as Record<string, unknown>) ?? ledgerRoot;
  const rawCols = Array.isArray(inner.collections)
    ? (inner.collections as Record<string, unknown>[])
    : [];

  return rawCols.map((c) => ({
    id: Number(c.id),
    collection_id: Number(c.id),
    receipt_no: c.receipt_no ? String(c.receipt_no) : undefined,
    amount: Number(c.paid_amount ?? c.net_payable ?? c.amount ?? 0),
    paid_at: String(c.paid_date ?? c.collected_at ?? ''),
    payment_mode: String(c.payment_mode ?? 'cash'),
    reference_no: c.reference_no ? String(c.reference_no) : undefined,
    status: c.is_cancelled ? 'cancelled' : 'paid',
  }));
}

export default function FeesScreen() {
  const { role, children, selectedChildId, switchChild } = useAuthStore();
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [tab, setTab] = useState<FeeTab>('ledger');
  const [feeMode, setFeeMode] = useState<FeeCollectionMode>('term');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [ledgerRows, setLedgerRows] = useState<LedgerRowItem[]>([]);
  const [invoices, setInvoices] = useState<FeeInvoiceItem[]>([]);
  const [payments, setPayments] = useState<FeePaymentItem[]>([]);

  // Pay Online modal
  const [payTarget, setPayTarget] = useState<FeeInvoiceItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [payRef, setPayRef] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  // Receipt detail modal
  const [receiptDetail, setReceiptDetail] = useState<Record<string, unknown> | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<FeePaymentItem | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const studentIdParam = role === 'parent' ? selectedChildId ?? undefined : undefined;

  const loadFees = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const sid = studentIdParam ?? 'stu-aarav';
        const [overview, history] = await Promise.all([
          feeService.getFeeDetails(sid),
          feeService.getPaymentHistory(sid),
        ]);
        setFeeMode('term');
        setLedgerRows(
          (overview?.components ?? []).map((c) => ({
            id: c.id,
            title: c.title,
            gross: c.amount,
            paid: c.status === 'paid' ? c.amount : 0,
            fine: 0,
            pending: c.status === 'paid' ? 0 : c.amount,
            status: c.status,
          }))
        );
        setPayments(
          history.map((p, i) => ({
            id: i + 1,
            receipt_no: p.receiptNo,
            amount: p.amount,
            paid_at: p.paidOn,
            payment_method: p.method,
            status: p.status,
          }))
        );
        setInvoices([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // Step 1: Check fee collection mode ("monthly" or "term")
      const settings = await erpApi.fees.getFeeSettings().catch(() => ({
        fee_collection_mode: 'term' as FeeCollectionMode,
      }));
      const mode: FeeCollectionMode =
        settings.fee_collection_mode === 'monthly' ? 'monthly' : 'term';
      setFeeMode(mode);

      // Step 2: Load matching ledger + invoices + payments
      const [ledgerData, invoiceList, paymentList] = await Promise.all([
        mode === 'monthly'
          ? erpApi.fees.getMonthlyLedger({ student_id: studentIdParam }).catch(() => ({}))
          : erpApi.fees.getTermLedger({ student_id: studentIdParam }).catch(() => ({})),
        erpApi.fees.getInvoices({ student_id: studentIdParam }).catch(() => []),
        erpApi.fees.getPayments({ student_id: studentIdParam }).catch(() => []),
      ]);

      setLedgerRows(extractLedgerRows(ledgerData, mode));
      setInvoices(invoiceList);
      const ledgerReceipts = extractLedgerCollections(ledgerData);
      setPayments(ledgerReceipts.length > 0 ? ledgerReceipts : paymentList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fee details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentIdParam]);

  useEffect(() => {
    setLoading(true);
    loadFees();
  }, [loadFees]);

  const totals = useMemo(() => {
    if (ledgerRows.length > 0) {
      return ledgerRows.reduce(
        (acc, r) => ({
          gross: acc.gross + r.gross,
          paid: acc.paid + r.paid,
          pending: acc.pending + r.pending,
        }),
        { gross: 0, paid: 0, pending: 0 }
      );
    }
    return invoices.reduce(
      (acc, inv) => {
        const pend =
          inv.pending_amount ?? Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount));
        return {
          gross: acc.gross + Number(inv.total_amount || 0),
          paid: acc.paid + Number(inv.paid_amount || 0),
          pending: acc.pending + pend,
        };
      },
      { gross: 0, paid: 0, pending: 0 }
    );
  }, [ledgerRows, invoices]);

  const handleOpenPayModal = (inv: FeeInvoiceItem) => {
    const due =
      inv.pending_amount ?? Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount));
    setPayTarget(inv);
    setPayAmount(String(due));
    setPayMethod('upi');
    setPayRef(`UPI-${Date.now().toString().slice(-8)}`);
  };

  const handlePayOnline = async () => {
    if (!payTarget) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    setSubmittingPay(true);
    try {
      await erpApi.fees.payInvoiceOnline(payTarget.id, {
        amount: amt,
        payment_method: payMethod,
        reference_no: payRef.trim() || `REF-${Date.now()}`,
      });
      setPayTarget(null);
      setSuccessMsg(`Payment of ${formatINR(amt)} recorded successfully.`);
      loadFees();
    } catch (err) {
      Alert.alert(
        'Payment Error',
        err instanceof Error ? err.message : 'Unable to process online payment.'
      );
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleViewReceipt = async (payment: FeePaymentItem) => {
    const cid = payment.collection_id ?? payment.id;
    try {
      const detail =
        feeMode === 'monthly'
          ? await erpApi.fees.getMonthlyReceipt(cid)
          : await erpApi.fees.getTermReceipt(cid);
      setReceiptPayment(payment);
      setReceiptDetail(detail);
    } catch (err) {
      Alert.alert(
        'Receipt Error',
        err instanceof Error ? err.message : 'Unable to load receipt details.'
      );
    }
  };

  const handleDownloadPdf = async (payment: FeePaymentItem) => {
    try {
      const path =
        feeMode === 'term' && payment.collection_id
          ? ENDPOINTS.FEE_TERM.MY_RECEIPT_PDF(payment.collection_id)
          : ENDPOINTS.FINANCE.PAYMENT_RECEIPT_PDF(payment.id);
      await erpApi.fees.downloadReceiptPdf(
        path,
        `${payment.receipt_no ?? `receipt_${payment.id}`}.pdf`
      );
    } catch (err) {
      Alert.alert(
        'Download Error',
        err instanceof Error ? err.message : 'Unable to download receipt PDF.'
      );
    }
  };

  if (role === 'teacher') {
    return (
      <View style={styles.root}>
        <AppHeader title="Fees" unreadCount={unreadNotifications} />
        <View style={{ padding: Spacing.lg }}>
          <EmptyState
            title="Student & Parent Module"
            description="Fee ledger, invoices, and online payments are available for Student and Parent logins."
            icon={<Wallet size={28} color={BrandColors.primary} />}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AppHeader
        title="Fees & Payments"
        subtitle={feeMode === 'monthly' ? 'Monthly Fee Mode' : 'Term-Wise Fee Mode'}
        unreadCount={unreadNotifications}
        onNotificationPress={() => navigateToScreenKey('notifications')}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFees();
            }}
          />
        }
      >
        {role === 'parent' ? (
          <ChildSelector
            childrenList={children}
            selectedChildId={selectedChildId}
            onSelectChild={switchChild}
          />
        ) : null}

        {/* Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Text style={styles.summaryHeading}>Fee Overview</Text>
            <View style={styles.modeBadge}>
              <Text style={styles.modeBadgeText}>
                {feeMode === 'monthly' ? 'MONTHLY' : 'TERM-WISE'}
              </Text>
            </View>
          </View>
          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Total</Text>
              <Text style={styles.kpiValue}>{formatINR(totals.gross)}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Paid</Text>
              <Text style={[styles.kpiValue, { color: BrandColors.success }]}>
                {formatINR(totals.paid)}
              </Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Pending</Text>
              <Text
                style={[
                  styles.kpiValue,
                  { color: totals.pending > 0 ? BrandColors.danger : BrandColors.success },
                ]}
              >
                {formatINR(totals.pending)}
              </Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabRow}>
          {(['ledger', 'invoices', 'receipts'] as FeeTab[]).map((t) => {
            const active = tab === t;
            return (
              <TouchableOpacity
                key={t}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setTab(t)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t === 'ledger'
                    ? feeMode === 'monthly'
                      ? 'Monthly'
                      : 'Term Ledger'
                    : t === 'invoices'
                      ? `Invoices (${invoices.length})`
                      : `Receipts (${payments.length})`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadFees} />
        ) : tab === 'ledger' ? (
          ledgerRows.length === 0 ? (
            <EmptyState
              title="No fee ledger items"
              description={`No ${feeMode} fee demands found for this academic year.`}
              icon={<Wallet size={28} color={BrandColors.primary} />}
            />
          ) : (
            ledgerRows.map((row) => {
              const isPaid = row.pending <= 0 || row.status.toLowerCase() === 'paid';
              return (
                <View key={row.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{row.title}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isPaid
                            ? BrandColors.successSoft
                            : BrandColors.warningSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isPaid ? BrandColors.success : BrandColors.warning },
                        ]}
                      >
                        {row.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.amountRow}>
                    <Text style={styles.metaText}>Gross: {formatINR(row.gross)}</Text>
                    <Text style={styles.metaText}>Paid: {formatINR(row.paid)}</Text>
                    {row.fine > 0 ? (
                      <Text style={[styles.metaText, { color: BrandColors.danger }]}>
                        Fine: {formatINR(row.fine)}
                      </Text>
                    ) : null}
                  </View>
                  {row.pending > 0 ? (
                    <Text style={[styles.pendingText]}>
                      Pending Balance: {formatINR(row.pending)}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )
        ) : tab === 'invoices' ? (
          invoices.length === 0 ? (
            <EmptyState
              title="No invoices"
              description="All fee invoices will appear here."
              icon={<FileText size={28} color={BrandColors.primary} />}
            />
          ) : (
            invoices.map((inv) => {
              const due =
                inv.pending_amount ??
                Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount));
              const isPaid = due <= 0 || inv.status === 'paid';
              return (
                <View key={inv.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {inv.invoice_no ?? inv.title ?? `Invoice #${inv.id}`}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isPaid
                            ? BrandColors.successSoft
                            : BrandColors.dangerSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: isPaid ? BrandColors.success : BrandColors.danger },
                        ]}
                      >
                        {inv.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.amountRow}>
                    <Text style={styles.metaText}>Total: {formatINR(inv.total_amount)}</Text>
                    <Text style={styles.metaText}>Paid: {formatINR(inv.paid_amount)}</Text>
                    {inv.due_date ? (
                      <Text style={styles.metaText}>Due: {inv.due_date}</Text>
                    ) : null}
                  </View>
                  {!isPaid ? (
                    <CustomButton
                      title={`Pay Online (${formatINR(due)})`}
                      onPress={() => handleOpenPayModal(inv)}
                      icon={<CreditCard size={16} color={BrandColors.white} />}
                      style={{ marginTop: 4 }}
                    />
                  ) : null}
                </View>
              );
            })
          )
        ) : payments.length === 0 ? (
          <EmptyState
            title="No payment receipts"
            description="Completed fee payments and receipts will appear here."
            icon={<Receipt size={28} color={BrandColors.primary} />}
          />
        ) : (
          payments.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>
                  {p.receipt_no ?? `Receipt #${p.id}`}
                </Text>
                <Text style={styles.paidAmount}>{formatINR(p.amount)}</Text>
              </View>
              <Text style={styles.metaText}>
                {p.paid_at ?? p.payment_date ?? ''} • {p.payment_method ?? p.payment_mode ?? 'Online'}
              </Text>
              <View style={styles.receiptActions}>
                <TouchableOpacity
                  style={styles.smallBtn}
                  onPress={() => handleViewReceipt(p)}
                >
                  <Receipt size={14} color={BrandColors.primary} />
                  <Text style={styles.smallBtnText}>View Receipt</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.smallBtn}
                  onPress={() => handleDownloadPdf(p)}
                >
                  <Download size={14} color={BrandColors.primary} />
                  <Text style={styles.smallBtnText}>Download PDF</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Pay Online Modal */}
      <Modal
        visible={Boolean(payTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Pay Invoice Online</Text>
              <TouchableOpacity onPress={() => setPayTarget(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.metaText}>
              {payTarget?.invoice_no ?? `Invoice #${payTarget?.id}`}
            </Text>

            <CustomInput
              label="Amount (₹)"
              keyboardType="numeric"
              value={payAmount}
              onChangeText={setPayAmount}
            />

            <View style={styles.methodRow}>
              {(['upi', 'card', 'netbanking'] as const).map((m) => {
                const active = payMethod === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.methodChip, active && styles.methodChipActive]}
                    onPress={() => setPayMethod(m)}
                  >
                    <Text style={[styles.methodText, active && styles.methodTextActive]}>
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <CustomInput
              label="Reference No."
              value={payRef}
              onChangeText={setPayRef}
              placeholder="UPI-123456789"
            />

            <View style={styles.modalActions}>
              <CustomButton
                title="Cancel"
                variant="outline"
                onPress={() => setPayTarget(null)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title="Pay Now"
                onPress={handlePayOnline}
                loading={submittingPay}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Receipt Detail Modal */}
      <Modal
        visible={Boolean(receiptDetail)}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptDetail(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '88%', maxWidth: 420, alignSelf: 'center', width: '100%' }]}>
            <View style={styles.cardTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={styles.receiptHeaderIcon}>
                  <Receipt size={17} color={BrandColors.primary} />
                </View>
                <Text style={styles.modalTitle}>Fee Receipt</Text>
              </View>
              <TouchableOpacity onPress={() => setReceiptDetail(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {receiptDetail ? (() => {
              const r = receiptDetail;
              const schoolObj = (r.school as Record<string, unknown>) ?? {};
              const studentObj = (r.student as Record<string, unknown>) ?? {};
              const schoolName = String(
                schoolObj.name ?? schoolObj.school_name ?? r.school_name ?? APP_CONFIG.schoolName
              );
              const academicYear = String(
                r.academic_year_name ?? r.academic_year ?? APP_CONFIG.academicYear
              );
              const receiptNo = String(
                r.receipt_no ?? receiptPayment?.receipt_no ?? `RCPT-${receiptPayment?.id ?? ''}`
              );
              const paidDate = String(
                r.paid_date ?? r.payment_date ?? r.collected_at ?? r.paid_at ?? receiptPayment?.paid_at ?? '-'
              );
              const paymentMode = String(
                r.payment_mode ?? r.payment_method ?? receiptPayment?.payment_mode ?? 'Online'
              ).toUpperCase();
              const refNo = r.reference_no ?? r.transaction_ref ?? receiptPayment?.reference_no;

              const studentName = String(
                studentObj.full_name ??
                  r.student_name ??
                  (([studentObj.first_name ?? r.first_name, studentObj.last_name ?? r.last_name]
                    .filter(Boolean)
                    .join(' ')) ||
                    'Student')
              );
              const admissionNo = String(
                studentObj.admission_no ?? r.admission_no ?? '-'
              );
              const className = String(studentObj.class_name ?? r.class_name ?? '');
              const sectionName = String(studentObj.section_name ?? r.section_name ?? '');
              const classDisplay = [className, sectionName].filter(Boolean).join(' - ') || '-';

              const rawPeriods =
                (Array.isArray(r.months_paid) ? r.months_paid : null) ??
                (Array.isArray(r.months) ? r.months : null) ??
                (Array.isArray(r.terms) ? r.terms : null) ??
                (Array.isArray(r.month_names) ? r.month_names : null) ??
                [];
              const periodLabels = rawPeriods.map((p) =>
                typeof p === 'object' && p !== null
                  ? String(
                      (p as Record<string, unknown>).month_name ??
                        (p as Record<string, unknown>).term_name ??
                        (p as Record<string, unknown>).name ??
                        ''
                    )
                  : String(p)
              ).filter(Boolean);

              const lineItems =
                (Array.isArray(r.items) ? r.items : null) ??
                (Array.isArray(r.line_items) ? r.line_items : null) ??
                (Array.isArray(r.heads) ? r.heads : null) ??
                [];

              const grossAmt = Number(r.gross_amount ?? r.total_amount ?? 0);
              const fineAmt = Number(r.fine_amount ?? 0);
              const discountAmt = Number(r.discount_amount ?? r.concession_amount ?? 0);
              const paidAmt = Number(
                r.paid_amount ?? r.net_payable ?? r.net_amount ?? r.amount ?? receiptPayment?.amount ?? 0
              );

              return (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                  {/* School & Status Banner */}
                  <View style={styles.rcptBanner}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rcptSchoolName}>{schoolName}</Text>
                      <Text style={styles.rcptSubText}>Session: {academicYear}</Text>
                    </View>
                    <View style={styles.rcptPaidPill}>
                      <CheckCircle2 size={13} color={BrandColors.success} />
                      <Text style={styles.rcptPaidText}>PAID</Text>
                    </View>
                  </View>

                  {/* Receipt No & Date */}
                  <View style={styles.rcptMetaGrid}>
                    <View style={styles.rcptMetaBox}>
                      <Text style={styles.rcptMetaLbl}>Receipt No.</Text>
                      <Text style={styles.rcptMetaVal}>{receiptNo}</Text>
                    </View>
                    <View style={styles.rcptMetaBox}>
                      <Text style={styles.rcptMetaLbl}>Payment Date</Text>
                      <Text style={styles.rcptMetaVal}>{paidDate}</Text>
                    </View>
                  </View>

                  {/* Student Info */}
                  <View style={styles.rcptSection}>
                    <Text style={styles.rcptSectionTitle}>Student Details</Text>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Student Name</Text>
                      <Text style={styles.receiptVal}>{studentName}</Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptKey}>Admission No.</Text>
                      <Text style={styles.receiptVal}>{admissionNo}</Text>
                    </View>
                    <View style={[styles.receiptRow, { borderBottomWidth: 0 }]}>
                      <Text style={styles.receiptKey}>Class & Section</Text>
                      <Text style={styles.receiptVal}>{classDisplay}</Text>
                    </View>
                  </View>

                  {/* Months / Terms Paid */}
                  {periodLabels.length > 0 ? (
                    <View style={styles.rcptSection}>
                      <Text style={styles.rcptSectionTitle}>
                        {feeMode === 'monthly' ? 'Months Covered' : 'Terms Covered'}
                      </Text>
                      <View style={styles.rcptPeriodRow}>
                        {periodLabels.map((lbl, i) => (
                          <View key={`${lbl}-${i}`} style={styles.rcptPeriodPill}>
                            <Text style={styles.rcptPeriodText}>{lbl}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* Fee Breakdown */}
                  {lineItems.length > 0 ? (
                    <View style={styles.rcptSection}>
                      <Text style={styles.rcptSectionTitle}>Fee Breakdown</Text>
                      {lineItems.map((it, idx) => {
                        const row = it as Record<string, unknown>;
                        const headName = String(
                          row.fee_head_name ?? row.head_name ?? row.name ?? row.title ?? `Fee Item ${idx + 1}`
                        );
                        const amt = Number(row.paid_amount ?? row.net_amount ?? row.amount ?? 0);
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.receiptRow,
                              idx === lineItems.length - 1 && { borderBottomWidth: 0 },
                            ]}
                          >
                            <Text style={styles.receiptKey}>{headName}</Text>
                            <Text style={styles.receiptVal}>{formatINR(amt)}</Text>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* Payment Summary */}
                  <View style={styles.rcptTotalBox}>
                    {grossAmt > 0 ? (
                      <View style={styles.rcptTotalRow}>
                        <Text style={styles.rcptTotalLbl}>Gross Amount</Text>
                        <Text style={styles.rcptTotalSubVal}>{formatINR(grossAmt)}</Text>
                      </View>
                    ) : null}
                    {fineAmt > 0 ? (
                      <View style={styles.rcptTotalRow}>
                        <Text style={styles.rcptTotalLbl}>Late Fine</Text>
                        <Text style={[styles.rcptTotalSubVal, { color: BrandColors.warning }]}>
                          +{formatINR(fineAmt)}
                        </Text>
                      </View>
                    ) : null}
                    {discountAmt > 0 ? (
                      <View style={styles.rcptTotalRow}>
                        <Text style={styles.rcptTotalLbl}>Concession / Discount</Text>
                        <Text style={[styles.rcptTotalSubVal, { color: BrandColors.success }]}>
                          -{formatINR(discountAmt)}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.rcptDivider} />
                    <View style={styles.rcptTotalRow}>
                      <Text style={styles.rcptGrandLbl}>Total Paid</Text>
                      <Text style={styles.rcptGrandVal}>{formatINR(paidAmt)}</Text>
                    </View>
                    <Text style={styles.rcptModeNote}>
                      Paid via {paymentMode}
                      {refNo ? ` • Ref: ${String(refNo)}` : ''}
                    </Text>
                  </View>
                </ScrollView>
              );
            })() : null}

            <View style={styles.modalActions}>
              {receiptPayment ? (
                <CustomButton
                  title="Download PDF"
                  variant="outline"
                  onPress={() => handleDownloadPdf(receiptPayment)}
                  icon={<Download size={15} color={BrandColors.primary} />}
                  style={{ flex: 1 }}
                />
              ) : null}
              <CustomButton
                title="Close"
                onPress={() => setReceiptDetail(null)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <SuccessModal
        visible={Boolean(successMsg)}
        title="Payment Successful"
        message={successMsg ?? ''}
        onClose={() => setSuccessMsg(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxxl },
  summaryCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryHeading: { ...Typography.subtitle, color: BrandColors.primary },
  modeBadge: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  modeBadgeText: { fontSize: 10.5, fontWeight: '700', color: BrandColors.primary },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: '#F6F9FD',
    borderRadius: Radius.md,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  kpiLabel: { fontSize: 11, color: BrandColors.textSecondary, fontWeight: '600' },
  kpiValue: { fontSize: 15, fontWeight: '800', color: BrandColors.primary },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: BrandColors.card,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
    ...Shadows.card,
  },
  tabPill: { flex: 1, paddingVertical: 9, borderRadius: Radius.sm, alignItems: 'center' },
  tabPillActive: { backgroundColor: BrandColors.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: BrandColors.textSecondary },
  tabTextActive: { color: BrandColors.white },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 8,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: BrandColors.primary, flex: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.xs },
  statusText: { fontSize: 10, fontWeight: '700' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  pendingText: { fontSize: 12.5, fontWeight: '700', color: BrandColors.danger },
  paidAmount: { fontSize: 15, fontWeight: '800', color: BrandColors.success },
  receiptActions: { flexDirection: 'row', gap: 8, paddingTop: 2 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  modalOverlay: {
    flex: 1,
    backgroundColor: BrandColors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modalTitle: { ...Typography.h3, color: BrandColors.primary },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: BrandColors.border,
    borderRadius: Radius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  methodChipActive: { backgroundColor: BrandColors.primary, borderColor: BrandColors.primary },
  methodText: { fontSize: 11.5, fontWeight: '600', color: BrandColors.primary },
  methodTextActive: { color: BrandColors.white },
  modalActions: { flexDirection: 'row', gap: Spacing.md },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
  },
  receiptKey: {
    fontSize: 12,
    color: BrandColors.textSecondary,
    textTransform: 'capitalize',
    flex: 1,
  },
  receiptVal: { fontSize: 12.5, fontWeight: '600', color: BrandColors.primary, flex: 1, textAlign: 'right' },
  receiptHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rcptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.primarySoft,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
  },
  rcptSchoolName: { fontSize: 14.5, fontWeight: '800', color: BrandColors.primary },
  rcptSubText: { fontSize: 12, color: BrandColors.textSecondary, marginTop: 2 },
  rcptPaidPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  rcptPaidText: { fontSize: 11, fontWeight: '800', color: BrandColors.success },
  rcptMetaGrid: { flexDirection: 'row', gap: 8 },
  rcptMetaBox: {
    flex: 1,
    backgroundColor: BrandColors.background,
    borderRadius: Radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: BrandColors.divider,
  },
  rcptMetaLbl: { fontSize: 11, color: BrandColors.textSecondary },
  rcptMetaVal: { fontSize: 13, fontWeight: '700', color: BrandColors.primary, marginTop: 2 },
  rcptSection: {
    backgroundColor: BrandColors.background,
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.divider,
    gap: 4,
  },
  rcptSectionTitle: { fontSize: 12, fontWeight: '700', color: BrandColors.textSecondary, marginBottom: 4 },
  rcptPeriodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rcptPeriodPill: {
    backgroundColor: BrandColors.card,
    borderWidth: 1,
    borderColor: BrandColors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  rcptPeriodText: { fontSize: 12, fontWeight: '600', color: BrandColors.primary },
  rcptTotalBox: {
    backgroundColor: '#F6F9FD',
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: BrandColors.border,
    gap: 6,
  },
  rcptTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rcptTotalLbl: { fontSize: 12.5, color: BrandColors.textSecondary },
  rcptTotalSubVal: { fontSize: 12.5, fontWeight: '600', color: BrandColors.primary },
  rcptDivider: { height: 1, backgroundColor: BrandColors.border, marginVertical: 2 },
  rcptGrandLbl: { fontSize: 14.5, fontWeight: '800', color: BrandColors.primary },
  rcptGrandVal: { fontSize: 17, fontWeight: '800', color: BrandColors.success },
  rcptModeNote: { fontSize: 11.5, color: BrandColors.textSecondary, marginTop: 2 },
});
