import React, { useRef } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Crosshair } from 'lucide-react-native';
import { BrandColors, Radius, Shadows } from '@/constants/theme';

export interface GeofenceMapViewProps {
  schoolLat: number;
  schoolLng: number;
  schoolLabel: string;
  radiusMeters: number;
  userLat: number | null;
  userLng: number | null;
  insideRadius: boolean;
}

export function GeofenceMapView({
  schoolLat,
  schoolLng,
  schoolLabel,
  radiusMeters,
  userLat,
  userLng,
  insideRadius,
}: GeofenceMapViewProps) {
  const mapRef = useRef<MapView | null>(null);

  const handleRecenter = () => {
    const targetLat = userLat ?? schoolLat;
    const targetLng = userLng ?? schoolLng;
    mapRef.current?.animateToRegion(
      {
        latitude: targetLat,
        longitude: targetLng,
        latitudeDelta: 0.0045,
        longitudeDelta: 0.0045,
      },
      400
    );
  };

  return (
    <View style={styles.wrap}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: schoolLat,
          longitude: schoolLng,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }}
        showsUserLocation
        showsMyLocationButton={false}
      >
        <Marker
          coordinate={{ latitude: schoolLat, longitude: schoolLng }}
          title={schoolLabel}
          description={`Allowed radius: ${radiusMeters}m`}
          pinColor="#E05252"
        />
        <Circle
          center={{ latitude: schoolLat, longitude: schoolLng }}
          radius={radiusMeters}
          strokeWidth={2}
          strokeColor={insideRadius ? 'rgba(32, 164, 100, 0.9)' : 'rgba(224, 82, 82, 0.9)'}
          fillColor={insideRadius ? 'rgba(32, 164, 100, 0.2)' : 'rgba(224, 82, 82, 0.22)'}
        />
        {userLat != null && userLng != null ? (
          <Marker
            coordinate={{ latitude: userLat, longitude: userLng }}
            title="Your Location"
            pinColor={BrandColors.primary}
          />
        ) : null}
      </MapView>

      <TouchableOpacity
        style={styles.recenterBtn}
        onPress={handleRecenter}
        activeOpacity={0.85}
      >
        <Crosshair size={20} color={BrandColors.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#E8EFF8',
  },
  recenterBtn: {
    position: 'absolute',
    left: 16,
    bottom: 96,
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
});
