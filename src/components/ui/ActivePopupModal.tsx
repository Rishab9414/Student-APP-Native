import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import {
  Cake,
  ChevronLeft,
  ChevronRight,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react-native';
import { BrandColors, Radius, Shadows, Spacing } from '@/constants/theme';
import { erpApi } from '@/services';
import { ActivePopupItem, PopupMediaItem } from '@/services/api/popupApiService';

interface ActivePopupModalProps {
  popups: ActivePopupItem[];
  onDismissCurrent: (popupId: string | number) => void;
  onDismissAll: () => void;
}

export function ActivePopupModal({
  popups,
  onDismissCurrent,
  onDismissAll,
}: ActivePopupModalProps) {
  const currentPopup = popups[0] ?? null;
  const [slideIndex, setSlideIndex] = useState(0);
  const [authHeaders, setAuthHeaders] = useState<Record<string, string>>({});
  const [webBlobMap, setWebBlobMap] = useState<Record<string, string>>({});
  const [loadingWebMedia, setLoadingWebMedia] = useState(false);
  const [openingVideo, setOpeningVideo] = useState(false);

  const slides: PopupMediaItem[] = useMemo(() => {
    if (!currentPopup) return [];
    if (Array.isArray(currentPopup.media_items) && currentPopup.media_items.length > 0) {
      return currentPopup.media_items.filter((m) => Boolean(m?.media_path));
    }
    if (currentPopup.media_path) {
      return [
        {
          media_type: currentPopup.media_type ?? 'image',
          media_path: currentPopup.media_path,
        },
      ];
    }
    return [];
  }, [currentPopup]);

  useEffect(() => {
    setSlideIndex(0);
  }, [currentPopup?.id]);

  useEffect(() => {
    let active = true;
    erpApi.popups.getAuthHeaders().then((h) => {
      if (active) setAuthHeaders(h);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentSlide = slides[slideIndex] ?? null;

  // On web, fetch authenticated media as a Blob URL so <img> and <video> include Bearer token
  useEffect(() => {
    if (Platform.OS !== 'web' || !currentSlide?.media_path) return;
    const path = currentSlide.media_path;
    if (webBlobMap[path]) return;

    let cancelled = false;
    setLoadingWebMedia(true);
    (async () => {
      try {
        const headers =
          Object.keys(authHeaders).length > 0
            ? authHeaders
            : await erpApi.popups.getAuthHeaders();
        const url = erpApi.popups.getMediaDownloadUrl(path);
        const res = await fetch(url, { headers });
        if (!res.ok) return;
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setWebBlobMap((prev) => ({ ...prev, [path]: objectUrl }));
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        // Fallback to direct URL
      } finally {
        if (!cancelled) setLoadingWebMedia(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentSlide?.media_path, authHeaders, webBlobMap]);

  if (!currentPopup) return null;

  const isBirthday = String(currentPopup.popup_type).toLowerCase() === 'birthday';
  const hasMultipleSlides = slides.length > 1;
  const hasMorePopups = popups.length > 1;

  const handleOpenNativeVideo = async (path: string) => {
    setOpeningVideo(true);
    try {
      await erpApi.popups.openVideoOnNative(path);
    } catch (e: unknown) {
      Alert.alert('Video Error', e instanceof Error ? e.message : 'Unable to open video.');
    } finally {
      setOpeningVideo(false);
    }
  };

  const renderSlideMedia = () => {
    if (!currentSlide) return null;
    const mediaType = String(currentSlide.media_type ?? 'image').toLowerCase();
    const rawUrl = erpApi.popups.getMediaDownloadUrl(currentSlide.media_path);
    const webUrl = webBlobMap[currentSlide.media_path] ?? rawUrl;

    if (mediaType === 'video') {
      if (Platform.OS === 'web') {
        if (loadingWebMedia && !webBlobMap[currentSlide.media_path]) {
          return (
            <View style={styles.mediaLoader}>
              <ActivityIndicator size="small" color={BrandColors.primary} />
            </View>
          );
        }
        return (
          <View style={styles.videoWrap}>
            {React.createElement('video', {
              src: webUrl,
              controls: true,
              playsInline: true,
              style: {
                width: '100%',
                height: 210,
                borderRadius: 12,
                backgroundColor: '#000',
                objectFit: 'contain',
              },
            })}
          </View>
        );
      }

      return (
        <TouchableOpacity
          style={styles.nativeVideoCard}
          activeOpacity={0.85}
          onPress={() => handleOpenNativeVideo(currentSlide.media_path)}
          disabled={openingVideo}
        >
          {openingVideo ? (
            <ActivityIndicator size="large" color={BrandColors.white} />
          ) : (
            <PlayCircle size={48} color={BrandColors.white} />
          )}
          <Text style={styles.nativeVideoText}>
            {openingVideo ? 'Loading video...' : 'Tap to Play Video'}
          </Text>
        </TouchableOpacity>
      );
    }

    // image or gif (expo-image supports animated GIFs and custom headers)
    if (Platform.OS === 'web' && loadingWebMedia && !webBlobMap[currentSlide.media_path]) {
      return (
        <View style={styles.mediaLoader}>
          <ActivityIndicator size="small" color={BrandColors.primary} />
        </View>
      );
    }

    return (
      <Image
        source={
          Platform.OS === 'web'
            ? { uri: webUrl }
            : { uri: rawUrl, headers: authHeaders }
        }
        style={styles.mediaImage}
        contentFit="contain"
        transition={200}
      />
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismissAll}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Top Header */}
          <View style={styles.headerRow}>
            <View style={[styles.typeBadge, isBirthday && styles.birthdayBadge]}>
              {isBirthday ? (
                <Cake size={13} color={BrandColors.warning} />
              ) : (
                <Sparkles size={13} color={BrandColors.primary} />
              )}
              <Text style={[styles.typeBadgeText, isBirthday && { color: BrandColors.warning }]}>
                {isBirthday ? 'Birthday Wishes' : 'Announcement'}
              </Text>
            </View>

            <View style={styles.headerRight}>
              {hasMorePopups ? (
                <Text style={styles.queueCountText}>1 of {popups.length}</Text>
              ) : null}
              <TouchableOpacity
                onPress={() => onDismissCurrent(currentPopup.id)}
                hitSlop={10}
                style={styles.closeBtn}
              >
                <X size={18} color={BrandColors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            style={{ maxHeight: 460 }}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>{currentPopup.title}</Text>

            {/* Media Carousel */}
            {slides.length > 0 ? (
              <View style={styles.carouselWrap}>
                {renderSlideMedia()}

                {hasMultipleSlides ? (
                  <>
                    <View style={styles.slideControls}>
                      <TouchableOpacity
                        style={[styles.arrowBtn, slideIndex === 0 && styles.arrowBtnDisabled]}
                        disabled={slideIndex === 0}
                        onPress={() => setSlideIndex((i) => Math.max(0, i - 1))}
                      >
                        <ChevronLeft
                          size={18}
                          color={slideIndex === 0 ? BrandColors.textMuted : BrandColors.primary}
                        />
                      </TouchableOpacity>

                      <View style={styles.dotsRow}>
                        {slides.map((_, idx) => (
                          <TouchableOpacity
                            key={idx}
                            onPress={() => setSlideIndex(idx)}
                            style={[styles.dot, idx === slideIndex && styles.dotActive]}
                          />
                        ))}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.arrowBtn,
                          slideIndex === slides.length - 1 && styles.arrowBtnDisabled,
                        ]}
                        disabled={slideIndex === slides.length - 1}
                        onPress={() =>
                          setSlideIndex((i) => Math.min(slides.length - 1, i + 1))
                        }
                      >
                        <ChevronRight
                          size={18}
                          color={
                            slideIndex === slides.length - 1
                              ? BrandColors.textMuted
                              : BrandColors.primary
                          }
                        />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.slideCounter}>
                      Slide {slideIndex + 1} / {slides.length}
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}

            {currentPopup.message ? (
              <Text style={styles.message}>{currentPopup.message}</Text>
            ) : null}
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footerRow}>
            {hasMorePopups ? (
              <TouchableOpacity style={styles.skipAllBtn} onPress={onDismissAll}>
                <Text style={styles.skipAllText}>Dismiss All</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onDismissCurrent(currentPopup.id)}
            >
              <Text style={styles.primaryBtnText}>
                {hasMorePopups ? 'Next' : 'Got It'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: BrandColors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: BrandColors.card,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.elevated,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BrandColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  birthdayBadge: {
    backgroundColor: BrandColors.warningSoft,
  },
  typeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  queueCountText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: BrandColors.textMuted,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: BrandColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContent: {
    gap: Spacing.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: BrandColors.primary,
    lineHeight: 24,
  },
  carouselWrap: {
    gap: 8,
  },
  mediaImage: {
    width: '100%',
    height: 210,
    borderRadius: Radius.md,
    backgroundColor: '#F3F6FB',
  },
  mediaLoader: {
    width: '100%',
    height: 210,
    borderRadius: Radius.md,
    backgroundColor: '#F3F6FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoWrap: {
    width: '100%',
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  nativeVideoCard: {
    width: '100%',
    height: 210,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nativeVideoText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BrandColors.white,
  },
  slideControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BrandColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtnDisabled: {
    backgroundColor: BrandColors.background,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: BrandColors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: BrandColors.primary,
  },
  slideCounter: {
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    color: BrandColors.textMuted,
  },
  message: {
    fontSize: 14,
    color: BrandColors.text,
    lineHeight: 21,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  skipAllBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipAllText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: BrandColors.textSecondary,
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: BrandColors.white,
  },
});
