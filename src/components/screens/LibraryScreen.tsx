import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Calendar,
  History,
  Info,
  X,
} from 'lucide-react-native';
import { AppHeader } from '@/components/ui/AppHeader';
import { CustomButton } from '@/components/ui/CustomButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorView } from '@/components/ui/ErrorView';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { SearchBar } from '@/components/ui/SearchBar';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { erpApi, studentService } from '@/services';
import { useAppStore } from '@/store/useAppStore';

type LibraryTab = 'issued' | 'catalog' | 'history' | 'fines';

export function LibraryScreen() {
  const unreadNotifications = useAppStore((s) => s.unreadNotifications);

  const [tab, setTab] = useState<LibraryTab>('issued');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [issued, setIssued] = useState<Record<string, unknown>[]>([]);
  const [history, setHistory] = useState<Record<string, unknown>[]>([]);
  const [fines, setFines] = useState<Record<string, unknown>[]>([]);
  const [catalog, setCatalog] = useState<Record<string, unknown>[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);

  // Copies modal
  const [selectedBook, setSelectedBook] = useState<Record<string, unknown> | null>(null);
  const [copies, setCopies] = useState<Record<string, unknown>[]>([]);
  const [loadingCopies, setLoadingCopies] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);

  const loadLibrary = useCallback(async () => {
    setError(null);
    try {
      if (DATA_SOURCE === 'MOCK') {
        const books = await studentService.getLibraryBooks('stu-aarav');
        setIssued(
          books
            .filter((b) => b.status === 'issued')
            .map((b) => ({
              id: b.id,
              title: b.title,
              author_name: b.author,
              isbn: b.isbn,
              issue_date: b.issueDate,
              due_date: b.dueDate,
              status: b.status,
            }))
        );
        setHistory(
          books
            .filter((b) => b.status === 'returned')
            .map((b) => ({
              id: b.id,
              title: b.title,
              author_name: b.author,
              issue_date: b.issueDate,
              due_date: b.dueDate,
              status: b.status,
            }))
        );
        setCatalog(
          books.map((b) => ({
            id: b.id,
            title: b.title,
            author_name: b.author,
            isbn: b.isbn,
            status: b.status,
          }))
        );
        setFines([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const [portal, policy] = await Promise.all([
        erpApi.library.getPortal(),
        erpApi.library.getSettings().catch(() => null),
      ]);
      setIssued(Array.isArray(portal.issued) ? portal.issued : []);
      setHistory(Array.isArray(portal.history) ? portal.history : []);
      setFines(Array.isArray(portal.pending_fines) ? portal.pending_fines : []);
      setCatalog(Array.isArray(portal.catalog) ? portal.catalog : []);
      setSettings(policy);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load library');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadLibrary();
  }, [loadLibrary]);

  const openBookCopies = async (book: Record<string, unknown>) => {
    setSelectedBook(book);
    if (DATA_SOURCE === 'MOCK') {
      setCopies([]);
      return;
    }
    setLoadingCopies(true);
    try {
      const list = await erpApi.library.getCopies(Number(book.id), 'available');
      setCopies(list);
    } catch {
      setCopies([]);
    } finally {
      setLoadingCopies(false);
    }
  };

  const activeList = useMemo(() => {
    const source =
      tab === 'issued'
        ? issued
        : tab === 'history'
          ? history
          : tab === 'fines'
            ? fines
            : catalog;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) => {
      const title = String(item.title ?? item.book_title ?? '').toLowerCase();
      const author = String(item.author_name ?? item.author ?? '').toLowerCase();
      const isbn = String(item.isbn ?? '').toLowerCase();
      const acc = String(item.accession_number ?? item.barcode ?? '').toLowerCase();
      return title.includes(q) || author.includes(q) || isbn.includes(q) || acc.includes(q);
    });
  }, [tab, issued, history, fines, catalog, search]);

  return (
    <View style={styles.root}>
      <AppHeader
        title="Library"
        subtitle="Issued books, catalog & fines"
        showBack
        unreadCount={unreadNotifications}
        onBackPress={() => router.back()}
        rightElement={
          settings ? (
            <TouchableOpacity style={styles.headerBtn} onPress={() => setShowPolicy(true)}>
              <Info size={18} color={BrandColors.white} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadLibrary();
            }}
          />
        }
      >
        {/* Summary KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiBox, { backgroundColor: '#EFF6FF' }]}>
            <Text style={[styles.kpiVal, { color: BrandColors.primary }]}>{issued.length}</Text>
            <Text style={styles.kpiLbl}>Issued</Text>
          </View>
          <View style={[styles.kpiBox, { backgroundColor: '#ECFDF5' }]}>
            <Text style={[styles.kpiVal, { color: BrandColors.success }]}>{history.length}</Text>
            <Text style={styles.kpiLbl}>Returned</Text>
          </View>
          <View style={[styles.kpiBox, { backgroundColor: '#FEE2E2' }]}>
            <Text style={[styles.kpiVal, { color: BrandColors.danger }]}>{fines.length}</Text>
            <Text style={styles.kpiLbl}>Fines</Text>
          </View>
          <View style={[styles.kpiBox, { backgroundColor: '#F3E8FF' }]}>
            <Text style={[styles.kpiVal, { color: '#7E22CE' }]}>{catalog.length}</Text>
            <Text style={styles.kpiLbl}>Catalog</Text>
          </View>
        </View>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search by title, author, ISBN, or accession no..."
        />

        {/* Tabs */}
        <View style={styles.tabRow}>
          {(
            [
              { key: 'issued', label: 'Issued' },
              { key: 'catalog', label: 'Catalog' },
              { key: 'history', label: 'History' },
              { key: 'fines', label: 'Fines' },
            ] as Array<{ key: LibraryTab; label: string }>
          ).map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setTab(t.key)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <LoadingSkeleton lines={4} />
        ) : error ? (
          <ErrorView message={error} onRetry={loadLibrary} />
        ) : activeList.length === 0 ? (
          <EmptyState
            title={`No ${tab} records`}
            description={
              tab === 'issued'
                ? 'You have no currently issued library books.'
                : tab === 'fines'
                  ? 'You have no pending library fines.'
                  : 'No matching library records found.'
            }
            icon={
              tab === 'history' ? (
                <History size={28} color={BrandColors.primary} />
              ) : tab === 'fines' ? (
                <AlertCircle size={28} color={BrandColors.primary} />
              ) : (
                <BookOpen size={28} color={BrandColors.primary} />
              )
            }
          />
        ) : (
          activeList.map((item, idx) => {
            const title = String(item.title ?? item.book_title ?? 'Book');
            const author = item.author_name ?? item.author;
            const status = String(item.status ?? (tab === 'fines' ? 'pending' : tab)).toUpperCase();
            const isCatalog = tab === 'catalog';
            const isFine = tab === 'fines';

            return (
              <TouchableOpacity
                key={String(item.id ?? idx)}
                activeOpacity={isCatalog ? 0.85 : 1}
                style={styles.card}
                onPress={() => isCatalog && openBookCopies(item)}
              >
                <View style={styles.cardTop}>
                  <View style={styles.bookIcon}>
                    <BookMarked size={16} color={BrandColors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{title}</Text>
                    {author ? <Text style={styles.metaText}>{String(author)}</Text> : null}
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      isFine && { backgroundColor: BrandColors.dangerSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        isFine && { color: BrandColors.danger },
                      ]}
                    >
                      {status}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  {item.accession_number ? (
                    <Text style={styles.metaText}>Acc: {String(item.accession_number)}</Text>
                  ) : null}
                  {item.isbn ? <Text style={styles.metaText}>ISBN: {String(item.isbn)}</Text> : null}
                  {item.issue_date ? (
                    <View style={styles.dateItem}>
                      <Calendar size={12} color={BrandColors.textSecondary} />
                      <Text style={styles.metaText}>Issued: {String(item.issue_date)}</Text>
                    </View>
                  ) : null}
                  {item.due_date ? (
                    <Text style={[styles.metaText, { color: BrandColors.primary, fontWeight: '600' }]}>
                      Due: {String(item.due_date)}
                    </Text>
                  ) : null}
                  {item.fine_amount != null && Number(item.fine_amount) > 0 ? (
                    <Text style={[styles.metaText, { color: BrandColors.danger, fontWeight: '700' }]}>
                      Fine: ₹{String(item.fine_amount)}
                    </Text>
                  ) : null}
                </View>

                {isCatalog ? (
                  <Text style={styles.tapHint}>Tap to view available copies & rack</Text>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Book Copies Modal */}
      <Modal
        visible={Boolean(selectedBook)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedBook(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>
                {String(selectedBook?.title ?? 'Book Copies')}
              </Text>
              <TouchableOpacity onPress={() => setSelectedBook(null)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            {loadingCopies ? (
              <LoadingSkeleton lines={2} />
            ) : copies.length === 0 ? (
              <Text style={styles.metaText}>No available copies found right now.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
                {copies.map((c, idx) => (
                  <View key={String(c.id ?? idx)} style={styles.copyRow}>
                    <Text style={styles.copyTitle}>
                      Acc: {String(c.accession_number ?? c.barcode ?? `#${c.id}`)}
                    </Text>
                    <Text style={styles.metaText}>
                      {c.rack_name ? `Rack: ${c.rack_name} • ` : ''}
                      {String(c.status ?? 'available').toUpperCase()}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
            <CustomButton title="Close" onPress={() => setSelectedBook(null)} />
          </View>
        </View>
      </Modal>

      {/* Library Policy Modal */}
      <Modal
        visible={showPolicy}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPolicy(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardTop}>
              <Text style={styles.modalTitle}>Library Policy</Text>
              <TouchableOpacity onPress={() => setShowPolicy(false)} hitSlop={8}>
                <X size={20} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
            {settings
              ? Object.entries(settings)
                  .filter(([, v]) => typeof v !== 'object' && v != null)
                  .map(([k, v]) => (
                    <View key={k} style={styles.policyRow}>
                      <Text style={styles.policyKey}>{k.replace(/_/g, ' ')}</Text>
                      <Text style={styles.policyVal}>{String(v)}</Text>
                    </View>
                  ))
              : null}
            <CustomButton title="Close" onPress={() => setShowPolicy(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.background },
  scroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxxl },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
  kpiVal: { fontSize: 17, fontWeight: '800' },
  kpiLbl: { fontSize: 11, fontWeight: '600', color: BrandColors.textSecondary },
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
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bookIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: BrandColors.primary },
  statusBadge: {
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  statusText: { fontSize: 10, fontWeight: '700', color: BrandColors.primary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  dateItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: BrandColors.textSecondary },
  tapHint: { fontSize: 11, color: BrandColors.primaryLight, fontWeight: '600' },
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
  modalTitle: { ...Typography.h3, color: BrandColors.primary, flex: 1 },
  copyRow: {
    backgroundColor: '#F6F9FD',
    borderRadius: Radius.sm,
    padding: 10,
    gap: 2,
  },
  copyTitle: { fontSize: 13, fontWeight: '700', color: BrandColors.primary },
  policyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: BrandColors.divider,
  },
  policyKey: {
    fontSize: 12,
    color: BrandColors.textSecondary,
    textTransform: 'capitalize',
    flex: 1,
  },
  policyVal: { fontSize: 12, fontWeight: '700', color: BrandColors.primary },
});
