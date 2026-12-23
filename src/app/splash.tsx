import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { DATA_SOURCE } from '@/config/environment';
import { BrandColors, Radius, Spacing } from '@/constants/theme';
import { AppSplashSlide, splashApiService } from '@/services/api/splashApiService';
import { useAuthStore } from '@/store/useAuthStore';

export default function SplashRoute() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const session = useAuthStore((s) => s.session);
  const hasOnboarded = useAuthStore((s) => s.hasOnboarded);

  const [slides, setSlides] = useState<AppSplashSlide[]>([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [fetched, setFetched] = useState(false);

  const proceedToNextScreen = useCallback(() => {
    if (session) {
      router.replace('/(tabs)');
    } else if (!hasOnboarded) {
      router.replace('/onboarding');
    } else {
      router.replace('/login');
    }
  }, [session, hasOnboarded]);

  useEffect(() => {
    let active = true;
    if (DATA_SOURCE === 'MOCK') {
      setFetched(true);
      return;
    }

    splashApiService
      .getAppSplash()
      .then((res) => {
        if (!active) return;
        if (res.is_enabled && res.items.length > 0) {
          setSlides(res.items);
        }
      })
      .catch(() => {
        // Fallback to built-in splash
      })
      .finally(() => {
        if (active) setFetched(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Fallback timer when no dynamic splash slides are enabled
  useEffect(() => {
    if (!isHydrated || !fetched || slides.length > 0) return;
    const timer = setTimeout(proceedToNextScreen, 1200);
    return () => clearTimeout(timer);
  }, [isHydrated, fetched, slides.length, proceedToNextScreen]);

  // Auto-advance timer for dynamic splash slides
  useEffect(() => {
    if (!isHydrated || !fetched || slides.length === 0) return;
    const current = slides[slideIndex];
    const durationSec = Math.min(30, Math.max(1, Number(current?.display_duration_sec ?? 3)));
    const timer = setTimeout(() => {
      if (slideIndex < slides.length - 1) {
        setSlideIndex((prev) => prev + 1);
      } else {
        proceedToNextScreen();
      }
    }, durationSec * 1000);
    return () => clearTimeout(timer);
  }, [isHydrated, fetched, slides, slideIndex, proceedToNextScreen]);

  if (slides.length > 0) {
    const current = slides[slideIndex];
    const imageUri = splashApiService.resolveImageUrl(current?.image_url);
    const isLast = slideIndex >= slides.length - 1;

    return (
      <View style={styles.dynamicRoot}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={250}
          />
        ) : (
          <ImageBackground
            source={require('../../assets/images/splash-bg.jpg')}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        )}

        {/* Top Skip */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.skipPill} onPress={proceedToNextScreen}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Overlay Card */}
        <View style={styles.bottomScrim}>
          {current?.title ? <Text style={styles.slideTitle}>{current.title}</Text> : null}
          {current?.subtitle ? (
            <Text style={styles.slideSubtitle}>{current.subtitle}</Text>
          ) : null}

          <View style={styles.controlsRow}>
            <View style={styles.dotsRow}>
              {slides.length > 1
                ? slides.map((s, idx) => (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => setSlideIndex(idx)}
                      style={[styles.dot, idx === slideIndex && styles.dotActive]}
                    />
                  ))
                : null}
            </View>

            <TouchableOpacity
              style={styles.nextBtn}
              activeOpacity={0.85}
              onPress={() => {
                if (!isLast) {
                  setSlideIndex((prev) => prev + 1);
                } else {
                  proceedToNextScreen();
                }
              }}
            >
              <Text style={styles.nextBtnText}>{isLast ? 'Get Started' : 'Next'}</Text>
              <ChevronRight size={16} color={BrandColors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <ImageBackground
      source={require('../../assets/images/splash-bg.jpg')}
      style={styles.container}
      resizeMode="cover"
    >
      <View style={styles.footer}>
        <ActivityIndicator size="small" color={BrandColors.white} />
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.primary,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  footer: {
    paddingBottom: Spacing.xxxl + 16,
  },
  dynamicRoot: {
    flex: 1,
    backgroundColor: BrandColors.primary,
    justifyContent: 'space-between',
  },
  topBar: {
    paddingTop: 52,
    paddingHorizontal: Spacing.lg,
    alignItems: 'flex-end',
  },
  skipPill: {
    backgroundColor: 'rgba(0, 34, 77, 0.55)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  skipText: {
    color: BrandColors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  bottomScrim: {
    backgroundColor: 'rgba(0, 26, 61, 0.78)',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: 36,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 8,
  },
  slideTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: BrandColors.white,
  },
  slideSubtitle: {
    fontSize: 14.5,
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 20,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  dotActive: {
    width: 22,
    backgroundColor: BrandColors.white,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.white,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
  },
  nextBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: BrandColors.primary,
  },
});
